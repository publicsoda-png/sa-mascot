import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/brand/**/*.test.ts'],
    environment: 'node',
    env: { TZ: 'Europe/Copenhagen' },
  },
});
