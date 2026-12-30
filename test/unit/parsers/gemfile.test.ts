import fs from "fs";
import os from "os";
import path from "path";
import { afterAll, expect, it } from "vitest";

import { GemfileParser } from "@/packagesParsers/gemfile";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "i18n-ally-"));
afterAll(() => fs.rmSync(root, { recursive: true }));

it("finds the gems of a Gemfile", () => {
  fs.writeFileSync(
    path.join(root, "Gemfile"),
    [
      'source "https://rubygems.org"',
      'gem "rails", "~> 8.0"',
      "# gem 'jekyll'",
      "group :development do",
      "  gem 'rails-i18n'",
      "end",
    ].join("\n"),
  );
  expect(GemfileParser.load(root)).toEqual(["rails", "rails-i18n"]);
});
