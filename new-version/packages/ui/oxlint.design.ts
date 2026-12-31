// The linter's part of the styling rules: docs/guide/choices/styling/ (UI-03, UI-04).
// In oxlint.config.ts: import { designRules } from "./oxlint.design.ts"; and add designRules("src/shared/ui") to `extends`.
import { existsSync, readdirSync } from "node:fs";
import { defineConfig } from "oxlint";

const COLOUR_FUNCTION = "(rgb|hsl|hwb|lab|lch|oklab|oklch|color)a?\\(";
/** `bg-[#0a5cff]`, `text-[rgb(…)]`: a colour that isn't in theme.css. */
const ONE_OFF_COLOUR = `\\[(color:)?(#|${COLOUR_FUNCTION})`;
/** `bg-white`, `text-black`: they stay the same in the dark theme. */
const FIXED_COLOUR = "^(.*:)?[a-z-]+-(white|black)(/.*)?$";
/** Classes that change how a component looks. Margins, widths and places in a grid are fine. */
const LOOK = /(^|[\s:])(bg|text|font|border|rounded|shadow|ring)(-|\s|$)/;
/** A colour in a `style` attribute. */
const COLOUR_VALUE = new RegExp(`^(#[0-9a-f]{3,8}$|${COLOUR_FUNCTION})`, "i");

/** The parts of a JSX element that the two rules below look at. */
interface JsxNode {
  type: string;
  value?: unknown;
  name?: { name?: unknown };
}
/** What oxlint gives a rule. It has no types of its own for this yet. */
interface RuleContext {
  options: readonly { components?: readonly string[] }[];
  sourceCode: { getAncestors: (node: JsxNode) => readonly JsxNode[] };
  report: (problem: { node: JsxNode; message: string }) => void;
}

/**
 * The rules for an app's code.
 *
 * @param ui - The central folder with theme.css, from the app's folder: "src/shared/ui" or "../../packages/ui/src".
 */
export function designRules(ui: string) {
  const theme = { entryPoint: `${ui}/theme.css` };
  const components = componentsIn(`${ui}/primitives`, `${ui}/components`);
  return defineConfig({
    // This file is a plugin too: its two rules are below.
    jsPlugins: ["eslint-plugin-better-tailwindcss", import.meta.filename],
    rules: {
      "better-tailwindcss/no-unknown-classes": ["error", theme],
      "better-tailwindcss/no-conflicting-classes": ["error", theme],
      "better-tailwindcss/no-restricted-classes": [
        "error",
        {
          ...theme,
          restrict: [
            {
              pattern: ONE_OFF_COLOUR,
              message: "Use a colour from theme.css (UI-03).",
            },
            {
              pattern: FIXED_COLOUR,
              message:
                "Use a colour from theme.css, which also has a dark value (UI-03).",
            },
          ],
        },
      ],
      "design/no-colour-in-style": "error",
      "design/no-restyling": ["error", { components }],
    },
    overrides: [
      {
        // The central folder decides how things look, so it may do what other code may not.
        files: ["src/shared/ui/**/*.tsx"],
        rules: {
          "better-tailwindcss/no-restricted-classes": "off",
          "design/no-colour-in-style": "off",
          "design/no-restyling": "off",
        },
      },
    ],
  });
}

/** UI-03: no colour in a `style` attribute. */
const noColourInStyle = {
  create: (context: RuleContext) => ({
    'JSXAttribute[name.name="style"] Literal'(node: JsxNode) {
      if (COLOUR_VALUE.test(String(node.value))) {
        context.report({
          node,
          message: "Use a colour from theme.css (UI-03).",
        });
      }
    },
  }),
};

/** UI-04: a shared component is not given another look from outside. */
const noRestyling = {
  meta: { schema: [{ type: "object" }] },
  create(context: RuleContext) {
    const { components = [] } = context.options[0] ?? {};
    return {
      'JSXAttribute[name.name="className"] Literal'(node: JsxNode) {
        const element = context.sourceCode
          .getAncestors(node)
          .findLast(({ type }) => type === "JSXOpeningElement");
        const tag = element?.name?.name;
        const name = typeof tag === "string" ? tag : "";
        if (
          components.some((component) => name.startsWith(component)) &&
          LOOK.test(String(node.value))
        ) {
          context.report({
            node,
            message: `Don't restyle ${name} here: add a variant to it (UI-04).`,
          });
        }
      },
    };
  },
};

/** The names of the components in these folders: page-header.tsx has PageHeader. */
function componentsIn(...folders: readonly string[]): string[] {
  return folders
    .filter((folder) => existsSync(folder))
    .flatMap((folder) => readdirSync(folder))
    .filter((file) => file.endsWith(".tsx") && !file.endsWith(".test.tsx"))
    .map((file) =>
      file
        .slice(0, -4)
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(""),
    );
}

export default {
  meta: { name: "design" },
  rules: { "no-colour-in-style": noColourInStyle, "no-restyling": noRestyling },
};
