import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifestFilename: 'manifest.json',
      manifest: {
        id: '/',
        name: '텍스트 RPG',
        short_name: '텍스트 RPG',
        description: '산마을에서 시작하는 텍스트 모험',
        lang: 'ko',
        start_url: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#072328',
        background_color: '#072328',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 화면 파일만 저장합니다. 게임 데이터는 항상 서버에서 받아옵니다.
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        globIgnores: ['**/Build/**', 'push-sw.js'], // Unity 빌드는 크기 때문에 제외, 알림 처리는 아래에서 불러옴
        importScripts: ['/push-sw.js'],
      },
    }),
  ],
  server: {
    port: 5173,
    strictPort: true, // 구글에 등록한 주소와 달라지지 않게 함
    headers: { 'Referrer-Policy': 'no-referrer-when-downgrade' }, // localhost에서 구글 로그인할 때 필요
  },
});
