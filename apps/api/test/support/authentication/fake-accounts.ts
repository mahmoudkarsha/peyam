import {
  AccountRepository,
  type GivenAccount,
  type KnownAccount,
} from "@/contexts/authentication/features/accounts/application/ports/account.repository.js";

type Row = KnownAccount & { readonly email: string };

/** Accounts in memory. */
export class FakeAccounts extends AccountRepository {
  private rows: Row[] = [];
  readonly given: GivenAccount[] = [];
  /** An account that somebody else makes just before the next one is added. */
  arrivesFirst: Row | undefined;

  put(row: Row): this {
    this.rows.push(row);
    return this;
  }

  get ids(): string[] {
    return this.rows.map(({ id }) => id);
  }

  findByEmail(email: string): Promise<KnownAccount | undefined> {
    return Promise.resolve(this.rows.find((row) => row.email === email));
  }

  add(account: GivenAccount): Promise<boolean> {
    if (this.arrivesFirst !== undefined) {
      this.put(this.arrivesFirst);
      return Promise.resolve(false);
    }
    this.given.push(account);
    this.put({
      id: account.id,
      email: account.email,
      isUsable: true,
    });
    return Promise.resolve(true);
  }

  erase(): Promise<boolean> {
    return Promise.resolve(false);
  }

  removeUnconfirmed(id: string): Promise<void> {
    this.rows = this.rows.filter((row) => row.id !== id);
    return Promise.resolve();
  }
}
