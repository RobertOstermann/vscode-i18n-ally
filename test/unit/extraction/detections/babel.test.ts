import fg from "fast-glob";
import fs from "fs/promises";
import { basename } from "path";
import { describe, expect, it } from "vitest";

import { detect } from "@/extraction/parsers/babel";

describe("detections - babel", () => {
  const files = fg.globSync("../../../fixtures/vue/scripts/*.*", {
    cwd: import.meta.dirname,
    absolute: true,
  });

  for (const file of files) {
    const name = basename(file);

    it(name, async () => {
      const content = await fs.readFile(file, "utf-8");
      const result = detect(content);
      expect(result.map((i) => i.text)).toMatchSnapshot();
    });
  }
});
