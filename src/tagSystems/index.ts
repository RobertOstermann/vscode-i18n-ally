import type { BaseTagSystem } from "./base";
import { BCP47 } from "./bcp47";
import { LegacyTagSystem } from "./legacy";
import { NoneTagSystem } from "./none";

const defaultTagSystem = new BCP47();

const tagSystems: Record<string, BaseTagSystem> = {
  none: new NoneTagSystem(),
  bcp47: defaultTagSystem,
  legacy: new LegacyTagSystem(),
};

export function getTagSystem(id = "bcp47"): BaseTagSystem {
  return tagSystems[id] ?? defaultTagSystem;
}
