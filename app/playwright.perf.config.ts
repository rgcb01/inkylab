import base from "./playwright.config";
import { defineConfig } from "@playwright/test";

/**
 * Banco de rendimiento con un libro grande (ADR-0087), aparte de la suite:
 *   npx playwright test -c playwright.perf.config.ts
 * `PW_CHROMIUM` elige otro Chromium. Los resultados van a la consola y a
 * `test-results/perf.json`.
 */
export default defineConfig({
  ...base,
  testDir: "./tests/perf",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 15 * 60_000,
  use: {
    ...base.use,
    launchOptions: {
      ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}),
      args: ["--enable-precise-memory-info", "--js-flags=--expose-gc"],
    },
  },
});
