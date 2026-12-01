import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/browser',
  workers: 1,
  use: {
    baseURL: process.env.SLUVARA_PREVIEW_URL || 'http://127.0.0.1:4185',
    launchOptions: { executablePath: process.env.SLUVARA_CHROMIUM || undefined },
  },
  outputDir: '.playwright-results',
});
