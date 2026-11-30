// Typed access to the env values (the repo root's .env, see envDir in vite.config.ts), read once.
const useMocks = import.meta.env.VITE_USE_MOCKS === 'true';
const neonAuthUrl = import.meta.env.VITE_NEON_AUTH_URL?.trim() ?? '';

export const env = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1').replace(/\/+$/, ''),
  useMocks,
  /** Neon sign-in when VITE_NEON_AUTH_URL is set (and mocks are off); otherwise local sign-in */
  neonAuth: neonAuthUrl !== '' && !useMocks,
} as const;
