import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const proxyTarget = (env.VITE_API_PROXY_TARGET || env.VITE_API_BASE_URL || 'https://app-atheniq-dev-webapi.azurewebsites.net').replace(
    /\/$/,
    ''
  );
  const useProxy =
    mode === 'development' ||
    env.VITE_API_USE_PROXY === '1' ||
    env.VITE_API_USE_PROXY === 'true';

  return {
    server: {
      port: Number(env.VITE_DEV_PORT || 3000),
      host: '0.0.0.0',
      // Browser calls same-origin /api/* ; Vite forwards to live Azure (avoids CORS blocks).
      proxy: useProxy
        ? {
            '/api': {
              target: proxyTarget,
              changeOrigin: true,
              secure: true,
              timeout: 120000,
            },
            '/health': { target: proxyTarget, changeOrigin: true, secure: true },
          }
        : undefined,
    },
    plugins: [react()],
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
  };
});
