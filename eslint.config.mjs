import next from "@next/eslint-plugin-next";
import parser from "@typescript-eslint/parser";

export default [{
  files: ["**/*.{ts,tsx}"],
  languageOptions: { parser },
  plugins: { "@next/next": next },
  rules: {
    ...next.configs["core-web-vitals"].rules,
    // Exercises render dynamically uploaded and locally staged images.
    "@next/next/no-img-element": "off",
    "no-unreachable": "error",
    "no-dupe-keys": "error",
    "no-duplicate-case": "error",
    "no-fallthrough": "error",
    "no-unsafe-finally": "error",
    "no-constant-binary-expression": "error",
    "no-async-promise-executor": "error",
    "no-debugger": "error",
    "no-sparse-arrays": "error",
    "no-self-assign": "error",
    "no-unsafe-optional-chaining": "error",
    "no-compare-neg-zero": "error",
    "use-isnan": "error"
  }
}];
