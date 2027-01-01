import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from "@nestjs/common";
import type { Request, Response } from "express";
import multer from "multer";
import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import type { FilePurpose } from "../../../domain/file.js";
import { FileTooLargeError } from "../../../domain/file.errors.js";
import { MAX_REQUEST_BYTES } from "../../../domain/file-limits.js";

/** The names, the purpose and what stands between the parts. */
const AROUND_BYTES = 64 * 1024;
const MAX_BODY_BYTES = MAX_REQUEST_BYTES + AROUND_BYTES;
const PURPOSES: readonly string[] = [
  "MESSAGE",
  "MEMBER_PICTURE",
  "CONVERSATION_PICTURE",
] satisfies FilePurpose[];

const parse = multer({
  storage: multer.memoryStorage(),
  // The parser calls a file that is exactly as large as its limit too large, so it gets one byte more.
  limits: {
    fileSize: MAX_REQUEST_BYTES + 1,
    fieldSize: 100,
    fields: 1,
    files: 1,
    parts: 2,
  },
  defParamCharset: "utf8",
}).single("file");

/**
 * Reads the one file of a `multipart/form-data` request into memory, in the field `file`. Nothing is written to the disk, and a body that
 * is too large is not kept.
 */
@Injectable()
export class OneFileInterceptor implements NestInterceptor {
  async intercept(context: ExecutionContext, next: CallHandler) {
    const http = context.switchToHttp();
    await read(http.getRequest<Request>(), http.getResponse<Response>());
    return next.handle();
  }
}

async function read(request: Request, response: Response): Promise<void> {
  if (Number(request.headers["content-length"] ?? 0) > MAX_BODY_BYTES) {
    await drain(request);
    throw new FileTooLargeError(MAX_REQUEST_BYTES);
  }
  await new Promise<void>((resolve, reject) => {
    let received = 0;
    // A body without a length is counted on its way.
    const count = (chunk: Buffer) => {
      received += chunk.length;
      if (received <= MAX_BODY_BYTES) return;
      request.off("data", count);
      request.unpipe();
      void drain(request).then(() => {
        reject(new FileTooLargeError(MAX_REQUEST_BYTES));
      });
    };
    if (request.is("multipart/form-data")) request.on("data", count);
    void parse(request, response, (error: unknown) => {
      request.off("data", count);
      if (error) reject(refusalOf(error));
      else resolve();
    });
  });
}

/**
 * Throws away the rest of a body that is too large, so that the sender reads the answer instead of a broken connection. After twice the
 * limit the answer is given without waiting.
 */
async function drain(request: Request): Promise<void> {
  if (request.readableEnded) return;
  await new Promise<void>((resolve) => {
    let thrownAway = 0;
    request.on("data", (chunk: Buffer) => {
      thrownAway += chunk.length;
      if (thrownAway > 2 * MAX_BODY_BYTES) resolve();
    });
    request.once("end", resolve);
    request.once("close", resolve);
    request.resume();
  });
}

function refusalOf(error: unknown): Error {
  const { code } = error as { code?: string };
  if (code === "LIMIT_FILE_SIZE")
    return new FileTooLargeError(MAX_REQUEST_BYTES);
  // More parts than these two, a file in another field, or a body that is no multipart.
  return new ValidationFailedError([{ field: "file", code: "NOT_ALLOWED" }]);
}

/** What {@link OneFileInterceptor} read. */
export interface ReadFile {
  readonly purpose: FilePurpose;
  readonly name: string;
  readonly content: Buffer;
}

/** @throws ValidationFailedError when the file or what it is for is missing, or something else came with them. */
export function uploadedFile({ file, body }: Request): ReadFile {
  const fields = (body ?? {}) as Readonly<Record<string, unknown>>;
  const unknown = Object.keys(fields).find((field) => field !== "purpose");
  if (unknown !== undefined)
    throw new ValidationFailedError([
      { field: unknown, code: "UNKNOWN_FIELD" },
    ]);
  if (file === undefined)
    throw new ValidationFailedError([{ field: "file", code: "REQUIRED" }]);
  if (file.size === 0)
    throw new ValidationFailedError([{ field: "file", code: "TOO_SMALL" }]);
  return {
    purpose: purposeOf(fields["purpose"]),
    name: file.originalname,
    content: file.buffer,
  };
}

function purposeOf(sent: unknown): FilePurpose {
  if (typeof sent === "string" && PURPOSES.includes(sent))
    return sent as FilePurpose;
  const code = sent === undefined ? "REQUIRED" : "NOT_ALLOWED";
  throw new ValidationFailedError([{ field: "purpose", code }]);
}
