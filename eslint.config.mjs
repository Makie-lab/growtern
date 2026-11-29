import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // The website reads browser-only settings (theme, browsing path) from localStorage after the
      // first render, so the server and the browser render the same HTML. Kept as a warning.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "dist/**", "release/**", "next-env.d.ts", "tests/scoring-check/**"]),
]);
