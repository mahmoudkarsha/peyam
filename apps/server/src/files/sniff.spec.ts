import { describe, expect, it } from 'vitest';
import { sniff } from './files.service.js';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const pdf = Buffer.from('%PDF-1.7\n%âãÏÓ\n1 0 obj\n<<>>\nendobj\n');

describe('sniff (magic-byte validation)', () => {
  it('accepts real images regardless of the declared name', async () => {
    expect(await sniff(png, 'photo.png', 'message')).toEqual(['png', 'image/png']);
    expect(await sniff(png, 'renamed.bin', 'avatar')).toEqual(['png', 'image/png']);
  });

  it('accepts PDFs for messages but not as avatars', async () => {
    expect((await sniff(pdf, 'doc.pdf', 'message'))[0]).toBe('pdf');
    await expect(sniff(pdf, 'doc.pdf', 'avatar')).rejects.toThrow('Avatars must be images');
  });

  it('rejects executables disguised as documents', async () => {
    const exe = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(200)]);
    await expect(sniff(exe, 'invoice.pdf', 'message')).rejects.toThrow('Unsupported file type');
  });

  it('accepts UTF-8 text only when declared as .txt', async () => {
    const txt = Buffer.from('hello world — سلام');
    expect(await sniff(txt, 'notes.txt', 'message')).toEqual(['txt', 'text/plain; charset=utf-8']);
    await expect(sniff(txt, 'notes.html', 'message')).rejects.toThrow();
  });
});
