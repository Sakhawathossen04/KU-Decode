import { fileURLToPath, URL } from 'node:url';
import type { ServerResponse } from 'node:http';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    base: './',
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      open: false,
      proxy: {
        '/llm': {
          target: env.FREELLMAPI_URL || 'http://localhost:3001',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/llm/, ''),
          configure: (proxy) => {
            proxy.on('error', (_err, _req, res) => {
              const serverRes = res as ServerResponse | undefined;
              if (serverRes && !serverRes.headersSent) {
                serverRes.writeHead(200, { 'Content-Type': 'application/json' });
                serverRes.end(JSON.stringify({ offline: true }));
              }
            });
          },
        },
      },
    },
    build: {
      target: 'es2022',
      assetsInlineLimit: 0,
    },
  };
});
