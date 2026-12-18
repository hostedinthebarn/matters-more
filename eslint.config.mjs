// ESLint flat config (rules/coding.md, GEN-392). `npm run lint` runs the typecheck, then this; the Guards
// workflow's Lint job runs `npm run lint`. ESLint's and typescript-eslint's recommended sets, as cookoffchamps.
import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["node_modules/**", "coverage/**", "**/dist/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // `_name` marks an argument or binding as deliberately unused.
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" }],
    },
  },
  { languageOptions: { globals: globals.node } },
  { files: ["apps/web/src/**/*.ts"], languageOptions: { globals: { ...globals.browser, __LIMITS__: "readonly" } } },
);
