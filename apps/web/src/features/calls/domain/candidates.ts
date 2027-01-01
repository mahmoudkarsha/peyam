/** A way to reach a browser, with the fields that the contract takes. */
export interface Candidate {
  candidate: string;
  sdpMid?: string;
  sdpMLineIndex?: number;
}

/** Only the fields of the contract: a browser's own has more, and `null` where there is nothing. */
export function toCandidate(given: {
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
}): Candidate {
  const { candidate = "", sdpMid, sdpMLineIndex } = given;
  return {
    candidate,
    ...(typeof sdpMid === "string" && { sdpMid }),
    ...(typeof sdpMLineIndex === "number" && { sdpMLineIndex }),
  };
}

/** Holds candidates back until the other side can take them, in their order. */
export class CandidateQueue {
  #waiting: Candidate[] | undefined = [];
  readonly #take: (candidate: Candidate) => void;

  constructor(take: (candidate: Candidate) => void) {
    this.#take = take;
  }

  add(candidate: Candidate): void {
    if (this.#waiting) this.#waiting.push(candidate);
    else this.#take(candidate);
  }

  /** Gives on what waited, and everything from now on at once. */
  open(): void {
    const waiting = this.#waiting ?? [];
    this.#waiting = undefined;
    for (const candidate of waiting) this.#take(candidate);
  }
}
