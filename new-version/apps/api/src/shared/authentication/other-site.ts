const READS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Whether another website may have made the browser send this change, with the user's cookie (SEC-HTTP-06). */
export function mayComeFromAnotherSite(
  method: string,
  headers: Headers,
  ourOrigins: readonly string[],
): boolean {
  if (READS.has(method) || headers.has("authorization")) return false;
  return !ourOrigins.includes(headers.get("origin") ?? "");
}
