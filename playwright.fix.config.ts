import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
export default defineConfig({
  ...base,
  use: {
    ...base.use,
    baseURL: "http://127.0.0.1:1422",
    storageState: {
      cookies: [],
      origins: [
        {
          origin: "http://127.0.0.1:1422",
          localStorage: [{ name: "deck-studio-hide-guide", value: "true" }],
        },
      ],
    },
  },
  webServer: {
    command: "node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 1422",
    url: "http://127.0.0.1:1422",
    reuseExistingServer: true,
  },
});
