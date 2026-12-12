import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' lets the build run from any path, including GitHub Pages project URLs.
export default defineConfig({
  base: './',
  plugins: [react()],
});
