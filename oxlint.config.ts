// Import Third-party Dependencies
import { defineConfig } from "oxlint";
import { typescriptConfig } from "@openally/config.oxlint";

export default defineConfig(typescriptConfig({
  plugins: ["unicorn", "oxc", "import"],
  categories: {
    correctness: "error"
  },
  rules: {
    // `@openally/consistent-this` already requires aliasing `this` as `self`
    "typescript/no-this-alias": ["error", { allowedNames: ["self"] }]
  },
  ignorePatterns: [
    "**/test/fixtures/**",
    "**/test/probes/fixtures/**/*.js",
    "**/examples/*.js",
    "**/temp/**"
  ]
}));
