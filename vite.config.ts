import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/** Relative paths, so the build works at a domain root, in a subfolder or on a static host. */
export default defineConfig({ base: './', plugins: [react()], build: { target: 'es2022', chunkSizeWarningLimit: 700 } });
