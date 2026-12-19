import { defineConfig, devices } from '@playwright/test';

const origin = 'http://127.0.0.1:43122';
export default defineConfig({
  testDir: './e2e-real',
  workers: 1,
  timeout: 90_000,
  reporter: 'list',
  use: { baseURL: origin, ...devices['Desktop Chrome'], trace: 'off', video: 'off' },
  webServer: {
    env: { DISABLE_HMR: 'true', SECURELAB_DEV_API: 'http://127.0.0.1:28084' },
    command: 'npm.cmd run dev:real -- --port 43122',
    url: origin,
    reuseExistingServer: false,
  },
});
