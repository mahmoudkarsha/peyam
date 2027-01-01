import { describe, expect, it } from "vitest";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EncryptionKeys } from "./encryption-keys.js";
import { reencrypt } from "./reencrypt.js";
import { SecretBox } from "./secret-box.js";

const first: [number, Buffer] = [1, Buffer.alloc(32, 1)];
const second: [number, Buffer] = [2, Buffer.alloc(32, 2)];
const old = new SecretBox(new EncryptionKeys(new Map([first]), 1));
const box = new SecretBox(new EncryptionKeys(new Map([first, second]), 2));

/** Answers each statement by its first word, and remembers for whom each batch was read. */
class FakeUnitOfWork extends UnitOfWork {
  readonly reads: unknown[] = [];
  private readonly batches: { id: string; stored: string }[][];

  constructor(batches: { id: string; stored: string }[][]) {
    super();
    this.batches = batches;
  }

  protected begin<Result>(work: () => Promise<Result>): Promise<Result> {
    return work();
  }

  protected execute<Row>(_tx: undefined, text: string): Promise<Row[]> {
    return Promise.resolve(this.answer(text) as Row[]);
  }

  private answer(text: string): unknown[] {
    if (text.startsWith("update")) return [{}];
    if (text.startsWith("select count")) return [{ left: 0 }];
    if (!text.startsWith("select id")) return [];
    this.reads.push(this.organizationId);
    return this.batches.shift() ?? [];
  }
}

const COLUMN = { table: "a.b", column: "c", isPerOrganization: true };

const rows = (count: number, organizationId?: string) =>
  Array.from({ length: count }, (_value, index) => {
    const id = `row-${String(index)}`;
    const place = { table: "a.b", column: "c", id, organizationId };
    return { id, stored: old.seal("x", place) };
  });

describe("reencrypt", () => {
  it("reads 200 rows at a time, one organization after the other", async () => {
    const uow = new FakeUnitOfWork([rows(200, "one"), rows(1, "one"), []]);

    const [result] = await reencrypt({
      uow,
      box,
      columns: [COLUMN],
      organizationIds: ["one", "two"],
    });

    expect(uow.reads).toEqual(["one", "one", "two"]);
    expect(result).toMatchObject({ reencrypted: 201, unreadable: [] });
  });

  it("works on a table without organizations outside of one", async () => {
    const uow = new FakeUnitOfWork([rows(1)]);

    const [result] = await reencrypt({
      uow,
      box,
      columns: [{ ...COLUMN, isPerOrganization: false }],
      organizationIds: ["one"],
    });

    expect(uow.reads).toEqual([undefined]);
    expect(result?.reencrypted).toBe(1);
  });

  it("stops at an error that isn't about one value", async () => {
    const uow = new FakeUnitOfWork([rows(1, "one")]);
    const broken = new SecretBox(
      new EncryptionKeys(new Map([first, second]), 2),
    );
    broken.seal = () => {
      throw new Error("no memory");
    };

    const work = reencrypt({
      uow,
      box: broken,
      columns: [COLUMN],
      organizationIds: ["one"],
    });

    await expect(work).rejects.toThrow("no memory");
  });
});
