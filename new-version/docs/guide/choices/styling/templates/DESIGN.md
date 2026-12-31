---
version: alpha
name: <Name of the design>
description: <One sentence: what it is for and how it should feel>
---

# Design

The values (colours, fonts, corner sizes) are in `<path to theme.css>`. This file says when to use which, and names them
without repeating a value.

## Overview

<Who uses this, where and how often. Three words for how it should feel, and what that means for a screen: "calm: one main
action, a lot of space". What it must never look like.>

## Colors

- **`primary`**: <the one main action of a screen, and links>
- **`secondary`**: <other buttons>
- **`muted`**: <quiet areas; `muted-foreground` for hints and dates>
- **`accent`**: <what the mouse is over, and what is selected>
- **`destructive`**: <deleting, and errors. Never only colour: also an icon or a word>
- **`background`, `card`, `popover`**: <the page, a block on it, and what floats above it>

Text on a colour always uses its partner: `primary-foreground` on `primary`.

## Typography

- **Page title**: <`text-2xl font-semibold`, once per page, from `PageHeader`>
- **Section title**: <`text-lg font-medium`>
- **Body**: <`text-sm` or `text-base`, and why>
- **Numbers in tables**: <`tabular-nums`, aligned right>

## Layout

- **Page**: <the layout it sits in, the widest it gets, the space around it>
- **Space**: <between fields, between blocks: `gap-4`, `gap-8`>
- **Small screens**: <the menu is behind a button; which columns of tables are hidden; what stands below each other>

## Shapes

<How round corners are and what that says; when something has a border, a shadow or neither.>

## Components

- **Button**: <which variant when; at most one `default` in a view>
- **Form**: <labels above the field, the error under it, the buttons' order>
- **Table**: <when a table and when a list; what an empty one shows>
- **Dialog**: <only for a short question; a long form gets its own page>

## Do's and Don'ts

- **Do** <use `EmptyState` with an action when there is nothing to show>
- **Don't** <use colour as the only sign of a state>
