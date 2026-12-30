import { defineConfig } from "@ostermann/config/scripts";

/** Keep in sync with `.github/workflows/pull_request_checks.yml`. */
export default defineConfig({
  checks: [
    { name: "TypeScript", command: "npm run ts:check" },
    { name: "ESLint", command: "npm run lint", fix: "npm run fix" },
    { name: "Tests", command: "npm test" },
    {
      name: "Translations",
      command: "npm run validate:translations",
      fix: "npm run codegen:translations",
    },
    { name: "Build", command: "npm run build" },
  ],
});
