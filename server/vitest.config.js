import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup.js'],
    // Each file gets its own in-memory MongoDB; running them one at a time keeps memory use low.
    fileParallelism: false,
    hookTimeout: 120000,
    env: { NODE_ENV: 'test' },
  },
});
