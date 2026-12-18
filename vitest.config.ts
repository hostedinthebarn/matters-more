import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/test/**/*.test.ts", "apps/*/test/**/*.test.ts"],
    coverage: {
      provider: "v8",
      // The floor (docs/architecture.md "Quality gates"): the two modules that hold the user's data.
      include: ["apps/web/src/store.ts", "apps/web/src/session.ts"],
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
});
