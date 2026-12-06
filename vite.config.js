import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const emptyStubPath = path.resolve(__dirname, 'src/utils/emptyStub.js');

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      html2canvas: emptyStubPath,
      canvg: emptyStubPath,
      dompurify: emptyStubPath,
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'konva-vendor': ['konva', 'react-konva'],
          'lucide-vendor': ['lucide-react'],
        },
      },
    },
  },
});
