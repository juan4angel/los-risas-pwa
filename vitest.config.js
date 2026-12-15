import { defineConfig, configDefaults } from 'vitest/config';

export default defineConfig({
  test: {
    // These files use node:test and are executed separately by npm run test:node.
    // Exclude them from Vitest so each test file is run by only one test runner.
    exclude: [
      ...configDefaults.exclude,
      'tests/**/*.node.test.js'
    ]
  }
});
