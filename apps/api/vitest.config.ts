import { defineConfig } from 'vitest/config';
import { TEST_DATABASE_URL } from './test/database.ts';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    globalSetup: './test/global-setup.ts',
    env: { NODE_ENV: 'test', DATABASE_URL: TEST_DATABASE_URL, JWT_SECRET: 'secreto-solo-para-los-tests-automaticos' },
    // Los tests de integración comparten base.
    fileParallelism: false,
  },
});
