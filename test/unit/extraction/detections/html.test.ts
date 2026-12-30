import { describe, expect, it } from "vitest";

import { detect } from "@/extraction/parsers/html";

describe("detections", () => {
  describe("attrs", () => {
    it("html", () => {
      expect(detect('<div placeholder="Hello"></div>')).toMatchSnapshot();

      expect(
        detect(`
<textarea
  class="form-control"
  rows="8"
  v-model="article.body"
  placeholder="Write your article (in markdown)"
  ></textarea>
`),
      ).toMatchSnapshot();

      expect(
        detect(
          '<img src="{{ img_url }}" title="This is a title" alt="This is an alt.">',
        ),
      ).toMatchSnapshot();
      expect(
        detect(
          '<img src="https://example.com/img.svg" :title="image" alt="img.svg">',
        ),
      ).toEqual([]);
    });

    it("vue-favored attrs", () => {
      expect(
        detect(
          '<input v-bind:placeholder="\'Placeholder \' + input_name" :title="`${input_name} title`" name="email">',
        ),
      ).toMatchSnapshot();
    });
  });

  describe("inline", () => {
    it("plain text", () => {
      expect(detect("<p>Popular Tags</p>")).toMatchSnapshot();
    });

    it("mixed text", () => {
      expect(
        detect(`
<p>
  <router-link :to="{ name: 'login' }">Sign in</router-link>
  or
  <router-link :to="{ name: 'register' }">sign up</router-link>
  to add comments on this article.
</p>`),
      ).toMatchSnapshot();
    });

    it("vue-favored variables", () => {
      expect(detect("<p>Using mustaches: {{ rawHtml }}</p>")).toMatchSnapshot();
    });

    it("ignore translated keys", () => {
      expect(detect('<p>{{ $t("hello.world") }}</p>').length).toEqual(0);
      expect(detect('<p :placeholder="t(`hello.world`)"></p>').length).toEqual(
        0,
      );
      expect(detect('<p :placeholder="hello + world"></p>').length).toEqual(0);
    });

    it("multiple lines", () => {
      expect(
        detect(`
<p>
  Using
  v-html
  directive:
  <span v-html="rawHtml"></span>
</p>
`),
      ).toMatchSnapshot();
    });

    it("invalid", () => {
      expect(detect("<p>class.name</p>")).toEqual([]);
      expect(detect('<p> {{ $t("hello") }} </p>')).toEqual([]);
    });

    it("can be turned off", () => {
      const options = { inlineText: false };
      expect(
        detect("<p>Hello world</p>", undefined, undefined, options),
      ).toEqual([]);
    });

    it("exclude tag", () => {
      expect(detect("<script>Hello</script>")).toEqual([]);
      expect(detect('<style lang="ts">Hello</style>')).toEqual([]);
    });
  });
});
