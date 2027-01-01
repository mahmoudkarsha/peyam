import type { MemberPermission } from "@newstarters/talk-authorization";
import type { Locale } from "@/shared/languages/locale.js";

/** A person on one browser or phone. */
export interface Login {
  readonly userId: string;
  readonly sessionId: string;
}

/** A login that counts, the language of its person, and what they may do in the organization now. */
export interface OpenLogin extends Login {
  readonly locale: Locale;
  readonly permissions: readonly MemberPermission[];
}
