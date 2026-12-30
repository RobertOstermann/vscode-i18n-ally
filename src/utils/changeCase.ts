import type { Options } from "change-case";
import {
  camelCase,
  constantCase,
  kebabCase,
  pascalCase,
  snakeCase,
} from "change-case";

export type CaseStyles =
  | "default"
  | "kebab-case"
  | "snake_case"
  | "camelCase"
  | "PascalCase"
  | "ALL_CAPS";

/**
 * Generated keys only ever contain ASCII word characters. `change-case` keeps
 * any unicode letter by default, so split the words ourselves.
 */
const options: Options = {
  locale: false,
  split: (value) =>
    value
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
      .split(/[^A-Z0-9]+/i)
      .filter(Boolean),
};

export function changeCase(str: string, style: CaseStyles) {
  switch (style) {
    case "ALL_CAPS":
      return constantCase(str, options);
    case "kebab-case":
      return kebabCase(str, options);
    case "camelCase":
      return camelCase(str, options);
    case "PascalCase":
      return pascalCase(str, options);
    case "snake_case":
      return snakeCase(str, options);
    default:
      return str;
  }
}
