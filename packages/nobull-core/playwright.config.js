// @ts-check
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ['html'],
    ['json', { outputFile: 'test-results/results.json' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],
  use: {
    baseURL: process.env.NOBULL_BASE_URL || 'http://localhost:8787',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    // API Tests
    {
      name: 'api-smoke',
      testMatch: '**/api/**/*.spec.js',
      use: {
        ...devices['Desktop Chrome'],
        extraHTTPHeaders: {
          'Authorization': `Bearer ${process.env.NOBULL_API_KEY}`,
        },
      },
    },

    // Authentication Tests
    {
      name: 'auth',
      testMatch: '**/auth/**/*.spec.js',
      use: { ...devices['Desktop Chrome'] },
    },

    // Accessibility Tests
    {
      name: 'accessibility',
      testMatch: '**/a11y/**/*.spec.js',
      use: { ...devices['Desktop Chrome'] },
    },

    // Visual Regression Tests
    {
      name: 'visual',
      testMatch: '**/visual/**/*.spec.js',
      use: { ...devices['Desktop Chrome'] },
    },

    // Performance Tests
    {
      name: 'performance',
      testMatch: '**/performance/**/*.spec.js',
      use: { ...devices['Desktop Chrome'] },
    },

    // Cross-browser
    {
      name: 'firefox',
      testMatch: '**/api/**/*.spec.js',
      use: { 
        ...devices['Desktop Firefox'],
        extraHTTPHeaders: {
          'Authorization': `Bearer ${process.env.NOBULL_API_KEY}`,
        },
      },
    },

    // Mobile
    {
      name: 'mobile',
      testMatch: '**/mobile/**/*.spec.js',
      use: { ...devices['Pixel 5'] },
    },
  ],

  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:8787/health',
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
    env: {
      NOBULL_API_KEY: process.env.NOBULL_API_KEY || 'test-api-key',
    },
  },

  expect: {
    timeout: 10000,
  },

  timeout: 30000,
  globalTimeout: 600000,
});