import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

// Loads .env.local so these tests target the local Supabase stack.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  test: {
    include: ["tests/db/**/*.test.ts"],
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
