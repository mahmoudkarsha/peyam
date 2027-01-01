/** How often the live connections are looked after. A class, so that a test can be quicker than a minute. */
export class LiveTimes {
  /** How often a copy says that its connections live. */
  readonly beatMs: number = 20_000;
  /** How long somebody counts as online after the last sign of life. */
  readonly aliveMs: number = 60_000;
  /** How often the login, the membership and the organization of every connection are checked. */
  readonly checkMs: number = 60_000;
  /** How long a client may take to answer a sign of life. */
  readonly answerMs: number = 20_000;
}
