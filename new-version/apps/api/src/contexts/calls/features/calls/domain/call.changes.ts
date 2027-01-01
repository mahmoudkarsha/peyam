/** Why a call is over for somebody. */
export type CallEndReason =
  | "ENDED"
  | "REJECTED"
  | "NO_ANSWER"
  | "ANSWERED_ELSEWHERE"
  | "FAILED"
  | "ENDED_BY_MODERATOR"
  | "REMOVED";

/** Why a call is over for everybody. */
export type WholeEndReason = Exclude<
  CallEndReason,
  "ANSWERED_ELSEWHERE" | "REMOVED"
>;

/** Something that happened to a call, and that others have to hear. They stay in this area. */
export type CallChange =
  /** It rings for them. */
  | { readonly kind: "RANG"; readonly userIds: readonly string[] }
  /** It doesn't ring for them any more, and may go on for others. Missing devices: all of them. */
  | {
      readonly kind: "STOPPED_RINGING";
      readonly userIds: readonly string[];
      readonly reason: "REJECTED" | "NO_ANSWER" | "ANSWERED_ELSEWHERE";
    }
  /** Somebody came or went. */
  | { readonly kind: "PEOPLE" }
  /** They are out, and their connection to the media server has to end. */
  | {
      readonly kind: "OUT";
      readonly userId: string;
      readonly isRemoved: boolean;
    }
  | {
      readonly kind: "SCREEN";
      readonly userId: string;
      readonly isShared: boolean;
    }
  /** The screen of this person has to stop, because another one took its place. */
  | { readonly kind: "SCREEN_TAKEN"; readonly userId: string }
  | {
      readonly kind: "ENDED";
      readonly reason: WholeEndReason;
      /** Who was in it or heard it ring until now. */
      readonly userIds: readonly string[];
      /** It never rang: nobody but who started it knows of it. */
      readonly wasPrepared: boolean;
    };
