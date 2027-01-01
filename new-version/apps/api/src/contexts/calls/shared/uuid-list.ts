/** IDs as one parameter of a statement, for `$1::uuid[]`: MikroORM would write an array as a list of values. */
export const uuidList = (ids: readonly (string | undefined)[]): string =>
  `{${ids.map((id) => id ?? "NULL").join(",")}}`;
