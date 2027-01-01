import { QueryClient } from "@tanstack/react-query";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  ApiError,
  createOrganization,
  deleteOrganization,
  getListAuditLogEntriesQueryKey,
  getListAuditLogEntriesQueryOptions,
  listAuditLogEntries,
  updateMe,
} from "../../../src";
import { json, startLocalApi } from "../../support/local-api";

let api: Awaited<ReturnType<typeof startLocalApi>>;

beforeAll(async () => {
  api = await startLocalApi();
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(() => api.stop());

const thrown = (call: Promise<unknown>) =>
  call.then(
    () => expect.fail("The call succeeded"),
    (error: unknown) => error as ApiError,
  );

describe("generated calls", () => {
  it("sends JSON with the cookie and an Idempotency-Key", async () => {
    const fetched = vi.spyOn(globalThis, "fetch");
    api.answer(json(201, { id: "o1", name: "Demo" }));

    const organization = await createOrganization(
      { name: "Demo", slug: "demo" },
      { headers: { "Idempotency-Key": "key-1" } },
    );

    expect(organization.id).toBe("o1");
    expect(api.requests[0]).toMatchObject({
      method: "POST",
      url: "/v1/organizations",
    });
    expect(api.requests[0]?.headers).toMatchObject({
      "content-type": "application/json",
      "idempotency-key": "key-1",
    });
    expect(JSON.parse(api.requests[0]?.body ?? "")).toEqual({
      name: "Demo",
      slug: "demo",
    });
    expect(fetched.mock.calls[0]?.[1]?.credentials).toBe("include");
  });

  it("loads pages with a cursor, under a query key that has it", async () => {
    api.answer(
      json(200, { items: [], nextCursor: "c2" }),
      json(200, { items: [] }),
    );
    const queries = new QueryClient();

    const first = await queries.query(getListAuditLogEntriesQueryOptions());
    await queries.query(
      getListAuditLogEntriesQueryOptions({ cursor: first.nextCursor }),
    );

    expect(api.requests.map(({ url }) => url)).toEqual([
      "/v1/audit-log-entries",
      "/v1/audit-log-entries?cursor=c2",
    ]);
    expect(getListAuditLogEntriesQueryKey({ cursor: "c2" })).toContainEqual({
      cursor: "c2",
    });
  });

  it("sends a PATCH as a merge patch", async () => {
    api.answer(json(200, { user: { id: "u1" } }));

    await updateMe({ locale: "ku" });

    expect(api.requests[0]).toMatchObject({ method: "PATCH" });
    expect(api.requests[0]?.headers["content-type"]).toBe(
      "application/merge-patch+json",
    );
  });

  it("returns nothing for 204", async () => {
    api.answer((response) => response.writeHead(204).end());

    await expect(deleteOrganization("o1")).resolves.toBeUndefined();
    expect(api.requests[0]?.method).toBe("DELETE");
  });
});

describe("failed calls", () => {
  it("throws the Problem, also with a code that didn't exist when the client was generated", async () => {
    const problem = {
      type: "about:blank",
      title: "New",
      status: 409,
      code: "SOMETHING_NEW",
      reason: "TIMEOUT",
    };
    api.answer(json(409, problem));

    const error = await thrown(deleteOrganization("o1"));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: "SOMETHING_NEW",
      problem,
      isRefusal: true,
    });
  });

  it("has the field errors, the trace ID and how long to wait", async () => {
    const errors = [{ field: "name", code: "TOO_LONG" }];
    api.answer(
      json(
        503,
        { code: "OVERLOADED", errors, traceId: "t1" },
        { "Retry-After": "7" },
      ),
    );

    const error = await thrown(listAuditLogEntries());

    expect(error).toMatchObject({
      errors,
      traceId: "t1",
      retryAfter: 7,
      isOverloaded: true,
    });
  });

  it("doesn't take a web page for an answer", async () => {
    api.answer((response) => {
      response
        .writeHead(200, { "Content-Type": "text/html" })
        .end("<!doctype html>");
    });

    await expect(listAuditLogEntries()).rejects.toMatchObject({
      code: "INTERNAL_ERROR",
      status: 200,
    });
  });

  it("says when no answer came", async () => {
    api.answer((response) => response.destroy());

    await expect(listAuditLogEntries()).rejects.toMatchObject({
      code: "NO_CONNECTION",
      status: 0,
    });
  });

  it("stops the request when the query is cancelled", async () => {
    const fetched = vi.spyOn(globalThis, "fetch");
    api.answer(() => undefined);
    const queries = new QueryClient();
    const loading = queries.query(getListAuditLogEntriesQueryOptions());
    await vi.waitFor(() => {
      expect(api.requests).toHaveLength(1);
    });

    await queries.cancelQueries({ queryKey: getListAuditLogEntriesQueryKey() });

    await expect(loading).rejects.not.toBeInstanceOf(ApiError);
    expect(fetched.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  });

  it("stops while the answer is being read, without calling it a lost connection", async () => {
    api.answer((response) => {
      response
        .writeHead(200, { "Content-Type": "application/json" })
        .write('{"items":');
    });
    const cancel = new AbortController();
    const loading = thrown(
      listAuditLogEntries(undefined, { signal: cancel.signal }),
    );
    await vi.waitFor(() => {
      expect(api.requests).toHaveLength(1);
    });

    cancel.abort();

    await expect(loading).resolves.toMatchObject({ name: "AbortError" });
  });
});
