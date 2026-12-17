import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves project sites under /<repo>/ when built in Actions.
export default defineConfig({
  plugins: [react()],
  base: process.env.GITHUB_ACTIONS ? '/toeic-800/' : '/',
  build: {
    // 콘텐츠 JSON(단어·문제)을 앱 코드와 분리해 따로 받고 따로 캐시한다. 앱 코드만 바뀌면 콘텐츠 청크는 다시 받지 않는다.
    rollupOptions: {
      output: {
        manualChunks(id) {
          const p = id.replace(/\\/g, '/');
          if (p.includes('/src/data/content/')) return 'content';
          if (p.includes('/node_modules/')) return 'vendor';
          return undefined;
        },
      },
    },
    chunkSizeWarningLimit: 700,
  },
});
