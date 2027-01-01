import { http, HttpResponse, type HttpHandler } from "msw";

/** A refusal of the API, as Problem Details. */
export function problem(
  status: number,
  code: string,
  headers: Record<string, string> = {},
) {
  return HttpResponse.json(
    {
      type: "about:blank",
      title: code,
      status,
      code,
      detail: "for developers",
    },
    { status, headers },
  );
}

/** An address of Better Auth that answers with this. */
export function login(
  method: "get" | "post",
  path: string,
  body: unknown = {},
): HttpHandler {
  return http[method](`*/api/auth/${path}`, () =>
    HttpResponse.json(body as Record<string, unknown>),
  );
}

/** An address of Better Auth that refuses. */
export function loginRefuses(
  method: "get" | "post",
  path: string,
  status: number,
  code: string,
): HttpHandler {
  return http[method](`*/api/auth/${path}`, () => problem(status, code));
}
