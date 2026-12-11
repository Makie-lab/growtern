import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// ADD §7.5 "Static validation": the prototype had no ESLint configuration.
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Existing components read localStorage (theme, onboarding choice) in an effect after hydration,
      // which this React Compiler rule reports. Kept visible as a warning until those components are refactored.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", ".data/**", "next-env.d.ts"]),
]);
