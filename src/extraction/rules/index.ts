import { BasicExtractionRule } from "./basic";
import { DynamicExtractionRule } from "./dynamic";
import { NonAsciiExtractionRule } from "./nonAsciiCharacters";

export const defaultExtractionRules = [
  new BasicExtractionRule(),
  new NonAsciiExtractionRule(),
];

export const defaultDynamicExtractionsRules = [new DynamicExtractionRule()];
