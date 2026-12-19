import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({ mode }) => {
  const real = mode === 'real';
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: [
        ...(real ? [{
          find: /^\.\/modeEntry$/,
          replacement: path.resolve(__dirname, 'src/components/auth/RealAuthApp.tsx'),
        }] : []),
        { find: '@', replacement: path.resolve(__dirname, '.') },
      ],
    },
    server: {
      proxy: real ? {
        '/api/v1': { target: process.env.SECURELAB_DEV_API ?? 'http://127.0.0.1:28083' },
      } : undefined,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
