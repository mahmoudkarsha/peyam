---
version: alpha
name: Newstarters Talk
description: A tool in which organizations chat and call all day. Calm neutral greys, one violet, and room for what people say.
---

# Design

The values (colours, fonts, corner sizes) are in `src/theme.css`. This file says when to use which, and names them
without repeating a value.

## Overview

People have the web app open all day, on a computer and on a phone; the platform's own staff works in the operations
console. Both have the same calm look: neutral greys, one violet, one main action on a screen. Every screen works from left to
right and from right to left.

## Colors

- **`primary`**: the one main action of a screen, links, what is chosen, and the mark of the platform
- **`primary-hover`**: that action under the mouse. Never a paler `primary/80`: its text gets too weak
- **`secondary`**: other buttons
- **`muted`**: quiet areas, such as the head of a table; `muted-foreground` for hints and times
- **`accent`**: what the mouse is over, and what is selected in a menu
- **`destructive`**: what deletes, and text that reports an error
- **`success`, `warning`**: the words, dots and pale tints of a state
- **`background`, `card`, `popover`**: the page, a block on it, and what floats above it
- **`sidebar`**: the menu next to the page
- **`chat`**: the ground behind a conversation, with the class `chat-backdrop`
- **`bubble-in`, `bubble-out`**: what others wrote, and what the reader wrote
- **`online`**: the dot of somebody who is there
- **`overlay`**: what lies over the page behind a dialog
- **`qr-ground`**: behind a QR code, light in both themes, because a scanner needs it
- **`chart-1` to `chart-5`**: the series of a chart, always in this order

Text on a colour uses its partner: `primary-foreground` on `primary`, `bubble-out-foreground` on `bubble-out`. A state is
written in its own colour on a tint of it: `bg-success/10 text-success`. `theme.test.ts` checks the contrast of every pair:
a new pair gets a line there.

## Typography

- **Page title**: `text-2xl font-semibold`, once per page, from `PageHeader`
- **Section title**: `CardTitle` with an `h2` in it
- **Body**: `text-sm`; Arabic gets more line height by itself
- **Codes and keys**: `font-mono`, with `dir="ltr"`
- **Numbers in tables**: `tabular-nums`, aligned to the end

One family for Latin, Kurmanji and Turkish letters, and one for Arabic. No third one.

## Layout

- **Page**: the menu in the `Sidebar`, the page beside it in `SidebarInset`, starting with `PageHeader`
- **Conversations**: the list beside the open one. A phone shows one of them
- **Space**: `gap-4` between fields, `gap-6` between blocks
- **Small screens**: the menu is a sheet behind a button; actions stand below the title. On a touch screen every control is
  44 px high by itself
- **Sides**: only `start` and `end` (`ms-2`, `pe-4`, `text-start`), never `left` and `right`. An arrow that points somewhere
  has `rtl:rotate-180`

## Shapes

Soft corners from the radius of the theme. Blocks have a thin border; only what floats has a shadow. People are round,
organizations and groups are tiles.

## Components

- **Button**: at most one `default` in a view; `outline` for the second action; `ghost` for icons and rows; `destructive`
  only for what can't be taken back
- **Form**: `TextField`, `PasswordField` or `FormField`, then `FormFooter`: label above, error under the field
- **Table**: `DataTable` and `Pager` for rows from the API. Inside a card, `Table` is `variant="plain"`
- **State**: `StatusBadge` with a word and a tone; `StatTile` for one headline number
- **Notice**: what the reader has to know on this page. A short confirmation is a toast
- **Dialog**: a short question or a few fields. `ConfirmDialog` before deleting
- **Empty**: `EmptyState` with an icon, a title, a sentence and, if there is one, the button that adds the first
- **Login screens**: `components/auth/`: `AuthLayout` with a `BrandPanel` and an `AuthCard`

## Do's and Don'ts

- **Do** look at each page in Arabic, in the dark theme and on a phone
- **Do** give a button with only an icon an `aria-label`: `Button` and `ButtonLink` show it as the tooltip. A reason why a
  button is disabled stands beside it, not in a tooltip
- **Don't** use colour as the only sign of a state
- **Don't** restyle a component from outside: add a variant to it
- **Don't** write the platform's name in a page: it is a setting
