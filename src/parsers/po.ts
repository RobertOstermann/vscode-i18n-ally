import PO from "pofile";

import { Parser } from "./base";

export class PoParser extends Parser {
  id = "po";

  constructor() {
    super(["po"], "po(?:t|tx)?");
  }

  readonly = true;

  async parse(text: string) {
    const result: Record<string, string> = {};
    for (const { msgid, msgstr } of PO.parse(text).items) {
      const [translation] = msgstr;
      if (translation !== undefined) result[msgid] = translation;
    }
    return result;
  }

  async dump() {
    return "";
  }
}
