import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
    // 이 통합이 공유 inspect 저장소를 열어 두어 Windows에서 두 번째 dev 서버 시작이 실패한다.
    builtinDevTools: { integrations: { vite: false } },
  },
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
  preview: {
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
})
