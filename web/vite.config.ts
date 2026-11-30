import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type ProxyOptions } from 'vite';

// The env file lives in the repo root (.env), next to the single .gitignore
const envDir = fileURLToPath(new URL('..', import.meta.url));

/** /neon-auth/* → Neon Auth, so its session cookie belongs to this site (prod does the same in functions/) */
function neonAuthProxy(authUrl: string): Record<string, ProxyOptions> {
  if (!authUrl) return {};
  const target = new URL(authUrl.replace(/\/+$/, ''));
  return {
    '/neon-auth': {
      target: target.origin,
      changeOrigin: true,
      secure: true,
      rewrite: (path) => path.replace(/^\/neon-auth/, target.pathname),
      cookieDomainRewrite: { '*': '' },
      cookiePathRewrite: { '*': '/' },
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, envDir, 'VITE_');
  const proxy = neonAuthProxy(env.VITE_NEON_AUTH_URL ?? '');
  return {
    plugins: [react(), tailwindcss()],
    envDir,
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      strictPort: true, // the backend's CORS only allows :5173
      proxy,
    },
    preview: { proxy },
  };
});
