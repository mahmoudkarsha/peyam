# ui

The look of the web apps: the theme, the fonts, the React components and the texts, dates and languages they share.

## Table of Contents

- [Install](#install)
- [Usage](#usage)
- [API](#api)
- [Languages](#languages)
- [Contributing](#contributing)
- [License](#license)

## Install

```bash
pnpm install
```

## Usage

The package is used as source: the app's Vite build compiles it, so there is nothing to build here.

```tsx
// main.tsx of an app
import "@newstarters/talk-ui/theme.css";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { Button } from "@newstarters/talk-ui/primitives/button";

<PageHeader
  title={t("members.title")}
  actions={<Button>{t("members.add")}</Button>}
/>;
```

To check the package, from this folder:

```bash
pnpm lint
pnpm test
pnpm exec shadcn add <component>   # adds a primitive; then format it, translate its texts and write its test
```

An app that uses the package needs these, once:

1. `theme.css` imported in `main.tsx`. An app has no `.css` file of its own.
2. [`theme.js`](../../docs/guide/choices/styling/templates/theme.js) in its `public/`, loaded in the `<head>` of `index.html`.
3. `startI18n` with its own texts and the platform's name, before anything is drawn (`src/app/i18n.ts`). It brings the texts
   of this package.
4. `ThemeProvider` around the app, and `TooltipProvider` and `Toaster` where it shows tooltips and toasts.
5. `designRules("../../packages/ui/src")` in its `oxlint.config.ts` (UI-03, UI-04).

## API

| Import                                        | What it has                                                                                                    |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `@newstarters/talk-ui/theme.css`              | Colours, fonts and corner sizes for light and dark. The only place to change them                              |
| `@newstarters/talk-ui/primitives/<name>`      | One control each, from shadcn on Base UI                                                                       |
| `@newstarters/talk-ui/components/<name>`      | Made of primitives: page header, table, pager, forms, states of a page, avatar, logo, theme and language menus |
| `@newstarters/talk-ui/components/auth/<name>` | The login: its frame, card, password field, code boxes, setup key and recovery codes                           |
| `@newstarters/talk-ui/i18n/<name>`            | The languages, `startI18n`, `useLanguage`                                                                      |
| `@newstarters/talk-ui/format/use-format`      | `useFormat()`: dates, times, "5 minutes ago", numbers, money and file sizes in the language that is shown      |

When to use which: [DESIGN.md](DESIGN.md).

The primitives are Base UI's, which differ from what Radix (used by shadcn before) did:

- A part is drawn as another element with `render={<Link to="…" />}`. A link that looks like a button is `ButtonLink`.
- A menu item has `onClick`. A `DropdownMenuLabel` stands in a `DropdownMenuGroup`.
- `Select` shows the value's label only when it gets `items`, such as `{ owner: "Owner" }`.

## Languages

Kurmanji (`ku`, Latin letters), Arabic, Turkish and English. The texts of the components are in `src/locales/`, with the same
keys in each file.

Browsers don't know Kurmanji: Chromium writes English dates for `ku`. So its months, weekdays and "berî 5 deqeyan" are in
`src/format/kurmanji.ts`, and its numbers look like the Turkish ones. Use `useFormat()`, never `Intl` or a date library in an app.

**Sizes** count in steps of 1,024 everywhere and say so: KiB, MiB, GiB (`useFormat().bytes`, which is `formatStorage`). The limits of
plans are typed in GiB and the largest upload in MiB, so a file, the storage that is used and a limit are counted the same way: a limit
of 100 MiB reads "100 MiB", never "105 MB". Labels of fields name the same units.

In a stylesheet, use the classes `rtl:` and `ltr:` and never `:dir()`: the build turns that into a list of languages in which `ku` is
right to left.

A name or an address inside a text is put between invisible marks, so that it keeps its direction in an Arabic sentence.
`{{- platformName}}` is there in every text.

## Contributing

See [Contributing](../../README.md#contributing) in the root README.

## License

UNLICENSED
