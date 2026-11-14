import js from "@eslint/js";
import tseslint from "typescript-eslint";
import svelte from "eslint-plugin-svelte";
import prettier from "eslint-config-prettier";
import globals from "globals";

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...svelte.configs.recommended,
  prettier,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
  },
  {
    files: ["**/*.svelte"],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
      },
    },
    rules: {
      // El compilador de Svelte (svelte-check) ya valida estos mismos
      // comentarios `svelte-ignore` con su propia implementación de las
      // reglas a11y; el plugin de ESLint las reimplementa por separado y no
      // siempre coincide línea por línea, lo que marca como "sin usar" un
      // comentario que sí es necesario para el compilador. Ver
      // docs/DESIGN_SYSTEM.md.
      "svelte/no-unused-svelte-ignore": "off",
    },
  },
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    ignores: ["build/", ".svelte-kit/", "src-tauri/target/", "node_modules/", "src/lib/paraglide/"],
  },
);
