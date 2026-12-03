// SPDX-License-Identifier: AGPL-3.0-only
import { defineConfig } from '@playwright/test';
import { readFileSync } from 'node:fs';
const config = JSON.parse(readFileSync(process.env.DBM_REAL_CONFIG!, 'utf8'));
export default defineConfig({
  testDir: './tests/real',
  workers: 1,
  timeout: 180000,
  // Real runs share the host with other work; a slow answer is no failure, a wrong one is.
  expect: { timeout: 30000 },
  outputDir: config.outputDir,
  preserveOutput: 'never',
  use: {
    baseURL: config.baseURL,
    browserName: 'chromium',
    // A hanging action names its line instead of running into the test timeout.
    actionTimeout: 30000,
    trace: 'off',
    video: 'off',
    screenshot: 'off',
  },
});
