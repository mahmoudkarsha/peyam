import {
  createDecipheriv,
  createECDH,
  createHmac,
  randomBytes,
} from "node:crypto";

/** What a browser made for a subscription, and how it opens a notification (RFC 8291). */
export class TestBrowser {
  private readonly ecdh = createECDH("prime256v1");
  private readonly secret = randomBytes(16);
  readonly keys: { readonly p256dh: string; readonly auth: string };

  constructor() {
    const p256dh = this.ecdh.generateKeys().toString("base64url");
    this.keys = { p256dh, auth: this.secret.toString("base64url") };
  }

  /** Throws when it was meant for another one. */
  open(body: Buffer): unknown {
    const salt = body.subarray(0, 16);
    const length = body.readUInt8(20);
    const theirs = body.subarray(21, 21 + length);
    const sealed = body.subarray(21 + length);
    const one = Buffer.from([1]);
    const shared = hmac(this.secret, this.ecdh.computeSecret(theirs));
    const material = hmac(
      shared,
      "WebPush: info\0",
      this.ecdh.getPublicKey(),
      theirs,
      one,
    );
    const key = hmac(salt, material);
    const content = hmac(key, "Content-Encoding: aes128gcm\0", one);
    const nonce = hmac(key, "Content-Encoding: nonce\0", one);
    const opened = createDecipheriv(
      "aes-128-gcm",
      content.subarray(0, 16),
      nonce.subarray(0, 12),
    );
    opened.setAuthTag(sealed.subarray(-16));
    const plain = Buffer.concat([
      opened.update(sealed.subarray(0, -16)),
      opened.final(),
    ]);
    return JSON.parse(plain.subarray(0, plain.lastIndexOf(2)).toString("utf8"));
  }
}

function hmac(key: Buffer, ...data: (Buffer | string)[]): Buffer {
  const sum = createHmac("sha256", key);
  for (const piece of data) sum.update(piece);
  return sum.digest();
}
