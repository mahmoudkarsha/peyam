import { createECDH } from "node:crypto";

/** The curve of web push (RFC 8292). */
const CURVE = "prime256v1";

/** What this server proves itself with to the push services of browsers. */
export interface VapidKeys {
  readonly publicKey: string;
  readonly privateKey: string;
  /** Where a push service can reach whoever runs this server: `mailto:…` or `https://…`. */
  readonly subject: string;
}

/** Whether both are written as base64url and belong together. Of a wrong pair, every browser refuses every notification. */
export function isVapidPair(publicKey: string, privateKey: string): boolean {
  if (!/^[\w-]{87}$/.test(publicKey) || !/^[\w-]{43}$/.test(privateKey))
    return false;
  try {
    const own = createECDH(CURVE);
    own.setPrivateKey(privateKey, "base64url");
    return own.getPublicKey("base64url") === publicKey;
  } catch {
    return false;
  }
}

/** Whether a browser can have made these keys: a point on the curve, and 16 random bytes. Nothing can be encrypted for any others. */
export function isBrowserKeys(publicKey: string, secret: string): boolean {
  if (!/^[\w-]{87}=?$/.test(publicKey) || !/^[\w-]{22}={0,2}$/.test(secret))
    return false;
  try {
    const own = createECDH(CURVE);
    own.generateKeys();
    own.computeSecret(publicKey, "base64url");
    return true;
  } catch {
    return false;
  }
}
