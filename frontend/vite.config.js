import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/PROYECTO-REACT-JS-UNIDAD-4/',
  build: {
    outDir: '../docs',
  },
});
