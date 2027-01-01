import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AddressLinks } from "@/shared/authentication/address-proofs.js";
import { SignUps } from "@/shared/authentication/sign-ups.js";
import { FakeAccounts } from "../../../../../../test/support/authentication/fake-accounts.js";
import { FakeUnitOfWork } from "../../../../../../test/support/fakes/fake-unit-of-work.js";
import { AccountExistsError } from "../../../shared/account-exists.error.js";
import { AccountDirectory } from "./account-directory.service.js";

const TOM = {
  name: "Tom",
  email: "tom@example.test",
  locale: "tr",
  passwordHash: "hash",
  organizationId: "acme",
} as const;
const confirmed = { id: "tom", email: TOM.email, isUsable: true };

let accounts: FakeAccounts;
let signUps: SignUps;
let directory: AccountDirectory;
beforeEach(() => {
  accounts = new FakeAccounts();
  signUps = new SignUps();
  const links = {} as AddressLinks;
  directory = new AccountDirectory(
    accounts,
    links,
    signUps,
    new FakeUnitOfWork(),
  );
});

describe("somebody whom an admin adds", () => {
  it("gets an account whose password they have to change", async () => {
    const id = await directory.makeAdded(TOM);

    expect(accounts.given).toMatchObject([
      { id, locale: "tr", vouchedById: "acme", mustChangePassword: true },
    ]);
  });

  it("isn't added with the account that they have: nobody asked them", async () => {
    accounts.put(confirmed);

    await expect(directory.makeAdded(TOM)).rejects.toBeInstanceOf(
      AccountExistsError,
    );
    expect(accounts.ids).toEqual(["tom"]);
  });

  it("gets another account than the one that nobody confirmed (A2-71)", async () => {
    accounts.put({ ...confirmed, isUsable: false });

    const id = await directory.makeAdded(TOM);

    expect(accounts.ids).toEqual([id]);
  });

  it("isn't added when somebody made the account a moment ago", async () => {
    accounts.arrivesFirst = confirmed;

    await expect(directory.makeAdded(TOM)).rejects.toBeInstanceOf(
      AccountExistsError,
    );
  });
});

describe("somebody who comes with the link of an invitation", () => {
  const { organizationId: _, ...tom } = TOM;

  it("gets an account that nobody vouched for: the mailbox proves the address", async () => {
    const id = await directory.makeInvited(tom);

    expect(accounts.given).toMatchObject([
      { id, vouchedById: undefined, mustChangePassword: false },
    ]);
  });

  it("gets no second account", async () => {
    accounts.put(confirmed);

    await expect(directory.makeInvited(tom)).rejects.toBeInstanceOf(
      AccountExistsError,
    );
  });
});

describe("the owner of a new customer", () => {
  it("gets an account without a password, and chooses the first one", async () => {
    const { passwordHash: _, ...tom } = TOM;
    const id = await directory.makeWithoutPassword(tom);

    expect(accounts.given).toMatchObject([
      { id, passwordHash: undefined, mustChangePassword: false },
    ]);
  });
});

it("tells whoever wants to hear of new accounts", async () => {
  const listener = vi.fn(() => Promise.resolve());
  signUps.whenCreated(listener);

  await directory.tellCreated({ id: "tom", email: TOM.email });

  expect(listener).toHaveBeenCalledWith({ id: "tom", email: TOM.email });
});
