import { PackageParser } from "./base";

export class GemfileParser extends PackageParser {
  static filename = "Gemfile";

  protected static parserRaw(raw: string) {
    return Array.from(
      raw.matchAll(/^\s*gem[\s(]+["']([^"']+)["']/gm),
      ([, name]) => name!,
    );
  }
}
