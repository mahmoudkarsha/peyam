import { expect, it } from "vitest";
import { nameForMail } from "./name-for-mail.js";

it.each([
  ["Acme", "Acme"],
  ["Dr. Müller & Söhne GmbH", "Dr. Müller & Söhne GmbH"],
  ["Version 2.0", "Version 2.0"],
  ["evil.example", "evil. example"],
  ["evil。example", "evil. example"],
  ["https://evil.example/a", "https: //evil. example/a"],
  ["two\r\nlines\tand  spaces ", "two lines and spaces"],
  ['He said "yes"', "He said 'yes'"],
  ["turned\u202earound\u200b", "turnedaround"],
  [" \n ", "unnamed"],
  ["", "unnamed"],
])("writes %j as %j", (name, expected) => {
  expect(nameForMail(name)).toBe(expected);
});

it("cuts a name that is a text of its own", () => {
  const written = nameForMail("word ".repeat(40));

  expect(written.length).toBeLessThanOrEqual(61);
  expect(written.endsWith("…")).toBe(true);
});
