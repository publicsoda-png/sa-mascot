import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Apps (standalone PWA + host-demo). Assets serveres fra roden (publicDir = assets/).
export default defineConfig({
  root: resolve(__dirname, 'apps'),
  publicDir: resolve(__dirname, 'assets'),
  server: { port: 5180, strictPort: true, host: true },
  preview: { port: 5180, strictPort: true, host: true },
  build: {
    outDir: resolve(__dirname, 'dist/site'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'apps/index.html'),
        standalone: resolve(__dirname, 'apps/standalone/index.html'),
        demo: resolve(__dirname, 'apps/host-demo/index.html'),
        embed: resolve(__dirname, 'apps/host-demo/embed.html'),
        gate: resolve(__dirname, 'apps/gate-a/index.html'),
      },
    },
  },
});
