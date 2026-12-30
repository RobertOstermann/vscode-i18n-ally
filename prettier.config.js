import baseConfig from "@ostermann/config/prettier";

/**
 * @type {import("prettier").Config &
 *   import("prettier-plugin-jsdoc").Options}
 */
const config = {
  ...baseConfig,
  /** Plugins */
  plugins: [...baseConfig.plugins, "prettier-plugin-jsdoc"],
  // Jsdoc setup
  jsdocCapitalizeDescription: false,
  jsdocSeparateReturnsFromParam: true,
};

export default config;
