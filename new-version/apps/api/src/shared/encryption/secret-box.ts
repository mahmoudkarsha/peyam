import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { EncryptionKeys } from "./encryption-keys.js";

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;
/** `<key version>:<iv>:<tag>:<ciphertext>` (SEC-PII-03a). The ciphertext of an empty text is empty. */
const SEALED =
  /^([1-9]\d{0,3}):([A-Za-z0-9+/]+={0,2}):([A-Za-z0-9+/]+={0,2}):([A-Za-z0-9+/]*={0,2})$/;

/** Where an encrypted value is stored. A value copied to another place can't be read there. */
export interface Place {
  /** With its schema: `organizations.secrets`. */
  readonly table: string;
  readonly column: string;
  /** Of the row, so a new row needs its ID before its value is encrypted. */
  readonly id: string;
  /** Of the row, when its table has one. */
  readonly organizationId?: string | undefined;
}

/** A stored value that can't be read. The message names the place and never what is stored. */
export class DecryptionError extends Error {
  constructor({ table, column, id }: Place, reason: string) {
    super(`Can't decrypt ${table}.${column} of row ${id}: ${reason}`);
    this.name = "DecryptionError";
  }
}

/**
 * The one place that encrypts and decrypts fields (SEC-PII-03e). The place is authenticated with the value, so changing how
 * it is written down makes every stored value unreadable.
 */
export class SecretBox {
  private readonly keys: EncryptionKeys;

  constructor(keys: EncryptionKeys) {
    this.keys = keys;
  }

  /** How every value starts that is written now. */
  get currentPrefix(): string {
    return `${String(this.keys.currentVersion)}:`;
  }

  seal(plain: string, place: Place): string {
    const version = this.keys.currentVersion;
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, this.keyOf(version, place), iv, {
      authTagLength: TAG_BYTES,
    });
    cipher.setAAD(boundTo(place));
    const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
    const parts = [iv, cipher.getAuthTag(), body];
    return [version, ...parts.map((part) => part.toString("base64"))].join(":");
  }

  /** @throws DecryptionError when the text was changed, belongs to another place or names a key that isn't there. */
  open(sealed: string, place: Place): string {
    const match = SEALED.exec(sealed);
    if (match === null)
      throw new DecryptionError(place, "it isn't an encrypted value");
    const [, version = "", ...parts] = match;
    const [iv, tag, body] = parts.map((part) => Buffer.from(part, "base64"));
    if (iv?.length !== IV_BYTES || tag?.length !== TAG_BYTES || !body)
      throw new DecryptionError(place, "it isn't an encrypted value");
    const key = this.keyOf(Number(version), place);
    const decipher = createDecipheriv(ALGORITHM, key, iv, {
      authTagLength: TAG_BYTES,
    });
    decipher.setAAD(boundTo(place));
    decipher.setAuthTag(tag);
    try {
      const plain = [decipher.update(body), decipher.final()];
      return Buffer.concat(plain).toString("utf8");
    } catch {
      throw new DecryptionError(
        place,
        "it was changed, belongs to another place or has another key",
      );
    }
  }

  private keyOf(version: number, place: Place): Buffer {
    const key = this.keys.of(version);
    if (key === undefined)
      throw new DecryptionError(
        place,
        `there is no key of version ${String(version)}`,
      );
    return key;
  }
}

function boundTo({ table, column, id, organizationId }: Place): Buffer {
  return Buffer.from(
    JSON.stringify([table, column, id, organizationId ?? null]),
    "utf8",
  );
}
