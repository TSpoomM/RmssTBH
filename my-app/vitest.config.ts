import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// Lets the database tests (*.db.test.ts) find DB_HOST etc. locally, the same
// way `next dev` already does. Those tests skip themselves when these aren't
// set, so this is a no-op anywhere else (CI, a machine without a .env, ...).
try {
  // Not in this project's pinned @types/node yet (added in Node 20.6+).
  (process as unknown as { loadEnvFile: () => void }).loadEnvFile();
} catch {
  // No .env file here — fine, the database tests will just skip themselves.
}

// Two projects: `unit` needs nothing and runs in seconds (`yarn test`); `db`
// cross-checks the services against the live database (`yarn test:db`).
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          // UI tests (*.test.tsx) draw components in jsdom, which each
          // asks for with a `@vitest-environment jsdom` comment.
          include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
          exclude: ["src/**/*.db.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "db",
          include: ["src/**/*.db.test.ts"],
          // Multi-second cross-check queries against a remote table. Every
          // file runs at once, so a query can wait behind the others' for a
          // while: a test fails on a wrong number, not on waiting its turn.
          testTimeout: 120_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
