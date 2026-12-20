import next from "@next/eslint-plugin-next";
import parser from "@typescript-eslint/parser";

export default [
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { parser },
    plugins: { "@next/next": next },
    rules: {
      ...next.configs["core-web-vitals"].rules,
      // Exercises render dynamically uploaded and locally staged images.
      "@next/next/no-img-element": "off",
    },
  },
];
