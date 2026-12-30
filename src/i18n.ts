import fs from "fs";
import path from "path";
import { env } from "vscode";

export class i18n {
  static language = env.language.toLocaleLowerCase();
  static messages: Record<string, string> = {};

  static init(extensionPath: string) {
    let name =
      this.language === "en"
        ? "package.nls.json"
        : `package.nls.${this.language}.json`;
    if (!fs.existsSync(path.join(extensionPath, name)))
      name = "package.nls.json"; // locale not exist, fallback to English

    this.messages = JSON.parse(
      fs.readFileSync(path.join(extensionPath, name), "utf-8"),
    );
  }

  static format(str: string, args: any[]) {
    return str.replace(/{(\d+)}/g, (match, number) => {
      return args[number] === undefined ? match : String(args[number]);
    });
  }

  static t(key: string, ...args: any[]) {
    const text = this.messages[key] || "";
    return args.length ? this.format(text, args) : text;
  }
}
