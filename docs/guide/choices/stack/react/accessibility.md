# React: accessibility

For every web app. Goes with [React pages](pages.md), [forms](forms.md) and [styling](../../styling/index.md).

## How it works

Not everybody uses an app with good eyes, a mouse and a quiet room. Accessibility means that it also works for the others:

| Who | How they use the app | What they need from us |
|---|---|---|
| Blind | A **screen reader** reads the page aloud | Real buttons, headings and names. Changes that are said, not only shown |
| Can't use a mouse | The keyboard: Tab, Enter, Escape, arrows | Every control can be reached, and shows that it has the focus |
| Sees badly | Zooms to 200 or 400 % | A page that folds into one column, like on a phone |
| Doesn't see some colours | Sees red and green as the same | A word or an icon next to the colour |
| Gets dizzy from movement | Has switched animations off on the device | An app that respects it |

It helps everyone else too: a phone in the sun, a broken mouse, a form filled in with the keyboard. In the EU, the law asks many shops, banks and
other services for consumers to be accessible.

A screen reader doesn't see the page. It reads the **HTML**: for each thing its *role* (button, link, heading), its *name* ("Create order") and its *state*
(pressed, open, wrong). So most of the work is done by choosing the right element:

```
<button>Save</button>             "Save, button"     works with Tab, Enter and Space
<div onClick={save}>Save</div>    "Save"             nobody learns that it does something, and the keyboard can't reach it
```

