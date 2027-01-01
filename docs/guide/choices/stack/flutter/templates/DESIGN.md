---
version: alpha
name: <Name of the design>
description: <One sentence: what it is for and how it should feel>
---

# Design

The values (colours, text styles, spaces, corner sizes) are in `<path to the theme folder>`. This file says when to use
which, and names them without repeating a value.

## Overview

<Who uses this, where and how often: standing in a shop, with one hand, in the sun? Three words for how it should feel, and
what that means for a screen: "calm: one main action, a lot of space". What it must never look like.>

## Colors

- **`primary`**: <the one main action of a screen, and links>
- **`secondaryContainer`**: <what is selected, such as the open part in the bar>
- **`surface`**, **`surfaceContainerLow`**: <the screen, and a card on it>
- **`onSurfaceVariant`**: <quiet text: hints, dates>
- **`error`**, **`errorContainer`**: <deleting, and errors. Never only colour: also an icon or a word>
- **`success`**, **`warning`**: <from `context.statusColors`: which states of a thing they mean>

Text on a colour always uses its partner: `onPrimary` on `primary`.

## Typography

- **Screen title**: <`titleLarge`, from `AppScreen`>
- **Section title**: <`titleMedium`>
- **Body**: <`bodyLarge` or `bodyMedium`, and why>
- **Status and labels**: <`labelLarge`>

## Layout

- **Screen**: <`AppScreen`; what is in the bar at the bottom, and in which order>
- **Space**: <between fields, between blocks: `Space.m`, `Space.l`>
- **Wide windows**: <the rail; what else changes on a tablet, or that nothing does>

## Shapes

<How round corners are and what that says; when something has a border, a shadow or neither.>

## Components

- **Button**: <at most one `FilledButton` on a screen; when `OutlinedButton`, when `TextButton`>
- **Form**: <always its own screen; the order of the fields>
- **List**: <what a row shows: the name, one line below it, its state on the right; what an empty list says>
- **Dialog**: <only for a short question>
- **Message at the bottom (`SnackBar`)**: <only to say that something worked>

## Do's and Don'ts

- **Do** <use `MessageView` with a button when there is nothing to show>
- **Don't** <use colour as the only sign of a state>
