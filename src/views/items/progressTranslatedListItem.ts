import type { ProgressRootItem } from "./progressRootItem";
import { ProgressSubmenuItem } from "./progressSubmenuItem";

export class ProgressTranslatedListItem extends ProgressSubmenuItem {
  constructor(protected root: ProgressRootItem) {
    super(root, "view.progress_submenu.translated_keys", "checkmark");
  }

  getKeys() {
    return this.root.node.translatedKeys;
  }
}
