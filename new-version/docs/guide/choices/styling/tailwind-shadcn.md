# Tailwind with shadcn

Option of [styling](index.md): `styling: tailwind-shadcn`, the default.

## How it works

**Tailwind** gives a class for every bit of CSS: `flex`, `gap-4`, `bg-primary`. The styling is in the component itself, and the build keeps only the
classes that are used.

**shadcn** is not a library that you install and can't change. Its tool **copies** the source of a component, such as a dialog, into your project, and
from then on the file is yours. The look comes from the names in `theme.css`, and the difficult behaviour (keyboard, focus, screen readers) comes from
a normal package, **Base UI**:

```
Dialog on a screen ──> primitives/dialog.tsx ──> @base-ui/react     behaviour: Escape closes it, focus stays inside
                       (your file)          └──> theme.css           look: colours, corners, font
```

shadcn also supports Radix, its earlier base. Base UI has been the default since July 2026, and all components of one app use the same base.

## UI-SHADCN-01 Set up by copying three files, not with `init`

`shadcn init` writes its own style file and folders. Copy `theme.css` and `components.json` from the [templates](index.md#templates) instead, and install
what the components need:

```bash
pnpm add tailwindcss @tailwindcss/vite shadcn cn class-variance-authority tw-animate-css lucide-react @base-ui/react
```

Then add `tailwindcss()` from `@tailwindcss/vite` to the plugins in `vite.config.ts`, and import `@/shared/ui/theme.css` in `main.tsx`.

`cn` is shadcn's own package. It joins class names, and the last one wins when two contradict each other.

## UI-SHADCN-02 Add a component when a screen needs it

```bash
pnpm exec shadcn add dialog        # writes src/shared/ui/primitives/dialog.tsx
```

- **UI-SHADCN-02a** Never add all of them "for later". Each file is code that somebody has to maintain.
- **UI-SHADCN-02b** Before you write a control yourself, look whether shadcn has it. Never write a dialog, menu or combobox from plain `<div>`s: the
  keyboard and screen readers are the hard part.
- **UI-SHADCN-02c** Components from other shadcn registries are code from strangers. Read the file and check its license before committing it, as for any
  dependency ([rules](../../rules/tech-stack/dependencies.md)).

## UI-SHADCN-03 The copied files are yours, but stay close to the original

- **UI-SHADCN-03a** Change a primitive to add a variant or a size. Put anything bigger into a component of your own in `components/` that uses it.
- **UI-SHADCN-03b** To take over improvements, look first and then decide: `pnpm exec shadcn add button --diff`. `--overwrite` throws your variants away.
- **UI-SHADCN-03c** Primitives keep shadcn's way of writing: several components in one file (`Card`, `CardHeader`), and no doc comments. The rules on
  one component per file and on doc comments (`jsdoc/require-jsdoc`) are off for `shared/ui/primitives/`. All other linter rules stay on.
- **UI-SHADCN-03d** Only variants that you added need a test.

## UI-SHADCN-04 Two web apps share `packages/ui`

Only when two or more web apps share their look (UI-01a). One web app keeps its components in `src/shared/ui/`, also in a monorepo. The package gets its own
`components.json`, and exports its files:

```json
{
  "name": "@shop/ui",
  "private": true,
  "type": "module",
  "exports": {
    "./theme.css": "./src/theme.css",
    "./primitives/*": "./src/primitives/*.tsx",
    "./components/*": "./src/components/*.tsx"
  }
}
```

- **UI-SHADCN-04a** In that `components.json`, `css` is `src/theme.css`, and the aliases are `@shop/ui/primitives`, `@shop/ui/components`, `@shop/ui/lib`,
  `@shop/ui/cn` and `@shop/ui/hooks`. Its `tsconfig.json` has the path `"@shop/ui/*": ["./src/*"]`, or shadcn doesn't find the folders.
- **UI-SHADCN-04b** Run `shadcn add` in `packages/ui`. The apps import `@shop/ui/primitives/button`, and `@shop/ui/theme.css` in `main.tsx`.
- **UI-SHADCN-04c** The line `@source "."` in `theme.css` tells Tailwind to read the package too. Without it, classes that only the package uses are
  missing in the app.
- **UI-SHADCN-04d** The guide's [React components](../stack/react/forms.md#templates) go into `packages/ui/src/components/` unchanged. The templates for
  `app/` and `features/` name the other place: replace `@/shared/ui/` by `@shop/ui/` in them.
- **UI-SHADCN-04e** `react`, `react-router`, `react-hook-form`, `react-i18next` and `i18next` are peer dependencies of the package, so that it uses the app's
  own copy. With a second copy, texts and links in the components don't work.

*Checked (2026-12-25): the React components, moved into such a package, compile there unchanged.*
