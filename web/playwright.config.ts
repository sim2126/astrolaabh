import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  retries: 0,
  workers: 1,
  timeout: 100000,
  expect: { timeout: 18000 },
  use: {
    baseURL: process.env.TEST_URL || "http://localhost:3000",
    channel: "chrome",
    actionTimeout: 12000,
    viewport: { width: 1440, height: 950 },
    permissions: ["clipboard-read", "clipboard-write"],
    reducedMotion: "reduce",
  },
});
