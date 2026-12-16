import { defineConfig, devices } from '@playwright/test'

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH

export default defineConfig({
  testDir: './tests',
  // Both viewports share a server that allows one evaluation at a time.
  workers: 1,
  testMatch: '**/*.spec.ts',
  use: { baseURL: 'http://localhost:3400', launchOptions: { executablePath } },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'], defaultBrowserType: 'chromium' } },
  ],
  webServer: {
    command: 'node --import ./tests/mock-openrouter.mjs ./node_modules/next/dist/bin/next start --hostname localhost --port 3400',
    url: 'http://localhost:3400',
    env: {
      APP_PASSWORD: 'e2e-only-password',
      OPENROUTER_API_KEY: 'e2e-test-key',
      OPENROUTER_MODEL: 'perplexity/pplx-decider-v1.3:free',
    },
  },
})
