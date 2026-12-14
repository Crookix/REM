import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { execSync } from 'node:child_process';

/*
 * Version de recette : un seul fichier HTML autonome (scripts, styles, polices et SheetJS inclus)
 * qui s'ouvre par double-clic, sans serveur. Sans /api/moi, l'application reste en démo,
 * avec ses données fictives et le sélecteur de profil.
 */
const commit = (() => {
  try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'local'; }
})();

export default defineConfig({
  plugins: [react(), viteSingleFile({ removeViteModuleLoader: true })],
  base: './',
  publicDir: false,
  define: {
    __RECETTE__: JSON.stringify({ commit, date: new Date().toISOString().slice(0, 10) }),
  },
  build: { outDir: 'dist-recette', sourcemap: false, assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 5000 },
});
