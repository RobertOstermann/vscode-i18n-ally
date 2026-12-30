import { ExtractionRule, ExtractionScore } from "./base";

export class NonAsciiExtractionRule extends ExtractionRule {
  name = "non-ascii-characters";

  shouldExtract(str: string) {
    // any letter outside of ASCII, see https://unicode.org/reports/tr18/#General_Category_Property
    if (/(?!\p{ASCII})\p{Letter}/u.test(str))
      return ExtractionScore.MustInclude;
  }
}
