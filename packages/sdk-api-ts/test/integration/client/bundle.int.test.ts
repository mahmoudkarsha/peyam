import { describe, expect, it } from "vitest";

import { bundle } from "../../support/bundle";

const use = (name: string) =>
  `import { ${name} } from "@newstarters/talk-sdk-api"; console.log(${name});`;

describe("an app's bundle", () => {
  it("has only what it imports", async () => {
    const code = await bundle(use("listAuditLogEntries"));

    expect(code).toContain("/v1/audit-log-entries");
    for (const other of [
      "/v1/operations",
      "/v1/me",
      "faker",
      "toStrictEqual",
    ]) {
      expect(code).not.toContain(other);
    }
    expect(code.length).toBeLessThan(10_000);
  });

  it("has the operations of the console only when it asks for them", async () => {
    await expect(bundle(use("listCustomers"))).resolves.toContain(
      "/v1/operations/customers",
    );
    await expect(bundle(use("useGetMe"))).resolves.not.toContain(
      "/v1/operations",
    );
  });
});
