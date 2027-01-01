/** The key that `.env.example` publishes, so that a developer can start at once. Production refuses it. */
export const DEVELOPMENT_ENCRYPTION_KEY =
  "ZGV2LW9ubHktZW5jcnlwdGlvbi1rZXktMzJieXRlcyE="; // gitleaks:allow (published on purpose, refused in production)

const VERSION = /^[1-9]\d{0,3}$/;
/** `<version>:<32 bytes in base64>`. Checked as text, because Node's decoder drops what it doesn't understand. */
const KEY = /^([1-9]\d{0,3}):([A-Za-z0-9+/]{43}=)$/;

/** The keys of the field encryption by version (SEC-PII-03b). It has no readable fields, so a logged config shows none. */
export class EncryptionKeys {
  readonly #keys: ReadonlyMap<number, Buffer>;

  /** The version that new values are written with. */
  readonly currentVersion: number;

  constructor(keys: ReadonlyMap<number, Buffer>, currentVersion: number) {
    if (!keys.has(currentVersion))
      throw new Error(`No encryption key of version ${String(currentVersion)}`);
    this.#keys = new Map(keys);
    this.currentVersion = currentVersion;
  }

  of(version: number): Buffer | undefined {
    return this.#keys.get(version);
  }
}

/**
 * Reads `PII_KEYS` (`1:<key>,2:<key>`) and `PII_KEY_CURRENT`. They are two settings, so that a new key can reach every copy
 * of the app before the first value is written with it (SEC-PII-03c).
 *
 * @returns The keys, or the names of the settings that are missing or wrong, never their values.
 */
export function readEncryptionKeys(
  values: Readonly<Record<string, unknown>>,
  { isOnServer }: { readonly isOnServer: boolean },
): EncryptionKeys | string[] {
  const { PII_KEYS: list, PII_KEY_CURRENT: current } = values;
  const keys = keysIn(list, isOnServer);
  if (keys === undefined) return ["PII_KEYS"];
  if (typeof current !== "string" || !VERSION.test(current))
    return ["PII_KEY_CURRENT"];
  const version = Number(current);
  return keys.has(version)
    ? new EncryptionKeys(keys, version)
    : ["PII_KEY_CURRENT"];
}

/** @returns Nothing when one of the keys is wrong, or a version is there twice. */
function keysIn(
  list: unknown,
  isOnServer: boolean,
): Map<number, Buffer> | undefined {
  if (typeof list !== "string") return undefined;
  const keys = new Map<number, Buffer>();
  for (const entry of list.split(",")) {
    const [, version, key] = KEY.exec(entry.trim()) ?? [];
    if (version === undefined || key === undefined) return undefined;
    if (isOnServer && key === DEVELOPMENT_ENCRYPTION_KEY) return undefined;
    if (keys.has(Number(version))) return undefined;
    keys.set(Number(version), Buffer.from(key, "base64"));
  }
  return keys;
}
