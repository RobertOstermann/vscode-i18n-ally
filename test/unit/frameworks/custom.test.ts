import { expect, it } from "vitest";

import { Global } from "@/core/global";
import { openProject } from "~/unit/project";

const open = async (monopoly: boolean) => {
  await openProject(
    {
      "package.json": { dependencies: { "react-i18next": "1.0.0" } },
      "locales/en.json": {},
      ".vscode/i18n-ally-custom-framework.yml": `languageIds: python\nusageMatchRegex: "_\\\\('({key})'\\\\)"\nmonopoly: ${monopoly}`,
    },
    { enabledFrameworks: undefined },
  );
  return Global.enabledFrameworks.map(({ id }) => id);
};

it("turns off the other frameworks only with `monopoly`", async () => {
  expect(await open(false)).toContain("react-i18next");
  expect(await open(true)).toEqual(["custom"]);
  expect(Global.isLanguageIdSupported("python")).toBe(true);
});
