import { androidPublic, skinManifest } from './scripts/skin-assets.mjs';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { eloServiceWorker, eloAndroidBuild, eloPhosphorWoff2, eloRootFiles } from './scripts/vite-plugins.mjs';

// `vite build` gera dist/ (GitHub Pages). `vite build --mode android` gera www/ (Capacitor),
// com a versão do APK lida de android/app/build.gradle.
export default defineConfig(({ mode }) => {
  const android = mode === 'android';
  return {
    // Caminhos relativos: funciona em https://<user>.github.io/Elo-app/ e dentro do APK.
    base: './',
    define: { __ELO_SKINS__: JSON.stringify(skinManifest(android)) },
    plugins: [android && androidPublic(), eloPhosphorWoff2(), tailwindcss(), eloRootFiles(), eloServiceWorker(), android && eloAndroidBuild()].filter(Boolean),
    build: {
      copyPublicDir: !android,
      outDir: android ? 'www' : 'dist',
      emptyOutDir: true,
      assetsDir: 'assets',
      // O app ainda é um bloco único (~700 KB); a divisão por domínio vem nas próximas fases.
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          // Firebase SDK num chunk próprio: muda raramente e fica em cache entre deploys.
          manualChunks(id) {
            if (/node_modules[\\/](?:firebase|@firebase|idb|tslib)[\\/]/.test(id)) return 'firebase';
            // Desenho do avatar: também muda raramente.
            if (/node_modules[\\/]@dicebear[\\/]/.test(id)) return 'avatar';
          }
        }
      }
    },
    server: { port: 5173, strictPort: true },
    preview: { port: 4173, strictPort: true }
  };
});
