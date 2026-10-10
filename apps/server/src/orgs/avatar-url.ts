/** Public avatar URL for a user; the file id doubles as a cache-busting version. */
export function avatarUrl(userId: string, image: string | null | undefined): string | null {
  if (!image) return null;
  if (image.startsWith('file:')) return `/api/avatars/${userId}?v=${image.slice(-8)}`;
  return image;
}
