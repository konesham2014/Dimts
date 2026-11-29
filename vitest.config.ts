import { defineConfig } from 'vitest/config';

// Three test suffixes (see docs/architecture/testing.md):
//   *.test.ts       unit, no I/O          (this batch)
//   *.int.test.ts   real PostgreSQL / S3 (added in Batch 1, own project)
//   *.prop.test.ts  property-based        (added when fast-check is first needed)
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['packages/**/*.test.ts', 'scripts/**/*.test.ts'],
          exclude: ['**/node_modules/**', '**/*.int.test.ts', '**/*.prop.test.ts'],
          environment: 'node',
        },
      },
    ],
  },
});
