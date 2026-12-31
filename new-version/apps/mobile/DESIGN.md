---
version: alpha
name: Calm conversations
description: A quiet, familiar chat app that looks like the web app and fits one hand.
---

# Design

The values (colours, text styles, spaces, corner sizes) are in `lib/ui/core/themes/`. This file says when to use which,
and names them without repeating a value. The main colour is the platform's own, in `app_colors.dart`.

## Overview

People in organizations use it many times a day, mostly with one hand, in four languages, one of them written from right
to left. It should feel calm, clear and familiar: one main action on a screen, a lot of space, nothing that shouts.

## Colors

- **`primary`**: the one main action of a screen, and links
- **`secondaryContainer`**: what is selected, such as the open part in the bar
- **`surface`**, **`surfaceContainerLow`**: the screen, and a card or field on it
- **`onSurfaceVariant`**: quiet text: hints, dates
- **`error`**, **`errorContainer`**: errors. Never only colour: also an icon or a word
- **`success`**, **`warning`**: from `context.statusColors`, for states such as online or delivered

Text on a colour always uses its partner: `onPrimary` on `primary`.

## Typography

IBM Plex Sans for Latin letters (Kurmanji and Turkish included), Noto Sans Arabic for Arabic, on taller lines.

- **Screen title**: `titleLarge`, from `AppScreen`
- **Headline of a page outside the app**: `headlineSmall`
- **Section title**: `titleMedium`
- **Body**: `bodyMedium`
- **Buttons and labels**: `labelLarge`

## Layout

- **Screen**: `AppScreen`. In the bar at the bottom: chats, contacts, calls, settings
- **Space**: `Space.m` between fields and around a screen, `Space.l` between blocks
- **Wide windows**: the bar becomes a rail; forms and content keep their widest size
- **Right to left**: only start and end, never left and right

## Shapes

Buttons and fields are softly round (`Sizes.corner`), cards a little rounder (`Sizes.cardCorner`). Cards and fields have a
border and no shadow.

## Components

- **Button**: at most one `FilledButton` on a screen; `TextButton` for the ways elsewhere
- **Form**: always `AppForm` with `AppTextField`, on its own screen; errors stand at their field
- **Setting with a few values**: `ChoiceTile`
- **List**: the name, one line below it; an empty list says what belongs there, with `MessageView`
- **Dialog**: only for a short question
- **Message at the bottom (`SnackBar`)**: to say that something worked, or why a tap did nothing

## Do's and Don'ts

- **Do** use `MessageView` when there is nothing to show
- **Do** let every text wrap: Kurmanji and large text need room
- **Don't** use colour as the only sign of a state
- **Don't** name the platform in a text: it is the setting `PLATFORM_NAME`
