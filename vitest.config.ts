import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Test target files
    include: ['src/**/*.test.ts'],
    // Run in Node.js environment
    environment: 'node',
    // Do not error when no test files are found
    passWithNoTests: true,
  },
});
