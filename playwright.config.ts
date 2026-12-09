import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: process.env.ZEUS_TEST_URL ?? 'http://localhost:3101',
    trace: 'off',
    screenshot: 'off',
  },
  reporter: 'list',
  workers: 1,
})
