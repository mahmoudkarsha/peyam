/** Human-readable error message for API / Better Auth errors. */
export function errorMessage(
  err: unknown,
  t: (k: string, o?: Record<string, unknown>) => string,
): string {
  const e = err as { code?: string; message?: string; status?: number };
  if (e?.code) {
    const key = `errors.${e.code}`;
    const translated = t(key);
    if (translated !== key) return translated;
  }
  if (e?.status === 0 || e?.message === 'Failed to fetch') return t('errors.NETWORK');
  return e?.message || t('errors.generic');
}
