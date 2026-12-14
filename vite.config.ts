import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // chemins relatifs : le site marche à la racine comme dans un sous-chemin (/rem/) derrière le proxy
  base: './',
  define: { __RECETTE__: 'null' },
  build: { outDir: 'dist', sourcemap: false },
});
