import { defineConfig } from "@playwright/test";
import { resolve } from "node:path";

export default defineConfig({
  testDir: "./test",
  testMatch: /owner-payment-connection.*\.spec\.ts/,
  workers: 1,
  use: { baseURL: "http://localhost:3001" },
  webServer: {
    command: "node node_modules/next/dist/bin/next dev --webpack --port 3001",
    url: "http://localhost:3001",
    env: { PAYMENTS_E2E: "true", NEXT_PUBLIC_API_URL: "http://127.0.0.1:3049", NEXT_FONT_GOOGLE_MOCKED_RESPONSES: resolve("test/support/google-fonts.cjs") },
    reuseExistingServer: !process.env.CI,
  },
});
