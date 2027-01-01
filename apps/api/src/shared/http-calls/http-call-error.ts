/** Why a call failed. Who made it turns this into an error of their own. */
export type HttpCallProblem =
  | "URL_NOT_ALLOWED"
  | "INVALID_HEADER"
  | "TIMEOUT"
  | "RESPONSE_TOO_LARGE"
  | "TOO_MANY_REDIRECTS"
  | "NETWORK_ERROR";

/** An outgoing call failed. The message never has the address in it: customers put secrets into it. */
export class HttpCallError extends Error {
  constructor(
    readonly problem: HttpCallProblem,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "HttpCallError";
  }
}
