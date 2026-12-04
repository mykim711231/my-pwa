import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import pkg from './package.json';

export default defineConfig({
  base: '/@@APP_NAME@@/',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_BUILD__: JSON.stringify(process.env.GITHUB_SHA?.slice(0, 7) ?? `local-${new Date().toISOString().slice(0, 19)}`),
  },
  css: { postcss: { plugins: [tailwindcss(), autoprefixer()] } },
  plugins: [
    react(),
    {
      name: '@@APP_ID@@-browser-entry',
      enforce: 'post',
      generateBundle(_, bundle) {
        const index = bundle['index.html'];
        if (!index || index.type !== 'asset') return;
        const source = typeof index.source === 'string' ? index.source : Buffer.from(index.source).toString('utf8');
        // 앱 CSS는 렌더를 막지 않도록 비동기로 바꾼다. 스플래시는 index.html에 인라인돼 있어
        // 첫 페인트가 CSS 다운로드를 기다리지 않는다.
        const asyncCss = source.replace(
          /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/g,
          (_, href) => `<link rel="stylesheet" href="${href}" media="print" onload="this.media='all'"><noscript><link rel="stylesheet" href="${href}"></noscript>`,
        );
        index.source = asyncCss;
        const html = asyncCss
          .replace(/<link\b[^>]*rel=["']manifest["'][^>]*>/gi, '')
          .replace('<title>@@APP_NAME@@</title>', '<title>@@APP_NAME@@ · 브라우저</title>');
        this.emitFile({ type: 'asset', fileName: 'browser.html', source: html });
      },
    },
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'],
      manifest: {
        id: '/@@APP_NAME@@/',
        name: '@@APP_NAME@@',
        short_name: '@@APP_NAME@@',
        lang: 'ko',
        start_url: '/@@APP_NAME@@/',
        scope: '/@@APP_NAME@@/',
        display: 'standalone',
        background_color: '@@BRAND_COLOR@@',
        theme_color: '@@BRAND_COLOR@@',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}', 'data/lessons-meta.json'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        skipWaiting: false,
        clientsClaim: true,
        runtimeCaching: [{
          // 교재 본문·사전·검색 인덱스는 설치 때 받지 않고, 처음 열 때 캐시한다.
          urlPattern: /\/data\/[^/]+\.json$/,
          handler: 'StaleWhileRevalidate',
          options: { cacheName: '@@APP_ID@@-data', expiration: { maxEntries: 100 } },
        }, {
          urlPattern: /\/tts\/[0-9a-f]+\.mp3$/,
          handler: 'CacheFirst',
          options: { cacheName: '@@APP_ID@@-tts-audio', rangeRequests: true, cacheableResponse: { statuses: [0, 200] }, expiration: { maxEntries: 1200 } },
        }],
      },
    }),
  ],
});
