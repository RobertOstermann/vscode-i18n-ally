import { Config } from "@/core/config";

import type { ProgressRootItem } from "./progressRootItem";
import { ProgressSubmenuItem } from "./progressSubmenuItem";

export class ProgressMissingListItem extends ProgressSubmenuItem {
  constructor(root: ProgressRootItem) {
    super(
      root,
      "view.progress_submenu.missing_keys",
      "icon-unknown",
      root.node.missingKeys,
    );
    const isSource = root.locale === Config.sourceLanguage;
    this.contextValue = isSource ? "fulfillable" : "translatable-fulfillable";
  }
}
