import { inspect } from "node:util";

const HIDDEN = "[hidden]";

/** A secret that travels through the app. Printed, logged or turned into JSON by accident, it says nothing (SEC-SECRET-05c). */
export class SecretText {
  readonly #value: string;

  constructor(value: string) {
    this.#value = value;
  }

  /** The secret itself, for the call that needs it. */
  reveal(): string {
    return this.#value;
  }

  toString(): string {
    return HIDDEN;
  }

  toJSON(): string {
    return HIDDEN;
  }

  [inspect.custom](): string {
    return HIDDEN;
  }
}
