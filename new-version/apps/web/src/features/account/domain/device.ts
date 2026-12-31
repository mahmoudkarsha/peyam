const BROWSERS: readonly [name: string, mark: RegExp][] = [
  // Edge, Opera and Samsung's browser also call themselves Chrome, and Chrome also Safari: the order matters.
  ["Edge", /Edg(e|A|iOS)?\//],
  ["Opera", /OPR\//],
  ["Samsung Internet", /SamsungBrowser\//],
  ["Firefox", /(Firefox|FxiOS)\//],
  ["Chrome", /(Chrome|CriOS)\//],
  ["Safari", /Safari\//],
];

const SYSTEMS: readonly [name: string, mark: RegExp][] = [
  ["iPhone", /iPhone/],
  ["iPad", /iPad/],
  ["Android", /Android/],
  ["Windows", /Windows/],
  ["macOS", /Mac OS X/],
  ["Linux", /Linux/],
];

/** A login's browser and device, in the words of their makers: "Firefox · Windows". Nothing when neither is known. */
export function deviceOf(userAgent: string | undefined): string | undefined {
  const find = (list: typeof BROWSERS) =>
    list.find(([, mark]) => mark.test(userAgent ?? ""))?.[0];
  const known = [find(BROWSERS), find(SYSTEMS)].filter(Boolean).join(" · ");
  return known === "" ? undefined : known;
}

/** Whether it is a phone or a tablet, for the icon. */
export function isHandheld(userAgent: string | undefined): boolean {
  return /iPhone|iPad|Android|Mobile/.test(userAgent ?? "");
}
