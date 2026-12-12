import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Runs only the evaluation, which calls the real language model. Use: npm run eval
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { include: ['test/eval/**/*.eval.ts'], setupFiles: ['test/setup.ts'], testTimeout: 900_000, hookTimeout: 120_000 },
});
