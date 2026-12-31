import { describe, expect, it } from "vitest";
import { withoutValues } from "./without-values.js";

describe("withoutValues", () => {
  it.each([
    [
      "select * from users where email = 'o''hara@example.test' limit 20",
      "select * from users where email = ? limit ?",
    ],
    ["select * from t1 where id = $1", "select * from t1 where id = $1"],
    ["select 'cut off in the mid", "select ?"],
  ])("changes %s", (sql, expected) => {
    expect(withoutValues(sql)).toBe(expected);
  });
});
