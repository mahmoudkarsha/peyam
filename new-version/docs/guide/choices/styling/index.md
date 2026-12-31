# Styling

**Choice, per web app.** How the app gets its look. Setting: `styling:` of the app in
[`project.yml`](../../project-file.md). Default: `tailwind-shadcn`.

## How it works

The look of an app is a small number of decisions (which blue, how round, which font) that are used in hundreds of places.
When every screen makes them again, no two buttons match, and a new brand colour means searching the whole code. So the
decisions are made once, in one folder, and every screen only uses their **names**.

```mermaid
flowchart LR
  design["DESIGN.md<br/>when to use what"] -.-> theme
  theme["theme.css<br/>the values: primary = this blue"] --> parts["primitives/ and components/<br/>Button, Card, PageHeader"]
  theme --> features
  parts --> features["features/<br/>arrange the parts on a screen"]
```

| Question | Answered in | By |
|---|---|---|
| What is the exact blue, corner size, font? | `theme.css` | The names `primary`, `radius`, `font-body` |
| What does a button look like? | `primitives/button.tsx` | Variants: `default`, `outline`, `destructive` |
| Which button do I use here? | `DESIGN.md` | "At most one `default` in a view" |
| Where does it stand on this screen? | The feature | `grid`, `gap-4`, `mt-6` |

Changing `--primary` in `theme.css` changes every button, link and selected row at once, in both themes.

### The options

| `styling:` | What it is | Choose it when |
|---|---|---|
| [`tailwind-shadcn`](tailwind-shadcn.md) | Tailwind, and shadcn's components copied into your own code | An app: forms, tables, dialogs, menus |
| `tailwind` | Tailwind, and components you write yourself | A site with a strong look of its own and few controls, such as a landing page |

The rules below hold for both. Pages, layouts and routes are in [React pages](../stack/react/pages.md).

## UI-01 One folder decides the look

```
src/shared/ui/
├── theme.css         # the values, for light and dark
├── primitives/       # one control each: button, input, dialog
└── components/       # made of primitives, used by several features: page-header, data-table, empty-state
```

- **UI-01a** One web app has this folder in itself, also in a monorepo. Two or more web apps that should look the same, such as the web app and the
  operations console, share it as the package `packages/ui`, with the three parts directly in `packages/ui/src/`. The apps then have no `src/shared/ui/`.
- **UI-01b** A component that only one feature uses stays in that feature (STR-09a). It moves here when a second feature needs it.
- **UI-01c** Nothing in this folder knows a feature or the API's client: `StatusBadge` takes a label and a variant, never an `Order`. Its files import each
  other by relative paths, so the folder can move to `packages/ui` as it is.

## UI-02 `theme.css` is the only style file

- **UI-02a** Every colour, font and corner size is in [`theme.css`](templates/theme.css), under a name that says what it is **for**:
  `primary`, `muted`, `destructive`. Never what it looks like: `blue` is wrong on the day the brand turns green.
- **UI-02b** A new colour gets a value in `:root` and in `.dark`, a line in `@theme inline`, and a line in `DESIGN.md`. A colour that text stands on
  gets a partner, such as `warning` and `warning-foreground`.
- **UI-02c** There are no other `.css` files, CSS modules or CSS-in-JS. Everything else is done with classes in the component.
- **UI-02d** Font files are served by the app itself, from `src/assets/` or an `@fontsource` package. The browser blocks fonts from other sites
  ([SEC-HTTP-03](../../rules/security/http.md)), and loading them there would tell that site who visits.

## UI-03 Code uses names, never values

| ✅ | ❌ | Why |
|---|---|---|
| `bg-primary` | `bg-blue-500` | Tailwind's own colours are switched off in `theme.css` |
| `text-muted-foreground` | `text-[#6b7280]`, `style={{ color: "#6b7280" }}` | Nobody finds it when the look changes |
| `bg-background` | `bg-white` | It stays white in the dark theme |

- `style` is fine for a number that is only known while the app runs, such as the width of a progress bar.
- Class names are written out in full. Tailwind reads the code as text, so it never finds `` `bg-${color}` ``.

## UI-04 Features arrange, they don't restyle

- **UI-04a** On a component of the central folder, a feature sets only its place and width: `mt-4`, `col-span-2`, `w-full`. Never its colour,
  border, corners, shadow or font.
