import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import boundaries from "eslint-plugin-boundaries";

/**
 * Architecture rules (docs: 03-architecture/adr/011 FSD, 012 clean architecture).
 *
 * Frontend layers import downwards only: routes → app → pages → features → shared.
 * A page or feature never imports another page or feature.
 * Backend dependencies point inwards: http / infrastructure → application → domain.
 * Frontend code never imports server code, and server code imports only `shared/contracts` and `shared/vocabulary` from shared.
 */
const sameModule = { module: "{{ from.element.captured.module }}" };

const architecture = {
  files: ["src/**/*.{ts,tsx}", "app/**/*.{ts,tsx}"],
  plugins: { boundaries },
  settings: {
    "import/resolver": { typescript: { alwaysTryTypes: true } },
    "boundaries/include": ["src/**/*", "app/**/*"],
    "boundaries/elements": [
      { type: "route", pattern: "app/**", partialMatch: false },
      { type: "app", pattern: "src/app/**", partialMatch: false },
      { type: "page", pattern: "src/pages/*", capture: ["slice"] },
      { type: "feature", pattern: "src/features/*", capture: ["slice"] },
      { type: "contracts", pattern: "src/shared/contracts/**", partialMatch: false },
      // Plain words shared by the frontend and every server layer (permission keys…). Imports nothing.
      { type: "vocabulary", pattern: "src/shared/vocabulary/**", partialMatch: false },
      { type: "shared", pattern: "src/shared/**", partialMatch: false },
      { type: "composition", pattern: "src/server/composition", partialMatch: false },
      { type: "worker", pattern: "src/server/worker/**", partialMatch: false },
      { type: "script", pattern: "src/server/scripts/**", partialMatch: false },
      { type: "platform", pattern: "src/server/platform/**", partialMatch: false },
      { type: "domain", pattern: "src/server/modules/*/domain", capture: ["module"] },
      { type: "application", pattern: "src/server/modules/*/application", capture: ["module"] },
      { type: "infrastructure", pattern: "src/server/modules/*/infrastructure", capture: ["module"] },
      { type: "http", pattern: "src/server/modules/*/http", capture: ["module"] },
      // A module folder itself holds only index.ts, its public surface.
      { type: "module-index", pattern: "src/server/modules/*", capture: ["module"] },
    ],
  },
  rules: {
    "boundaries/dependencies": [
      2,
      {
        default: "disallow",
        message: "{{ from.element.type }} must not import {{ to.element.type }} (see ADR 011 / 012)",
        policies: [
          { from: { element: { types: ["route", "app", "page", "feature", "shared", "contracts", "domain", "application", "infrastructure", "http", "module-index", "platform", "composition", "worker", "script"] } }, allow: { to: { element: { type: "vocabulary" } } } },
          { from: { element: { type: "route" } }, allow: { to: { element: { types: ["app", "page", "shared", "contracts", "composition", "module-index", "platform"] } } } },
          { from: { element: { type: "app" } }, allow: { to: { element: { types: ["app", "page", "feature", "shared", "contracts"] } } } },
          { from: { element: { type: "page" } }, allow: { to: { element: { types: ["feature", "shared", "contracts"] } } } },
          // Server components in pages may call read use cases; composition-root imports "server-only", so a client import fails the build.
          { from: { element: { type: "page" } }, allow: { to: { element: { type: "composition" } } } },
          { from: { element: { type: "page" } }, allow: { to: { element: { type: "page", captured: { slice: "{{ from.element.captured.slice }}" } } } } },
          { from: { element: { type: "feature" } }, allow: { to: { element: { types: ["shared", "contracts"] } } } },
          { from: { element: { type: "feature" } }, allow: { to: { element: { type: "feature", captured: { slice: "{{ from.element.captured.slice }}" } } } } },
          { from: { element: { type: "shared" } }, allow: { to: { element: { types: ["shared", "contracts"] } } } },
          { from: { element: { type: "contracts" } }, allow: { to: { element: { type: "contracts" } } } },

          { from: { element: { type: "domain" } }, allow: { to: { element: { type: "domain", captured: sameModule } } } },
          { from: { element: { type: "domain" } }, allow: { to: { element: { type: "platform" } } } },
          { from: { element: { type: "application" } }, allow: { to: { element: { types: ["domain", "application"], captured: sameModule } } } },
          { from: { element: { type: "application" } }, allow: { to: { element: { types: ["platform", "contracts"] } } } },
          { from: { element: { type: "infrastructure" } }, allow: { to: { element: { types: ["domain", "application", "infrastructure"], captured: sameModule } } } },
          { from: { element: { type: "infrastructure" } }, allow: { to: { element: { type: "platform" } } } },
          { from: { element: { type: "http" } }, allow: { to: { element: { types: ["domain", "application", "http"], captured: sameModule } } } },
          { from: { element: { type: "http" } }, allow: { to: { element: { types: ["platform", "contracts"] } } } },
          { from: { element: { type: "module-index" } }, allow: { to: { element: { types: ["domain", "application", "infrastructure", "http"], captured: sameModule } } } },
          { from: { element: { type: "platform" } }, allow: { to: { element: { types: ["platform", "contracts"] } } } },
          { from: { element: { type: "composition" } }, allow: { to: { element: { types: ["module-index", "application", "infrastructure", "platform"] } } } },
          { from: { element: { type: "worker" } }, allow: { to: { element: { types: ["worker", "composition", "module-index", "platform"] } } } },
          // Command-line scripts run outside Next.js (no "server-only"), so they wire their own adapters like a small composition root.
          { from: { element: { type: "script" } }, allow: { to: { element: { types: ["platform", "application", "infrastructure", "module-index"] } } } },
        ],
      },
    ],
    "boundaries/no-unknown-files": 2,
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  architecture,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "coverage/**", "src/server/platform/database/generated/**", "src/shared/api/generated/**"]),
]);

export default eslintConfig;
