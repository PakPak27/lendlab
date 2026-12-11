import { defineConfig } from 'vitest/config';

// Performance tests (NFR-07). Kept out of `npm test` because they are slower and report timings,
// and run with `npm run test:perf` against the test database only.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/perf/**/*.perf.ts'],
    fileParallelism: false,
    testTimeout: 120000,
    hookTimeout: 60000,
  },
});
