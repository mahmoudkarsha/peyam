import type { Locale } from "@/shared/languages/locale.js";

/** A person on one browser or phone. */
export interface Login {
  readonly userId: string;
  readonly sessionId: string;
}

/** A login that counts, and the language of its person. */
export interface OpenLogin extends Login {
  readonly locale: Locale;
}
