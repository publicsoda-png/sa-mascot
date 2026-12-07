import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Pakken til værten: ESM uden assets (assets kopieres ved siden af af tools/copy-assets.mjs).
export default defineConfig({
  publicDir: false,
  build: {
    outDir: resolve(__dirname, 'dist/lib'),
    emptyOutDir: true,
    sourcemap: false,
    minify: true,
    lib: {
      entry: { 'sa-mascot': resolve(__dirname, 'src/index.ts'), react: resolve(__dirname, 'src/react/index.tsx') },
      formats: ['es'],
    },
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime'] },
  },
});
