import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
/** Fingerprint and size of each data file, so src/core/download.ts can ask for exactly this release's copy. */
const root = new URL('./public/assets/', import.meta.url), data = Object.fromEntries((readdirSync(root, { recursive: true }) as string[]).filter((f) => /\.\w+$/.test(f)).map((f) => { const b = readFileSync(new URL(f.replaceAll('\\', '/'), root)); return [f.replaceAll('\\', '/'), [createHash('sha256').update(b).digest('hex').slice(0, 10), b.length]]; }));
export default defineConfig(({ command }) => ({
  define: { __DATA__: JSON.stringify(command === 'build' ? data : {}) },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  server: { port: 5199, strictPort: true },
  preview: { port: 5198, strictPort: true },
}));
