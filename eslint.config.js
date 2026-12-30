import { baseConfig } from "@ostermann/config/eslint";
import { reactConfig } from "@ostermann/config/eslint/react";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig(
  globalIgnores([
    "node_modules",
    "scripts",
    "dist",
    "assets",
    "examples",
    "locales",
    ".claude",
    ".vscode-test",
    "*.vsix",
    "package.nls*.json",
    "test/fixtures",
    "test/temp",
  ]),
  {
    extends: [baseConfig, reactConfig],
  },
  {
    // VS Code extensions are not importable packages
    files: ["**/package.json"],
    rules: {
      "package-json/require-exports": "off",
      // An empty default (`"default": {}`) of a setting has a meaning
      "package-json/no-empty-fields": "off",
    },
  },
  {
    // `Config`, `Global` and `CurrentFile` are static classes that use each other,
    // and nearly every module uses them. They only do so when they are called,
    // never while the modules load, so the cycles are harmless. Do not read them
    // at the top level of a module.
    files: ["src/**"],
    rules: {
      "import/no-cycle": "off",
    },
  },
  {
    files: ["**/*.ts"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
);
