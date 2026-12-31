/** The part of an address that opens something for whoever has it, after what says that it comes. */
const SECRET = /(?<=\/reset-password\/)[^/?#]+(?=[/?#]|$)/g;
/** The ID of a link opens nothing, and helps to find a request again. */
const ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * An address without the secret of a link for a new password, for everything that keeps addresses: traces, logs and the `instance` of an error
 * (OBS-LOG-06). Whoever reads one of them could take over an account.
 */
export function withoutSecrets(address: string): string {
  return address.replaceAll(SECRET, (part) => (ID.test(part) ? part : "…"));
}

/**
 * What a trace of a request says of its address in place of the real one. Nothing when there is no secret in it. The query keeps only
 * the names: the links in our emails have their `token` there.
 */
export function safeAddress(url = ""): Record<string, string> {
  const [path = "", query = ""] = url.split(/\?(.*)/s, 2);
  const safe = withoutSecrets(path);
  return {
    ...(safe !== path && { "url.path": safe }),
    ...(query !== "" && { "url.query": withoutQueryValues(query) }),
  };
}

function withoutQueryValues(query: string): string {
  return query
    .split("&")
    .map((part) => (part.includes("=") ? `${part.split("=", 1)[0]}=…` : "…"))
    .join("&");
}
