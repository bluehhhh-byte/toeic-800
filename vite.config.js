import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves project sites under /<repo>/ when built in Actions.
export default defineConfig({
  plugins: [react()],
  base: process.env.GITHUB_ACTIONS ? '/toeic-800/' : '/',
});
