import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(`${import.meta.dirname}/theme.css`, "utf8");

type Rgb = [number, number, number];
interface Colour {
  rgb: Rgb;
  alpha: number;
}

const toSrgb = (x: number) =>
  x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
const toLinear = (x: number) =>
  x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

/** OKLCH to sRGB, as in CSS Color 4. */
function fromOklch(L: number, C: number, h: number): Rgb {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear: Rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return linear.map((x) => toSrgb(clamp(x))) as Rgb;
}

/** The `--name: oklch(…)` lines of the block that starts with the selector. */
function themeOf(selector: string): Map<string, Colour> {
  const block = css.split(`\n${selector} {`)[1]?.split("\n}")[0] ?? "";
  const lines = block.matchAll(
    /--([\w-]+): oklch\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+)%)?\)/g,
  );
  return new Map(
    Array.from(lines, ([, name = "", L, C, h, alpha]) => [
      name,
      {
        rgb: fromOklch(Number(L), Number(C), Number(h)),
        alpha: alpha === undefined ? 1 : Number(alpha) / 100,
      },
    ]),
  );
}

const mix = (top: Rgb, alpha: number, bottom: Rgb): Rgb =>
  top.map((x, i) => x * alpha + (bottom[i] ?? 0) * (1 - alpha)) as Rgb;

function luminance(colour: Rgb): number {
  const [r, g, b] = colour.map(toLinear) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(first: Rgb, second: Rgb): number {
  const [low = 0, high = 0] = [luminance(first), luminance(second)].sort(
    (a, b) => a - b,
  );
  return (high + 0.05) / (low + 0.05);
}

const light = themeOf(":root");
const themes = {
  light,
  dark: new Map([...light, ...themeOf(".dark")]),
};

/** Text on what it stands on; `tint` is the share of a colour that is laid over the card. */
const TEXT: [string, string, number?][] = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["primary-foreground", "primary"],
  ["primary-foreground", "primary-hover"],
  ["secondary-foreground", "secondary"],
  ["accent-foreground", "accent"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["muted-foreground", "muted"],
  ["muted-foreground", "sidebar"],
  ["sidebar-foreground", "sidebar"],
  ["sidebar-accent-foreground", "sidebar-accent"],
  ["primary", "background"],
  ["primary", "primary", 0.1],
  // A state is written in its own colour, on the card and on a pale tint of itself.
  ["success", "card"],
  ["success", "success", 0.1],
  ["warning", "card"],
  ["warning", "warning", 0.1],
  ["destructive", "card"],
  ["destructive", "destructive", 0.1],
  ["destructive", "destructive", 0.15], // a button under the mouse
  // The strips and pale grounds of the sidebar.
  ["sidebar-primary-foreground", "sidebar-primary"],
  // The conversation.
  ["bubble-in-foreground", "bubble-in"],
  ["bubble-out-foreground", "bubble-out"],
  ["foreground", "chat"],
  ["muted-foreground", "chat"],
  ["muted-foreground", "bubble-in"],
];

describe.each(Object.entries(themes))("the %s theme", (_name, theme) => {
  const colour = (name: string): Colour => {
    const found = theme.get(name);
    if (!found) throw new Error(`theme.css has no --${name}`);
    return found;
  };

  it.each(TEXT)("has 4.5 : 1 for %s on %s %s", (text, behind, tint) => {
    const card = colour("card").rgb;
    const ground =
      tint === undefined
        ? colour(behind).rgb
        : mix(colour(behind).rgb, tint, card);

    expect(contrast(colour(text).rgb, ground)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ["ring", "background"],
    ["ring", "card"],
    ["ring", "chat"],
    ["sidebar-ring", "sidebar"],
    ["online", "background"],
    ["online", "sidebar"],
    ["chart-1", "card"],
    ["chart-2", "card"],
    ["chart-3", "card"],
    ["chart-4", "card"],
    ["chart-5", "card"],
  ])("has 3 : 1 for %s on %s, which are not text", (mark, ground) => {
    const ratio = contrast(colour(mark).rgb, colour(ground).rgb);

    expect(ratio).toBeGreaterThanOrEqual(3);
  });
});

describe("theme.css", () => {
  it("gives every name a colour in the classes", () => {
    const missing = [...light.keys()].filter(
      (name) => !css.includes(`--color-${name}: var(--${name});`),
    );

    expect(missing).toEqual([]);
  });

  it("mirrors by the page's direction and not by its language, as ku is left to right", () => {
    expect(css).toContain('@custom-variant rtl (&:where([dir="rtl"]');
    expect(css).toContain('@custom-variant ltr (&:where([dir="ltr"]');
  });
});
