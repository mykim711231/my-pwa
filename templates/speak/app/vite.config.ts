import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const { name, language, color } = JSON.parse(readFileSync(new URL('../Doc/course.json', import.meta.url), 'utf8'));
const base = `/${name}/`;
export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      injectRegister: null,
      registerType: 'prompt',
      manifest: {
        id: base, name, short_name: name, description: `${language} 회화 PWA`,
        start_url: base, scope: base, lang: 'ko', display: 'standalone',
        theme_color: color, background_color: '#f5f7fb',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,json,webmanifest}'],
        cleanupOutdatedCaches: true, navigateFallback: 'index.html',
      },
    }),
  ],
});
