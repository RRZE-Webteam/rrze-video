const wordpressConfig = require("@wordpress/scripts/config/eslint.config.cjs");

module.exports = [
  ...wordpressConfig,
  {
    // Formatting is handled by npm run format. Lint still checks program behavior.
    rules: {
      "prettier/prettier": "off",
      "no-console": ["error", { allow: ["error", "warn"] }],
      "@wordpress/no-unsafe-wp-apis": ["error", {
        "@wordpress/components": [
          "__experimentalConfirmDialog",
          "__experimentalDivider",
          "__experimentalHeading",
          "__experimentalNumberControl",
          "__experimentalSpacer",
          "__experimentalText",
          "__experimentalToggleGroupControl",
          "__experimentalToggleGroupControlOption",
        ],
      }],
    },
    settings: {
      jsdoc: { tagNamePreference: { returns: "returns" } },
    },
  },
  {
    files: ["**/*.ts", "**/*.tsx"],
    // TypeScript signatures already document parameter names and types.
    rules: { "jsdoc/require-param": "off", "jsdoc/check-param-names": ["error", { checkDestructured: false }] },
  },
];
