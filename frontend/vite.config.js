import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api/rag': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/api/agents': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/api/vendors': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/api/requests': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/api/inventory': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/api/quotes': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
});
