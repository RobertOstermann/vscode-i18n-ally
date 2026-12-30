import type { Parser } from "./base";
import { EcmascriptParser } from "./ecmascript";
import { FluentParser } from "./ftl";
import { IniParser } from "./ini";
import { JsonParser } from "./json";
import { Json5Parser } from "./json5";
import { PhpParser } from "./php";
import { PoParser } from "./po";
import { PropertiesParser } from "./properties";
import { YamlParser } from "./yaml";

export const defaultEnabledParsers = ["json", "yaml", "json5"];

export const availableParsers: Parser[] = [
  // enabled parsers
  new JsonParser(),
  new YamlParser(),
  new Json5Parser(),

  // available parsers
  new EcmascriptParser("js"),
  new EcmascriptParser("ts"),
  new IniParser(),
  new PoParser(),
  new PhpParser(),
  new PropertiesParser(),
  new FluentParser(),
];
