import { Config } from "@/core/config";

import type { ProgressRootItem } from "./progressRootItem";
import { ProgressSubmenuItem } from "./progressSubmenuItem";

export class ProgressEmptyListItem extends ProgressSubmenuItem {
  constructor(root: ProgressRootItem) {
    super(
      root,
      "view.progress_submenu.empty_keys",
      "warning",
      root.node.emptyKeys,
    );
    const isSource = root.locale === Config.sourceLanguage;
    this.contextValue = isSource ? "" : "translatable";
  }
}
