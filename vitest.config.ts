import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/web/**/*.test.ts', 'src/web/**/*.test.tsx'],
    exclude: ['e2e/**', 'node_modules/**'],
  },
});
