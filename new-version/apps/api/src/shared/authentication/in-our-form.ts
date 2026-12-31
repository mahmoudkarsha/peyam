import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** Of a refusal that doesn't say how long to wait. */
const RETRY_AFTER_SECONDS = "60";

/** A refusal of Better Auth as Problem Details, with the header that says how long to wait (SEC-HTTP-07c). */
export async function inOurForm(answer: Response): Promise<Response> {
  if (answer.status < 400) return answer;
  const headers = new Headers(answer.headers);
  const wait = headers.get("x-retry-after");
  if (wait !== null) headers.set("retry-after", wait);
  if (answer.status === 429 && !headers.has("retry-after"))
    headers.set("retry-after", RETRY_AFTER_SECONDS);
  headers.set("content-type", "application/problem+json");
  headers.delete("content-length");
  const said = (await answer.json().catch(() => ({}))) as {
    code?: string;
    message?: string;
  };
  const code = codeOf(answer.status, said.code);
  const title = said.message ?? "The request was refused";
  const problem = {
    ...said,
    type: "about:blank",
    title,
    status: answer.status,
  };
  return new Response(JSON.stringify({ ...problem, code }), {
    status: answer.status,
    headers,
  });
}

/** Better Auth has many words for "too often", and none for a few other refusals. */
function codeOf(status: number, said: string | undefined): string {
  if (status === 429) return ErrorCode.RATE_LIMITED;
  if (said !== undefined) return said;
  if (status >= 500) return "INTERNAL_ERROR";
  return status === 404 ? "NOT_FOUND" : "UNAUTHENTICATED";
}
