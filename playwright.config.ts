import { defineConfig, devices } from '@playwright/test';

// Browser tests: the built app in WebKit (Safari's engine) at iPhone size.
// Run `npm run build` first; CI does. Fixed settings, the same locally and in CI.
export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  forbidOnly: true,
  retries: 0,
  workers: 1,
  fullyParallel: false,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['iPhone 15'],
    baseURL: 'http://localhost:4173/workout-logger/',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'webkit-iphone', use: { browserName: 'webkit' } }],
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/workout-logger/',
    reuseExistingServer: false,
  },
});
