/** A message that didn't arrive, or that the server refused. `code` is a code of the error catalog, or `NO_CONNECTION`. */
export class LiveRefusal extends Error {
  override readonly name = "LiveRefusal";
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.code = code;
  }
}
