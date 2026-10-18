import type { Request, Response } from 'express';
import type { Readable } from 'node:stream';
import type { StorageService } from '../infra/storage.service.js';

const INLINE = /^(image|audio|video)\/|^application\/pdf$/;

/** Streams a stored object to the response with HTTP Range support (audio/video seeking). */
export async function sendStoredFile(
  storage: Pick<StorageService, 'get'>,
  f: { key: string; mime: string; name: string },
  req: Request,
  res: Response,
  opts: { cache: string; attachment?: boolean },
): Promise<void> {
  const range = typeof req.headers.range === 'string' ? req.headers.range : undefined;
  const obj = await storage.get(f.key, range);
  res.status(range && obj.ContentRange ? 206 : 200);
  res.setHeader('Content-Type', f.mime);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', opts.cache);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (obj.ContentLength !== undefined) res.setHeader('Content-Length', String(obj.ContentLength));
  if (obj.ContentRange) res.setHeader('Content-Range', obj.ContentRange);
  const disposition = !opts.attachment && INLINE.test(f.mime) ? 'inline' : 'attachment';
  res.setHeader('Content-Disposition', `${disposition}; filename*=UTF-8''${encodeURIComponent(f.name)}`);
  (obj.Body as Readable).pipe(res);
}
