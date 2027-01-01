/** Where a notification arrives: a browser, or the app on a phone. */
export type PushPlatform = "WEB" | PhonePlatform;
/** The app on a phone. */
export type PhonePlatform = "ANDROID" | "IOS";

/** What a browser made, so that only it can read its notifications (RFC 8291). */
export interface BrowserKeys {
  readonly publicKey: string;
  readonly secret: string;
}

/** An address of a browser or a phone, for the login that it belongs to. */
export interface PushTarget {
  readonly platform: PushPlatform;
  /** The endpoint of web push, or the token of Firebase. It is in no log, no job and no answer. */
  readonly address: string;
  /** Only for a browser. */
  readonly keys?: BrowserKeys;
}

/** One browser or phone that gets notifications. */
export interface PushRegistration extends PushTarget {
  readonly id: string;
  readonly userId: string;
  readonly sessionId: string;
}