- **UI-04b** When a screen needs a button that looks different, that is a new **variant** in `button.tsx`, with a line in `DESIGN.md`. If it isn't
  worth a variant, the screen uses one that exists.

## UI-05 `DESIGN.md` says when to use what

Without it, the next person or AI agent sees six kinds of button and has to guess. The file follows the open
[DESIGN.md format](https://github.com/google-labs-code/design.md), made by Google for exactly this. The format is still marked *alpha*.

- **UI-05a** It is directly in the app's folder, or in `packages/ui/` when the apps share their look. The [template](templates/DESIGN.md) has the
  parts: Overview, Colors, Typography, Layout, Shapes, Components, Do's and Don'ts. A prototype doesn't need it.
- **UI-05b** It **names** colours and sizes and never repeats their values. The format would allow values too, but then every colour is in two
  files, and one day they differ.
- **UI-05c** It is read before a screen is built or changed, and updated in the same commit as a new colour or variant.
- **UI-05d** `pnpm --package=@google/design.md dlx designmd lint DESIGN.md` checks the format. The shorter `pnpm dlx @google/design.md` does nothing on Windows, and says nothing.

## UI-06 Light and dark

- **UI-06a** Every colour has a value for both themes. A new app follows the device; a switch in the app offers light, dark and "as the device".
- **UI-06b** [`theme.js`](templates/theme.js) sets the theme before the page is drawn. It goes in `public/`, and `index.html` loads it in the `<head>`,
  above everything else: `<script src="/theme.js"></script>`. Set later, by React, a dark page first flashes white.
- **UI-06c** The switch saves `light` or `dark` as `theme` in `localStorage`, or removes it for "as the device", and sets or removes the class `dark`
  on `<html>`.
- **UI-06d** Text has a contrast of at least 4.5 : 1 to what is behind it, in both themes (WCAG AA). Check it whenever a value in `theme.css`
  changes: the browser's colour picker shows the number. The focus ring (`--ring`) has at least 3 : 1.

## Enforcement

| Check | Where |
|---|---|
| `theme.css` is there and is the only style file; `DESIGN.md` has its parts and no values | `guide check` (UI-01, 02, 05) |
| Colours that aren't in the theme, classes that don't exist or contradict each other, restyled components | [oxlint](../../rules/code-quality/linting.md), with [`oxlint.design.ts`](templates/oxlint.design.ts) (UI-03, 04) |
| Folders and imports | `eslint-plugin-boundaries` ([REACT-FLAY-03](../architecture/feature-layered/react.md)) |
| Contrast of text, in both themes | axe in the E2E tests ([REACT-A11Y-08](../stack/react/accessibility.md)) |
| Contrast of the focus ring, and whether a screen follows `DESIGN.md` | Review |

Copy `oxlint.design.ts` next to `oxlint.config.ts`, and add its rules there:

```ts
import { designRules } from "./oxlint.design.ts";

export default defineConfig({
  extends: [base, react, designRules("src/shared/ui")], // or "../../packages/ui/src"
  // …
});
```

It needs the dev dependency `eslint-plugin-better-tailwindcss`. Lint runs from the app's folder, because the path is read from there.

The linter checks these two files as well, and needs to know their types. So the app's `tsconfig.node.json`, which Vite's starter makes for `vite.config.ts`
alone, has `"include": ["*.config.ts", "oxlint.design.ts"]`. Without it, the linter reports many errors (`no-unsafe-…`) in `oxlint.design.ts`.

Tested with Tailwind 4.3, shadcn 4.24, oxlint 1.99 and React 19 in an app of its own and in a monorepo with `packages/ui`: each ❌ above is reported
and each ✅ passes, and two changed values in `theme.css` changed the whole app. (2026-12-25) `oxlint.design.ts` passes the linter itself, unchanged.

## Templates

| File | Copied to | What it is |
|---|---|---|
| [theme.css](templates/theme.css) | `src/shared/ui/theme.css` | The values, for light and dark. `main.tsx` imports it |
| [DESIGN.md](templates/DESIGN.md) | `DESIGN.md` in the app's folder | When to use what |
| [theme.js](templates/theme.js) | `public/theme.js` | Light or dark, before the page is drawn |
| [oxlint.design.ts](templates/oxlint.design.ts) | Next to `oxlint.config.ts` | The linter's part of the rules |
| [components.json](templates/components.json) | Next to `package.json` | Tells shadcn where to put components |

The shared React components, such as the page header, forms and tables, are in [React](../stack/react/index.md).
