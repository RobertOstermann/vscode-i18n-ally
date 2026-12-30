import { uniq } from "lodash";

import { Config } from "@/core/config";
import type { LocaleTreeItem } from "@/views/items/localeTreeItem";

export async function markKeyInUse(item?: LocaleTreeItem) {
  if (!item) return;

  const keypath = item.node.keypath;
  Config.keysInUse = uniq([...Config.keysInUse, keypath]);
}
