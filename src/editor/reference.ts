import type {
  CancellationToken,
  ExtensionContext,
  Position,
  ProviderResult,
  ReferenceContext,
  ReferenceProvider,
  RenameProvider,
  TextDocument,
  WorkspaceEdit,
} from "vscode";
import { languages, Location, Range } from "vscode";

import { Analyst } from "@/core/analyst";
import { Global } from "@/core/global";
import { KeyDetector } from "@/core/keyDetector";
import type { ExtensionModule } from "@/modules";

class Provider implements ReferenceProvider, RenameProvider {
  async provideReferences(
    document: TextDocument,
    position: Position,
    _context: ReferenceContext,
    token: CancellationToken,
  ): Promise<Location[] | undefined> {
    if (!Global.enabled) return [];

    // Resolve from a locale file first, so its keys get their namespace
    // and are not mistaken for key literals in code
    const isLocaleFile = KeyDetector.isLocaleFile(document);
    const match = isLocaleFile
      ? KeyDetector.getLocaleKeyAt(document, position)
      : KeyDetector.getKeyAt(document, position);
    const key = match?.key;

    if (!key) return [];

    const allOccurrences = await Analyst.getAllOccurrenceLocations(key);
    if (token.isCancellationRequested) return [];

    // If we resolved the key from a locale file, include the locale key itself as a reference
    const localeReference =
      isLocaleFile && match
        ? [
            new Location(
              document.uri,
              new Range(
                document.positionAt(match.start),
                document.positionAt(match.end),
              ),
            ),
          ]
        : [];

    return [...localeReference, ...allOccurrences];
  }

  prepareRename(
    document: TextDocument,
    position: Position,
  ): ProviderResult<Range | { range: Range; placeholder: string }> {
    const match = KeyDetector.getKeyAt(document, position);
    if (!match) return;
    const { key, start, end } = match;
    return {
      range: new Range(document.positionAt(start), document.positionAt(end)),
      placeholder: key,
    };
  }

  async provideRenameEdits(
    document: TextDocument,
    position: Position,
    newName: string,
  ): Promise<WorkspaceEdit | undefined> {
    if (!Global.enabled) return;

    const key = KeyDetector.getKeyAt(document, position)?.key;

    if (!key) return;

    return await Global.loader?.renameKey(key, newName); // TODO:sfc
  }

  constructor(public readonly ctx: ExtensionContext) {}
}

export const referenceModule: ExtensionModule = (ctx) => {
  const provider = new Provider(ctx);
  return [
    languages.registerReferenceProvider(
      Global.getDocumentSelectorsWithLocales(),
      provider,
    ),
    languages.registerRenameProvider(Global.getDocumentSelectors(), provider),
  ];
};