**ARIA** is a set of attributes (`role`, `aria-label`, `aria-expanded`) that change what is read, and nothing else: `role="button"` doesn't make a `<div>`
work with the keyboard. That is why it comes last, when no element fits. The difficult controls, such as dialogs and menus, already have it from
[Base UI](https://base-ui.com/).

The goal is **[WCAG 2.2](https://www.w3.org/TR/WCAG22/), level AA**, the standard that laws and customers refer to. The rules below are the part of it that a
normal app meets every day.

## REACT-A11Y-01 The right element first

| For | Use | Not |
|---|---|---|
| Going to another page | `<Link>`, `ButtonLink` ([REACT-PAGE-02c](pages.md)) | `<button>` with `navigate()` |
| Doing something | `Button` | `<div onClick>`, `<a href="#">` |
| Titles | One `<h1>`, from `PageHeader`; `<h2>` for its sections, `<h3>` inside them | A bold `<p>`. A level that was chosen for its size |
| Things of the same kind | `<ul>`, or a table when they have columns | A row of `<div>`s |
| The parts of the page | `<main>`, `<nav aria-label="…">`, `<header>`, `<aside>` | `<div>` |

ARIA is only for what no element can say, such as `aria-pressed` on a filter button that stays pressed.

## REACT-A11Y-02 Everything works with the keyboard

- **REACT-A11Y-02a** What can be clicked can be reached with Tab and used with Enter or Space. With real buttons and links this needs no code.
- **REACT-A11Y-02b** Tab follows the order on the screen. `tabIndex` is only ever `0` or `-1`, and Tailwind's `order-*` never changes the order of controls.
- **REACT-A11Y-02c** The control with the focus is always visible. `outline-none` is allowed only next to a `focus-visible:` style that replaces it. The
  colour is `--ring` in `theme.css`.
- **REACT-A11Y-02d** A dialog or menu takes the focus, keeps it, closes with Escape and gives it back to the button that opened it. shadcn's do all of
  this. It works only when the button is their `…Trigger`, or is still on the page.
- **REACT-A11Y-02e** The first Tab on every page shows "Skip to content", so nobody has to go through the whole menu each time.
  [`AppLayout`](templates/layouts/app-layout.tsx) has it.
- **REACT-A11Y-02f** When something with the focus disappears, such as a deleted row, the code moves the focus to what is next to it or to the title.
  Otherwise the keyboard starts at the top again.

## REACT-A11Y-03 A new page is noticed

When a normal website opens a page, the browser starts at the top and the screen reader says the new title. In our app, React Router only changes a part of the
page. Without help, a screen reader says **nothing**, and the focus is lost together with the link that was clicked.

[`usePageFocus`](templates/layouts/use-page-focus.ts) repairs this: when the address changes, the focus goes to the page's `<h1>`. The screen reader says
"New order, heading", and Tab goes on from there.

- **REACT-A11Y-03a** Every layout calls `usePageFocus()`.
- **REACT-A11Y-03b** The title is there at once, also while the data loads: "Order" and then "Order 42" is fine, a title that comes later isn't found.
- **REACT-A11Y-03c** Only a new path moves the focus. A filter, a search or the next page of a list doesn't: the user is still working there.

## REACT-A11Y-04 Everything has a name

- **REACT-A11Y-04a** A button that is only an icon has `aria-label` with what it does: "Delete order", not "Trash". The icon has `aria-hidden`.
- **REACT-A11Y-04b** An image has an `alt` that says what matters about it here. A decoration has `alt=""`, so it is skipped.
- **REACT-A11Y-04c** Link texts make sense alone, because screen readers list them: "Order 42", not "Open" twenty times. When there is no room, the
  `aria-label` has the whole text and **starts with the visible one**: "Open order 42". People who speak to their device say what they see.
- **REACT-A11Y-04d** Texts that are only heard are translated like all others. shadcn writes the English word "Close" into its dialogs and sheets: with
  another language, change it in `primitives/`.
- **REACT-A11Y-04e** `<html lang="…">` is the language of the app, or everything is read with a wrong accent. An app with several languages sets it whenever
  the language changes, where i18next is set up ([REACT-I18N-02](translations.md)):

```ts
i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
  document.documentElement.dir = i18n.dir(language); // "rtl" for Arabic and Hebrew
});
```

Labels of inputs: [REACT-FORM-07](forms.md).

## REACT-A11Y-05 Colour is never the only sign

A state also has a word or an icon: "Overdue" in red, not a red dot; an error has its text, a chart has labels on its lines. Print the screen in grey: if
something can't be understood any more, it breaks this rule. How strong colours must be: [UI-06d](../../styling/index.md).

## REACT-A11Y-06 Changes are said, not only shown

A screen reader reads where the focus is. What changes somewhere else has to be announced, by a **live region**: an element with a `role` whose new text is read
aloud.

| What happened | How | Where it comes from |
|---|---|---|
| The rows changed after a search or filter | `role="status"`: "12 rows", when the user stops typing | [`DataTable`](templates/components/data-table.tsx) |
| Saved, copied, deleted | A toast | shadcn's `sonner` is a live region already |
| Loading failed | `role="alert"`: read at once | `LoadError`, `ErrorView` |
| A field is wrong | The focus goes to the field, which is connected to its message | [REACT-FORM-04](forms.md) |

- **REACT-A11Y-06a** An element with `role="status"` is on the page **before** its text changes. If both come together, many screen readers say nothing.
- **REACT-A11Y-06b** A toast only confirms. It goes away by itself, so it never has the only link or button for something, and never an error that the user
  has to fix.
- **REACT-A11Y-06c** Few and short. Only what the user waits for is said, never every step of a progress bar.

## REACT-A11Y-07 Big enough, zoomed and still

- **REACT-A11Y-07a** What can be pressed is at least 24 × 24 px, or has that much room around it (WCAG 2.5.8). All sizes of shadcn's buttons are. What
  is used with the thumb all the time, such as the menu, has 44 px (`size-11`, `min-h-11`).
- **REACT-A11Y-07b** At 320 px width, nothing is cut off, and the page scrolls only up and down (WCAG 1.4.10). This is also a laptop at 400 % zoom, so the
  phone layout ([REACT-PAGE-06](pages.md)) solves both. Only a wide table or picture may scroll sideways, in a box of its own.
- **REACT-A11Y-07c** Heights of boxes with text are `min-h-…`, not `h-…`, so bigger text isn't cut off.
- **REACT-A11Y-07d** Who has switched animations off gets none: `theme.css` does this for the whole app. An animation made with JavaScript checks
  `prefers-reduced-motion` itself. Nothing blinks, and nothing plays by itself.

## REACT-A11Y-08 What checks it

No tool finds everything. The makers of axe say that it finds a bit more than half of the problems. So there are four nets, and each catches what the one before it
can't see:

| Net | Finds | Doesn't find |
|---|---|---|
| **Lint**: oxlint's `jsx-a11y`, in [`oxlint.base.ts`](../../../../../oxlint.base.ts) | A clickable `<div>`, an image without `alt`, wrong ARIA, `autoFocus` | What a component of our own draws, such as `<Button>` with only an icon |
| **Integration tests**: axe in jsdom | Buttons, inputs and dialogs without a name, wrong heading levels | Colours, sizes, widths: jsdom doesn't draw |
| **E2E test**: axe in a real browser | Contrast in both themes, targets under 24 px, sideways scrolling at 320 px, `lang`, blocked zoom | Whether names and order make sense |
| **By hand**, five minutes | The rest | |

- **REACT-A11Y-08a** The integration test of every page calls [`expectAccessible()`](templates/testing/expect-accessible.ts) when the data is there, and
  again for each dialog that it opens:

```tsx
await screen.findByRole("link", { name: "ada@example.com" });
await expectAccessible();
```

- **REACT-A11Y-08b** The [E2E test](templates/testing/accessibility.test.ts) opens one page of each kind, on a phone and a laptop, light and dark.
  Pages behind a login need the same signed-in user as your other E2E tests.
- **REACT-A11Y-08c** Before a new kind of screen is released, somebody does this by hand:
  1. Put the mouse away. Do the main task with Tab, Enter and Escape. Is it always clear where you are?
  2. Zoom to 400 %. Is everything still there?
  3. Do the task with a screen reader and closed eyes: NVDA on Windows (free), VoiceOver on a Mac or iPhone.
- **REACT-A11Y-08d** What only a person can see: a placeholder used as a label (axe accepts it), an `alt` that says nothing useful, colour as the only sign.
  Reviews look for these.

Install `axe-core` in the web app and `@axe-core/playwright` in `e2e/`, both as dev dependencies.

## Templates

| File | Copied to | What it does |
|---|---|---|
| [app-layout.tsx](templates/layouts/app-layout.tsx) | `src/app/layouts/` | The app's layout, with skip link and phone menu ([REACT-PAGE-07](pages.md)) |
| [use-page-focus.ts](templates/layouts/use-page-focus.ts) | `src/app/layouts/` | Focus on the title of the new page |
| [expect-accessible.ts](templates/testing/expect-accessible.ts) | `test/support/` | axe for integration tests |
| [accessibility.test.ts](templates/testing/accessibility.test.ts) | `e2e/` | axe and page width in a real browser |

*Tested with React 19.3, React Router 8.5, oxlint 1.99, Vitest 5.1, jsdom 31, axe-core 4.14 and Playwright 1.66 with Chrome: the focus after links, "back", a
slow page and from login to app; the menu and a dialog with the keyboard; the row count; and deliberate mistakes for each automatic net, all reported by the net in
the table. No real screen reader was used, and no other browser. Toasts, deleted rows (02f) and charts weren't tried.*
