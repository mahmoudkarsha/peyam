import { adminClient, inferAdditionalFields, organizationClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

/**
 * Better Auth client. The web app is served from the same origin as the API (Caddy in
 * production, the Vite proxy in development), so the session travels as an httpOnly cookie.
 */
export const authClient = createAuthClient({
  baseURL: window.location.origin,
  basePath: '/api/auth',
  plugins: [
    organizationClient(),
    adminClient(),
    inferAdditionalFields({ user: { locale: { type: 'string', required: false } } }),
  ],
});

/** Better Auth client calls return `{ data, error }`; this throws on error instead. */
export async function unwrap<T>(p: Promise<{ data: T | null; error: { message?: string; status?: number; code?: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) {
    const err = new Error(error.message ?? 'Request failed') as Error & { status?: number; code?: string };
    err.status = error.status;
    err.code = error.code;
    throw err;
  }
  return data as T;
}
