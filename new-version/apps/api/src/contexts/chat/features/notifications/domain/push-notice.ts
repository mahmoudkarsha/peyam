/** What happened, for the service worker and the phone. Only IDs, and what a phone needs to ring (contract-rules, "notifications"). */
export type PushData =
  | {
      readonly type: "MESSAGE_CREATED";
      readonly organizationId: string;
      readonly conversationId: string;
      readonly messageId: string;
    }
  | {
      readonly type: "CALL_RINGING";
      readonly organizationId: string;
      readonly conversationId: string;
      readonly callId: string;
      readonly route: "DIRECT" | "MEDIA_SERVER";
      readonly video: boolean;
      readonly recorded: boolean;
      readonly callerName: string;
    }
  | { readonly type: "CALL_ENDED"; readonly callId: string }
  | {
      readonly type: "CALL_STARTED";
      readonly organizationId: string;
      readonly conversationId: string;
      readonly callId: string;
    }
  | {
      readonly type: "RECORDING_NOTICE_CHANGED";
      readonly organizationId: string;
      readonly recordingEnabled: boolean;
      readonly changedAt: string;
    };

/** One notification, as it is for everybody who reads the same language. */
export interface PushNotice {
  readonly data: PushData;
  /** What somebody reads. Missing when only the app has to do something, such as ring. */
  readonly shown?: { readonly title: string; readonly body: string };
  /**
   * What somebody reads on an iPhone when `shown` is missing. Apple wakes a closed app only for calls that come over a connection to Apple of
   * our own, which we don't have: an iPhone shows a call and doesn't ring.
   */
  readonly shownOnIphone?: { readonly title: string; readonly body: string };
  /** A newer one with the same tag takes the place of this one. */
  readonly tag: string;
  /** After that it is of no use, and nobody delivers it any more. */
  readonly until: Date;
  /** Wakes a sleeping phone. */
  readonly isUrgent: boolean;
}
