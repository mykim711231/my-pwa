import { defineConfig } from 'vitest/config';

// 동작 회귀 테스트 전용 설정. 앱 빌드(vite.config.ts)와 PWA 플러그인은 쓰지 않는다.
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  define: { __APP_VERSION__: '"test"', __APP_BUILD__: '"test"' },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
