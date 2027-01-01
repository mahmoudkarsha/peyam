/**
 * Which transactions were finished at a moment: all below `xmin`, and of those below `xmax` all that aren't in `inProgress`
 * (`pg_snapshot` of Postgres).
 */
export interface Snapshot {
  readonly xmin: bigint;
  readonly xmax: bigint;
  /** In their order. */
  readonly inProgress: readonly bigint[];
}

/** Reads what Postgres writes: `10:20:10,14,15`. */
export function snapshotFrom(text: string): Snapshot {
  const [xmin = "", xmax = "", list = ""] = text.split(":");
  return {
    xmin: BigInt(xmin),
    xmax: BigInt(xmax),
    inProgress: list === "" ? [] : list.split(",").map(BigInt),
  };
}

/** The form that Postgres reads. */
export function snapshotText({ xmin, xmax, inProgress }: Snapshot): string {
  return `${xmin.toString()}:${xmax.toString()}:${inProgress.join(",")}`;
}
