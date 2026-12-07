import { defineConfig } from '@playwright/test';

// E2E mod udviklingsbygget (testkrogene findes kun dér). System-Chrome, lyd altid slået fra.
export default defineConfig({
  testDir: 'tests',
  testMatch: ['e2e/**/*.spec.ts', 'contract/**/*.spec.ts'],
  timeout: 60_000,
  fullyParallel: true,
  workers: 4,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5180',
    channel: 'chrome',
    launchOptions: { args: ['--mute-audio', '--autoplay-policy=user-gesture-required'] },
    timezoneId: 'Europe/Copenhagen',
    deviceScaleFactor: 2,
  },
  projects: [
    { name: 'mobil-390', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: 'desktop-1280', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    { command: 'pnpm dev', url: 'http://localhost:5180/standalone/', reuseExistingServer: true, timeout: 30_000 },
    { command: 'node proxy/server.mjs', url: 'http://localhost:4040/health', reuseExistingServer: true },
    { command: 'npx vite build --config vite.config.ts --outDir ../dist/perf --logLevel error && npx vite preview --config vite.config.ts --outDir ../dist/perf --port 5182 --strictPort', url: 'http://localhost:5182/standalone/', reuseExistingServer: true, timeout: 60_000 },
  ],
});
