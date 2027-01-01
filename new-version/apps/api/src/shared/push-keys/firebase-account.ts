import { createPrivateKey } from "node:crypto";

/** The service account with which this server sends through Firebase. */
export interface FirebaseAccount {
  readonly projectId: string;
  readonly clientEmail: string;
  /** PEM. */
  readonly privateKey: string;
  /** Where Google gives the token for a request. */
  readonly tokenUrl: string;
}

const GOOGLE = "https://oauth2.googleapis.com/token";

/**
 * Reads the file that Firebase gives for a service account: its JSON, or the base64 of it, which fits into one line of an env file. Undefined
 * when it isn't one.
 */
export function readFirebaseAccount(text: string): FirebaseAccount | undefined {
  const file = jsonIn(
    text.trim().startsWith("{")
      ? text
      : Buffer.from(text, "base64").toString("utf8"),
  );
  const {
    project_id: projectId,
    client_email: clientEmail,
    private_key: privateKey,
    token_uri: tokenUrl = GOOGLE,
  } = file;
  const isWhole =
    isText(projectId) &&
    isText(clientEmail) &&
    isText(privateKey) &&
    isText(tokenUrl) &&
    URL.canParse(tokenUrl) &&
    isPrivateKey(privateKey);
  return isWhole ? { projectId, clientEmail, privateKey, tokenUrl } : undefined;
}

function jsonIn(text: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

const isText = (value: unknown): value is string =>
  typeof value === "string" && value !== "";

function isPrivateKey(pem: string): boolean {
  try {
    return createPrivateKey(pem).asymmetricKeyType === "rsa";
  } catch {
    return false;
  }
}
