import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/mindmap/' : '/',
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/oauth-github': {
        target: 'https://github.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/oauth-github/, ''),
      },
    },
  },
})
