import { defineConfig } from 'vite';
export default defineConfig({
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  server: { port: 5199, strictPort: true },
  preview: { port: 5198, strictPort: true },
});
