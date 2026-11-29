import eslintJs from "@eslint/js";
import { createTypeScriptImportResolver } from "eslint-import-resolver-typescript";
import { defineConfig } from "eslint/config";
import { flatConfigs as importFlatConfigs } from "eslint-plugin-import-x";
import globals from "globals";
import { configs as tsConfigs } from "typescript-eslint";

export default defineConfig(
  { ignores: ["**/node_modules/**", "**/dist/**", "**/coverage/**"] },
  eslintJs.configs.recommended,
  tsConfigs.recommendedTypeChecked,
  importFlatConfigs.recommended,
  importFlatConfigs.typescript,
  {
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.node },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    settings: {
      "import-x/resolver-next": [createTypeScriptImportResolver({ alwaysTryTypes: true })],
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { args: "all", caughtErrors: "all", ignoreRestSiblings: true },
      ],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "id-length": ["error", { min: 3, properties: "never", exceptions: ["id", "db", "sql"] }],
      "func-style": ["error", "expression"],
      "import-x/no-default-export": "error",
      "import-x/no-cycle": "error",
      "import-x/no-relative-packages": "error",
      "import-x/no-self-import": "error",
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/apps/**", "**/packages/**"],
              message: "Import workspace packages by name (e.g. `contracts`), never by path.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["*.config.{js,ts}", "eslint.config.js", "prettier.config.js", "**/vitest.config.ts"],
    rules: { "import-x/no-default-export": "off" },
  },
  { files: ["**/*.js"], extends: [tsConfigs.disableTypeChecked] },
);
