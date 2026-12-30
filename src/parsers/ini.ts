import { parse, stringify } from "ini";

import { Parser } from "./base";

export class IniParser extends Parser {
  id = "ini";

  constructor() {
    super(["ini"], "ini|cfg");
  }

  async parse(text: string) {
    return parse(text);
  }

  async dump(object: object) {
    return stringify(object);
  }
}
