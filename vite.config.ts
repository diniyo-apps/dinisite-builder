import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const d = new Date();
const p2 = (n: number) => String(n).padStart(2, '0');
// Build number = date and time (UTC) the app was built, e.g. 20261217.1054
const BUILD = `${d.getUTCFullYear()}${p2(d.getUTCMonth() + 1)}${p2(d.getUTCDate())}.${p2(d.getUTCHours())}${p2(d.getUTCMinutes())}`;

export default defineConfig({
  plugins: [react()],
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __BUILD_ID__: JSON.stringify(BUILD), __BUILD_YEAR__: JSON.stringify(d.getUTCFullYear()) },
  build: { chunkSizeWarningLimit: 900 },
});
