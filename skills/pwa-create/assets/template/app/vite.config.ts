import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const { id, name, description, color, basePath: base, offlineFiles = [] } = JSON.parse(readFileSync(new URL('./pwa.json', import.meta.url), 'utf8'));
export default defineConfig({
  base,
  plugins: [
    {
      name: 'pwa-page-metadata',
      transformIndexHtml(html: string) {
        const title = name.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
        return html.replaceAll('__APP_COLOR__', color).replace('__APP_TITLE__', () => title);
      },
    },
    react(),
    VitePWA({
      injectRegister: null,
      registerType: 'prompt',
      manifest: {
        id: base, name, short_name: name, description,
        start_url: base, scope: base, lang: 'ko', display: 'standalone',
        theme_color: color, background_color: '#f5f7fb',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,webmanifest}', ...offlineFiles],
        cacheId: `${id}-${base}`,
        inlineWorkboxRuntime: true,
        skipWaiting: false,
        navigateFallback: 'index.html', clientsClaim: true,
        // Hash routing only needs this app's entry path. A root app can share its host with other apps.
        navigateFallbackAllowlist: [new RegExp('^' + base + '(?:index\\.html)?(?:\\?.*)?$')],
        runtimeCaching: [
          {
            urlPattern: /\/data\/[^/]+\.json$/,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: `${id}-data`, expiration: { maxEntries: 100 } },
          },
          {
            urlPattern: /\/tts\/[^/]+\.mp3$/,
            handler: 'CacheFirst',
            options: {
              cacheName: `${id}-tts-audio`,
              rangeRequests: true,
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 1200 },
            },
          },
        ],
      },
    }),
  ],
});
