import { defineConfig } from "@playwright/test";
export default defineConfig({
  outputDir: './test-results/browser',
  testDir: "./tests",
  timeout: 30000,
  // Keep reload/resize checks stable while native WebView2 builds are running.
  workers: 2,
  use: {
    baseURL: "http://127.0.0.1:1420",
    channel: "msedge",
    viewport: { width: 1440, height: 900 },
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:1420",
    reuseExistingServer: true,
  },
});
