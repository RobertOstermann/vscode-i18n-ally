// @ts-ignore
import properties from "properties";

import { Parser } from "./base";

export class PropertiesParser extends Parser {
  id = "properties";

  constructor() {
    super(["properties"], "properties");
  }

  async parse(text: string) {
    return properties.parse(text);
  }

  async dump(object: object) {
    return properties.stringify(object);
  }
}
