import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

export default defineConfig({
  base: '/workout-logger/',
  plugins: [preact()],
  test: {
    environment: 'jsdom',
    globals: false,
  },
});
