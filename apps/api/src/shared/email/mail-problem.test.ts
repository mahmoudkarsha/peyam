import { expect, it } from "vitest";
import { problemOf } from "./mail-problem.js";

it.each([
  [{ code: "EDNS" }, "HOST_NOT_FOUND"],
  [{ code: "ESOCKET", originalCode: "ECONNREFUSED" }, "NO_CONNECTION"],
  [{ code: "ETIMEDOUT" }, "TIMEOUT"],
  [{ code: "ETLS" }, "NO_ENCRYPTION"],
  // The certificate has expired, isn't trusted, or belongs to another name.
  [{ code: "ESOCKET", originalCode: "CERT_HAS_EXPIRED" }, "NO_ENCRYPTION"],
  [
    { code: "ESOCKET", originalCode: "DEPTH_ZERO_SELF_SIGNED_CERT" },
    "NO_ENCRYPTION",
  ],
  [
    { code: "ESOCKET", originalCode: "ERR_TLS_CERT_ALTNAME_INVALID" },
    "NO_ENCRYPTION",
  ],
  [{ code: "EAUTH" }, "LOGIN_REFUSED"],
  [{ code: "EENVELOPE", command: "MAIL FROM" }, "SENDER_REFUSED"],
  [{ code: "EENVELOPE", command: "RCPT TO" }, "REFUSED"],
  [{ code: "EMESSAGE" }, "REFUSED"],
  [{}, "REFUSED"],
] as const)("calls %j %s", (error, problem) => {
  expect(problemOf(error)).toBe(problem);
});
