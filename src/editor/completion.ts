import type { CompletionItemProvider, Position, TextDocument } from "vscode";
import { CompletionItem, CompletionItemKind, languages } from "vscode";

import { CurrentFile } from "@/core/currentFile";
import { Global } from "@/core/global";
import { KeyDetector } from "@/core/keyDetector";
import type { Loader } from "@/core/loaders/loader";
import type { LocaleNode, LocaleTree } from "@/core/nodes";
import type { ExtensionModule } from "@/modules";

// the translation shown as `detail` is resolved lazily in `resolveCompletionItem`,
// so large key lists don't look up every translation up front
class KeyCompletionItem extends CompletionItem {
  keypath?: string;
  node?: LocaleNode;
}

class CompletionProvider implements CompletionItemProvider<KeyCompletionItem> {
  public resolveCompletionItem(item: KeyCompletionItem) {
    if (item.keypath)
      item.detail = CurrentFile.loader.getValueByKey(item.keypath);
    else if (item.node) item.detail = item.node.getValue();
    return item;
  }

  public provideCompletionItems(document: TextDocument, position: Position) {
    if (!Global.enabled) return;

    const loader: Loader = CurrentFile.loader;
    const key = KeyDetector.getKey(document, position, true);

    if (key === undefined) return;

    const scopedKey = KeyDetector.getScopedKey(document, position);

    if (!key) {
      return loader.keys.map((key) => {
        const resolvedKey = scopedKey ? key.replace(`${scopedKey}.`, "") : key;
        const item = new KeyCompletionItem(
          resolvedKey,
          CompletionItemKind.Text,
        );
        item.keypath = key;
        return item;
      });
    }

    let parent = "";

    const parts = key.split(/[.:]/g);

    if (parts.length > 1) parent = parts.slice(0, -1).join(".");

    let node: LocaleTree | LocaleNode | undefined;

    if (scopedKey) node = loader.getTreeNodeByKey(`${scopedKey}.${key}`);

    if (!node) node = loader.getTreeNodeByKey(key);

    if (!node && parent) node = loader.getTreeNodeByKey(parent);

    if (!node || node.type !== "tree") return;

    return Object.values(node.children).map((child) => {
      const item = new KeyCompletionItem(
        child.keyname,
        child.type === "tree"
          ? CompletionItemKind.Field
          : CompletionItemKind.Text,
      );
      item.commitCharacters = [".", ":"];
      if (child.type === "node") item.node = child;
      return item;
    });
  }
}

export const completionModule: ExtensionModule = () => {
  return languages.registerCompletionItemProvider(
    Global.getDocumentSelectors(),
    new CompletionProvider(),
    ".",
    "'",
    '"',
    "`",
    ":",
  );
};
