import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// Unit tests (decorator metadata via SWC).
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: { include: ['src/**/*.spec.ts'], passWithNoTests: true },
});
