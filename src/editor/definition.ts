import { uniq } from "lodash";
import type {
  CancellationToken,
  Definition,
  DefinitionLink,
  Position,
  TextDocument,
} from "vscode";
import { languages, Location, Range, Uri, workspace } from "vscode";

import { Analyst } from "@/core/analyst";
import { Config } from "@/core/config";
import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import { KeyDetector } from "@/core/keyDetector";
import type { KeyStyle } from "@/core/types";
import type { ExtensionModule } from "@/modules";
import type { Parser } from "@/parsers/base";
import { NodeHelper } from "@/utils/nodeHelper";
import { notEmpty } from "@/utils/utils";

/**
 * Find a key in a locale file. Keys in namespaced files are stored without
 * their namespace (e.g. `pages.wallet.title` is `wallet.title` in
 * `pages.json`), so try both forms.
 */
function locateKey(
  parser: Parser,
  text: string,
  candidates: string[],
  keystyle: KeyStyle,
) {
  for (const candidate of candidates) {
    const range = parser.navigateToKey(text, candidate, keystyle);
    if (range) return range;
  }

  // tolerate array notation differences, e.g. `list[0]` vs `list.0`
  const normalized = candidates.map((c) => Analyst.normalizeKey(c));
  return parser
    .parseAST(text)
    .find((k) => normalized.includes(Analyst.normalizeKey(k.key)));
}

class DefinitionProvider {
  async provideDefinition(
    document: TextDocument,
    position: Position,
    token: CancellationToken,
  ): Promise<Definition | DefinitionLink[]> {
    if (!Global.enabled) return [];

    if (KeyDetector.isLocaleFile(document))
      return await this.provideUsages(document, position, token);

    const found = KeyDetector.getKeyAt(document, position);
    if (!found) return [];
    const key = found.key;

    // highlight the whole key instead of the word under the cursor,
    // which VS Code would otherwise split on dots
    const originSelectionRange = new Range(
      document.positionAt(found.start),
      document.positionAt(found.end),
    );

    const loader = CurrentFile.loader;
    const node = loader.getNodeByKey(key);
    const filepath =
      node?.locales[Config.displayLanguage]?.filepath ||
      loader.getFilepathByKey(key) ||
      node?.locales[Config.sourceLanguage]?.filepath;
    if (!filepath) return [];

    const localeDocument = await workspace.openTextDocument(filepath);
    if (!localeDocument) return [];

    const parser = Global.getMatchedParser(filepath);
    if (!parser) return [];

    const namespace = loader.getNamespaceFromFilepath(filepath);
    const keypaths = uniq([key, node?.keypath].filter(notEmpty));
    const candidates = uniq(
      keypaths.flatMap((k) => [
        NodeHelper.getPathWithoutNamespace(k, node, namespace),
        k,
      ]),
    );

    const range = locateKey(
      parser,
      localeDocument.getText(),
      candidates,
      await Global.requestKeyStyle(),
    );

    const { start = 0, end = 0 } = range || {};

    const targetRange = new Range(
      localeDocument.positionAt(start),
      localeDocument.positionAt(end),
    );

    return [
      {
        originSelectionRange,
        targetUri: Uri.file(filepath),
        targetRange,
        targetSelectionRange: targetRange,
      },
    ];
  }

  /** From a key in a locale file, go to its usages in code. */
  private async provideUsages(
    document: TextDocument,
    position: Position,
    token: CancellationToken,
  ): Promise<DefinitionLink[]> {
    const match = KeyDetector.getLocaleKeyAt(document, position);
    if (!match) return [];

    const locations = await Analyst.getAllOccurrenceLocations(match.key);
    if (token.isCancellationRequested || !locations.length) return [];

    const originSelectionRange = new Range(
      document.positionAt(match.start),
      document.positionAt(match.end),
    );

    // include the key itself, so there are always multiple results and VS Code
    // shows the peek list (with the key for context) instead of jumping to a single usage
    const self = new Location(document.uri, originSelectionRange);

    return [self, ...locations].map((location) => ({
      originSelectionRange,
      targetUri: location.uri,
      targetRange: location.range,
      targetSelectionRange: location.range,
    }));
  }
}

export const definitionModule: ExtensionModule = () => {
  return [
    languages.registerDefinitionProvider(
      Global.getDocumentSelectorsWithLocales(),
      new DefinitionProvider(),
    ),
  ];
};
