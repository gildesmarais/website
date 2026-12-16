/** @type {import("stylelint").Config} */
export default {
  extends: ["stylelint-config-standard"],
  customSyntax: "postcss-html",
  defaultSeverity: "error",
  rules: {
    "color-no-hex": true,
    "declaration-property-value-disallowed-list": {
      "/.*/": ["/#ff8800/i", "/#fff4de/i"],
      "text-transform": ["uppercase"],
      outline: ["none", "0"],
    },
    "property-disallowed-list": ["box-shadow", "backdrop-filter", "-webkit-backdrop-filter"],
    "declaration-property-value-allowed-list": {
      "letter-spacing": ["/^var\\(--tracking-/"],
      "border-radius": ["0"],
    },
    "no-descending-specificity": true,
    // kebab-case plus a double-dash modifier (btn--primary).
    "selector-class-pattern": "^[a-z][a-z0-9]*(-[a-z0-9]+)*(--[a-z0-9]+(-[a-z0-9]+)*)?$",
    "unit-disallowed-list": [
      ["px", "rem", "ms", "s", "em", "vh", "dvh", "in"],
      { ignoreMediaFeatureNames: { px: ["width"] } },
    ],
    "function-disallowed-list": ["rgb", "rgba", "hsl", "hsla"],
    "selector-pseudo-class-no-unknown": [
      true,
      {
        ignorePseudoClasses: ["global"],
      },
    ],
    "property-no-vendor-prefix": true,
    "property-no-deprecated": true,
    "declaration-block-no-redundant-longhand-properties": true,
    "declaration-property-value-keyword-no-deprecated": true,
  },
  overrides: [
    {
      files: ["src/styles/partials/01-tokens.css"],
      customSyntax: "postcss",
      rules: {
        "color-no-hex": null,
        "declaration-property-value-disallowed-list": null,
        "unit-disallowed-list": null,
        "declaration-property-value-allowed-list": null,
        "function-disallowed-list": null,
      },
    },
    {
      files: ["**/*.css"],
      customSyntax: "postcss",
    },
  ],
}
