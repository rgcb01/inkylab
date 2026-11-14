import { defineConfig, devices } from "@playwright/test";

/**
 * Prueba el frontend renderizado en navegador (vía `vite preview`), no la
 * ventana nativa de Tauri — ver docs/PROJECT_STATUS.md para esa limitación
 * conocida. Útil para QA visual/funcional del frontend (skill webapp-testing
 * / engineering-qa).
 */
export default defineConfig({
  testDir: "./tests/e2e",
  snapshotDir: "./tests/e2e/__screenshots__",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "on-first-retry",
  },
  webServer: {
    command: "npm run build && npm run preview -- --port 4173",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
