import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist/client',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@firebase/firestore/')) return 'firestore';
        },
      },
    },
  },
  server: {
    hmr: process.env.DISABLE_HMR !== 'true',
    proxy: process.env.VITE_FIREBASE_AUTH_EMULATOR_SAME_ORIGIN === 'true' ? {
      '/identitytoolkit.googleapis.com/': 'http://127.0.0.1:9099',
      '/securetoken.googleapis.com/': 'http://127.0.0.1:9099',
      '/emulator/auth/': 'http://127.0.0.1:9099',
    } : undefined,
  },
});
