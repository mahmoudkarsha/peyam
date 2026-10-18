import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import busboy from 'busboy';
import { fileTypeFromBuffer } from 'file-type';
import { Types, type Model } from 'mongoose';
import { PassThrough, type Readable } from 'node:stream';
import type { Request } from 'express';
import { ALLOWED_FILE_EXTENSIONS, type FileDto } from '@messenger/shared';
import { AuthDbService } from '../auth/auth-db.service.js';
import type { Actor } from '../conversations/actor.js';
import { type ConversationMemberDoc, type FileDoc, MODELS } from '../db/schemas.js';
import { StorageService } from '../infra/storage.service.js';

type Purpose = 'message' | 'avatar' | 'conversation-avatar';
const SNIFF_BYTES = 4100;
const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp']);
/** file-type results that map to an allowed family. */
const DETECTED_ALIASES: Record<string, string[]> = {
  cfb: ['doc', 'xls', 'ppt'], // legacy Office compound files
  qt: ['mov'],
  opus: ['ogg', 'oga'],
};

/** Reads at least `n` bytes (or until end) without destroying the stream; leaves it paused. */
function readHead(stream: Readable, n: number): Promise<{ head: Buffer; ended: boolean }> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let len = 0;
    const cleanup = () => {
      stream.off('data', onData);
      stream.off('end', onEnd);
      stream.off('error', onError);
    };
    const onData = (c: Buffer) => {
      chunks.push(c);
      len += c.length;
      if (len >= n) {
        stream.pause();
        cleanup();
        resolve({ head: Buffer.concat(chunks), ended: false });
      }
    };
    const onEnd = () => {
      cleanup();
      resolve({ head: Buffer.concat(chunks), ended: true });
    };
    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };
    stream.on('data', onData);
    stream.on('end', onEnd);
    stream.on('error', onError);
  });
}

function extOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i + 1).toLowerCase() : '';
}

/** Validates content by magic bytes; returns [ext, mime] or throws. */
export async function sniff(head: Buffer, name: string, purpose: Purpose): Promise<[string, string]> {
  const declared = extOf(name);
  const detected = await fileTypeFromBuffer(head);
  const allowed = new Set<string>(ALLOWED_FILE_EXTENSIONS);

  if (!detected) {
    // Plain text has no signature: accept only declared .txt that is valid UTF-8 without NULs.
    if (purpose === 'message' && declared === 'txt' && !head.includes(0)) {
      try {
        new TextDecoder('utf-8', { fatal: true }).decode(head.subarray(0, Math.max(0, head.length - 4)));
        return ['txt', 'text/plain; charset=utf-8'];
      } catch {
        /* fallthrough */
      }
    }
    throw new BadRequestException({ message: 'Unsupported file type', code: 'UNSUPPORTED_TYPE' });
  }

  let ext = detected.ext as string;
  if (DETECTED_ALIASES[ext]) {
    if (!DETECTED_ALIASES[ext]!.includes(declared)) {
      throw new BadRequestException({ message: 'Unsupported file type', code: 'UNSUPPORTED_TYPE' });
    }
    ext = declared;
  }
  if (!allowed.has(ext)) {
    throw new BadRequestException({ message: 'Unsupported file type', code: 'UNSUPPORTED_TYPE' });
  }
  if (purpose !== 'message' && !IMAGE_EXTS.has(ext)) {
    throw new BadRequestException({ message: 'Avatars must be images', code: 'NOT_AN_IMAGE' });
  }
  return [ext, detected.mime];
}

@Injectable()
export class FilesService {
  constructor(
    @InjectModel(MODELS.File) private readonly files: Model<FileDoc>,
    @InjectModel(MODELS.ConversationMember) private readonly members: Model<ConversationMemberDoc>,
    private readonly storage: StorageService,
    private readonly authDb: AuthDbService,
  ) {}

  static toDto(f: { _id: unknown; name: string; mime: string; size: number }): FileDto {
    return { fileId: String(f._id), name: f.name, mime: f.mime, size: f.size, status: 'ready' };
  }

