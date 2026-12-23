import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true, // 구글에 등록한 주소와 달라지지 않게 함
    headers: { 'Referrer-Policy': 'no-referrer-when-downgrade' }, // localhost에서 구글 로그인할 때 필요
  },
});
