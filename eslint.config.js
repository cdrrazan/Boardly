// ESLint flat config: the recommended JS + typescript-eslint rule sets over
// the action source and its tests. dist/ is ncc output and is never linted.
import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/", "node_modules/", "web/", "coverage/"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
);
