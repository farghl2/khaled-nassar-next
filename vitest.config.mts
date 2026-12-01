import { defineConfig } from "vitest/config";

/**
 * Two test projects (khaled-nassar-docs/03-architecture/testing-and-ci.md):
 * - unit: domain rules, use cases (in-memory repositories), route handlers, frontend services. No database.
 * - integration: repositories and adapters against real PostgreSQL / MinIO (docker compose up -d).
 */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    coverage: {
      provider: "v8",
      include: ["src/server/modules/**/domain/**", "src/server/modules/**/application/**"],
      exclude: ["**/__tests__/**"],
      thresholds: { lines: 90, branches: 90, functions: 90, statements: 90 },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
          exclude: ["src/**/*.integration.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          environment: "node",
          include: ["src/**/*.integration.test.ts"],
          // Refuses to run against a cloud database (they write test data that can't all be removed).
          globalSetup: ["src/server/platform/testing/integration-global-setup.ts"],
          testTimeout: 30_000,
        },
      },
    ],
  },
});
