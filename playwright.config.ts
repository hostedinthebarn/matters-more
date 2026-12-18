import { defineConfig } from "@playwright/test";

// One worker, always (a Playwright run with the default workers overran the Worker container's process limit).
// The server is a static file server over a fresh build of dist/, with the same headers as production.
export default defineConfig({
  testDir: "apps/web/e2e",
  workers: 1,
  fullyParallel: false,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:4173", channel: "chrome" },
  webServer: {
    command: "node apps/web/scripts/serve.mjs",
    url: "http://127.0.0.1:4173/",
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
