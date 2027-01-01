# Core

What every feature of the app shares: the theme and the building blocks of screens and forms.

## Responsibilities

- `themes/`: colours, type, sizes, light and dark
- `ui/`: screens, forms, states, texts of errors and dates, Flutter's own texts in Kurmanji

Not responsible for:

- Anything that knows a feature

## Public API

| Name                                    | Kind     | Purpose                              |
| --------------------------------------- | -------- | ------------------------------------ |
| `appTheme`                              | function | The look, in light and dark          |
| `AppScreen`, `AsyncView`, `MessageView` | widgets  | The frame and the states of a screen |
| `AppForm`, `AppTextField`               | widgets  | Every form                           |

## Business rules

1. Only `themes/` names colours and text styles.

## Data

The chosen theme, on the phone.

Personal data: None.

## Dependencies

`shared/` and the translations.
