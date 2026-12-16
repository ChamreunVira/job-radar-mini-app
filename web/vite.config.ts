import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// During development the API runs on port 3000, so `/api` calls are forwarded to it.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3000' }, allowedHosts: ['.trycloudflare.com'] },
});