  /**
   * Streams a multipart upload (field `file`) straight to object storage. Nothing touches
   * local disk; the size limit is enforced while streaming.
   */
  upload(actor: Actor, req: Request, purpose: Purpose, maxBytes: number): Promise<FileDto> {
    return new Promise<FileDto>((resolve, reject) => {
      let bb: busboy.Busboy;
      try {
        bb = busboy({ headers: req.headers, limits: { files: 1, fileSize: maxBytes, fields: 5 } });
      } catch {
        reject(new BadRequestException('Expected multipart/form-data'));
        return;
      }
      let handled = false;

      bb.on('file', (_field, stream: Readable, info) => {
        if (handled) {
          stream.resume();
          return;
        }
        handled = true;
        const name = (info.filename || 'file').slice(0, 255);
        void this.consume(actor, stream, name, purpose, maxBytes).then(resolve, reject);
      });
      bb.on('error', (err) => reject(new BadRequestException((err as Error).message)));
      bb.on('close', () => {
        if (!handled) reject(new BadRequestException('No file provided'));
      });
      req.pipe(bb);
    });
  }

  private async consume(
    actor: Actor,
    stream: Readable,
    name: string,
    purpose: Purpose,
    maxBytes: number,
  ): Promise<FileDto> {
    let truncated = false;
    stream.on('limit', () => {
      truncated = true;
    });

    const { head, ended } = await readHead(stream, SNIFF_BYTES);
    let ext: string;
    let mime: string;
    try {
      [ext, mime] = await sniff(head.subarray(0, SNIFF_BYTES), name, purpose);
    } catch (err) {
      stream.resume();
      throw err;
    }

    const id = new Types.ObjectId();
    const key = StorageService.key(actor.orgId, purpose === 'message' ? 'files' : 'avatars', String(id));
    const body = new PassThrough();
    let size = head.length;
    body.write(head);
    if (ended) {
      body.end();
    } else {
      stream.on('data', (c: Buffer) => {
        size += c.length;
      });
      stream.pipe(body);
    }

    await this.storage.put(key, body, mime);
    if (truncated) {
      await this.storage.delete(key).catch(() => undefined);
      throw new PayloadTooLargeException({ message: 'File too large', code: 'FILE_TOO_LARGE', maxBytes });
    }

    const doc = await this.files.create({
      _id: id,
      orgId: actor.orgId,
      uploaderId: actor.userId,
      key,
      name,
      mime,
      ext,
      size,
      purpose,
    });
    return FilesService.toDto(doc);
  }

  /** Download authorization: uploader, or a member of a conversation the file was sent to. */
  async authorize(actor: Actor, fileId: string) {
    if (!Types.ObjectId.isValid(fileId)) throw new NotFoundException('File not found');
    const f = await this.files.findOne({ _id: fileId, orgId: actor.orgId }).lean();
    // Recordings are served only by the recordings routes (org owner / platform admin).
    if (!f || f.purpose === 'recording') throw new NotFoundException('File not found');
    if (f.uploaderId === actor.userId || f.purpose !== 'message') return f;
    if (f.conversationIds.length) {
      const member = await this.members.exists({
        orgId: actor.orgId,
        userId: actor.userId,
        conversationId: { $in: f.conversationIds },
      });
      if (member) return f;
    }
    throw new ForbiddenException('No access to this file');
  }

  /** Avatar of a user who shares the caller's active org (avatar files may live in any org). */
  async avatarFor(actor: Actor, userId: string) {
    const member = await this.authDb.findMember(actor.orgId, userId);
    if (!member) throw new NotFoundException('User not found');
    const user = await this.authDb.findUser(userId);
    const fileId = user?.image?.startsWith('file:') ? user.image.slice(5) : null;
    if (!fileId || !Types.ObjectId.isValid(fileId)) throw new NotFoundException('No avatar');
    const f = await this.files.findOne({ _id: fileId, purpose: 'avatar', uploaderId: userId }).lean();
    if (!f) throw new NotFoundException('No avatar');
    return f;
  }

  async findOwnAvatarFile(actor: Actor, fileId: string) {
    const f = await this.files
      .findOne({ _id: fileId, orgId: actor.orgId, uploaderId: actor.userId, purpose: 'avatar' })
      .lean();
    if (!f) throw new BadRequestException('Invalid avatar file');
    return f;
  }

  async findConversationAvatar(actor: Actor, fileId: string) {
    const f = await this.files
      .findOne({ _id: fileId, orgId: actor.orgId, purpose: 'conversation-avatar' })
      .lean();
    if (!f) throw new BadRequestException('Invalid avatar file');
    return f;
  }

  open(key: string, range?: string) {
    return this.storage.get(key, range);
  }
}
