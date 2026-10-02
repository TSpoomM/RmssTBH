import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Lets DB-backed integration tests (e.g. purchasing.service.test.ts) find
// DB_HOST etc. locally, the same way `next dev` already does. Those tests
// skip themselves when these aren't set, so this is a no-op anywhere else
// (CI, a contributor's machine without a .env, ...).
try {
  // Not in this project's pinned @types/node yet (added in Node 20.6+).
  (process as unknown as { loadEnvFile: () => void }).loadEnvFile();
} catch {
  // No .env file here — fine, DB-backed tests will just skip themselves.
}

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // The DB-backed *.service.test.ts files run multi-second cross-check
    // queries against a live table; the 5s default is too tight for those
    // under load. Doesn't affect the (already fast) pure-logic unit tests.
    testTimeout: 30000,
  },
});
