# React: texts and translations

For every web app, also one in a single language. Goes with [pages](pages.md) and [forms](forms.md).

## How it works

No component has a text in it. It has a **key**, and [react-i18next](https://react.i18next.com/) finds the text in the file of the language:

```
t("orders.title")  ──>  src/locales/en.json  ──>  "Orders"
```

This also pays off with one language. The API sends only codes, such as `ORDER_ALREADY_SHIPPED`, and the texts for them are in one place
([DES-ERR-08](../../../rules/design/error-handling.md)). And whoever wants to improve the wording finds everything in one file.

## REACT-I18N-01 One file per language

`src/locales/en.json` starts as a copy of [the guide's](templates/locales/en.json). It has the texts of all templates, and the app adds its own:

| Part | What it has |
|---|---|
| `menu`, `page`, `form`, `list`, `authentication` | The texts of the templates. Change them as you like, and remove `authentication` when nobody logs in |
| `fieldErrors` | One text for each code of [API-ERR-03](../../../rules/api/errors.md), and for the codes of the forms' own rules |
| `errors` | One text for each code of the API that a user can cause |
| `orders`, `products`, … | One part per feature, with the feature's name |

- **REACT-I18N-01a** A key says what the text is for, never what it says: `orders.none`, not `orders.noOrdersYet`.
- **REACT-I18N-01b** Numbers are put in with `{{count}}`, and the languages' own forms are separate keys: `rows_one`, `rows_other`. Sentences are never put
  together from pieces: the order of the words differs between languages.
- **REACT-I18N-01c** Dates, numbers and money aren't in these files. Functions in `shared/format/` write them, with the browser's `Intl`.

## REACT-I18N-02 A wrong key doesn't compile

[`i18n.ts`](templates/locales/i18n.ts) sets it up, in `src/app/`. `providers.tsx` imports it (`import "./i18n"`), so the tests that use the providers have the
texts too. It also tells TypeScript which keys there are: `t("orders.titel")` is an error.

- **REACT-I18N-02a** A key with a part that TypeScript knows is fine: ``t(`orders.statuses.${order.status}`)``. A status without a text doesn't compile.
- **REACT-I18N-02b** A code from outside may be one that nobody knows yet. Such a key needs a `defaultValue`, which is also what lets it compile:

```tsx
t(`errors.${code}`, { defaultValue: t("errors.INTERNAL_ERROR") });
```

- **REACT-I18N-02c** Data that holds a key has the type `ParseKeys` from `i18next`, not `string`.

## REACT-I18N-03 A second language

Add its file, and name it in `i18n.ts`:

```ts
const resources = {
  en: { translation: en },
  de: { translation: de },
} satisfies Record<string, { translation: typeof en }>; // a text that is missing in de.json doesn't compile

const wanted = [localStorage.getItem("language"), ...navigator.languages]
  .map((language) => language?.slice(0, 2) ?? "")
  .find((language) => language in resources);

void i18next.use(initReactI18next).init({ resources, lng: wanted ?? "en" /* the rest as before */ });
```

- **REACT-I18N-03a** A new visitor gets the language of the browser. A switch in the app calls `i18next.changeLanguage("de")` and saves the choice as
  `language` in `localStorage`.
- **REACT-I18N-03b** `<html lang>` follows the language ([REACT-A11Y-04e](accessibility.md)).
- **REACT-I18N-03c** All languages are in the first download, a few kilobytes each. With many, load only the one that is shown.

## Templates

| File | Copied to | What it is |
|---|---|---|
| [en.json](templates/locales/en.json) | `src/locales/` | The texts of all templates |
| [i18n.ts](templates/locales/i18n.ts) | `src/app/` | The setup, and the types of the keys |

*Checked (2026-12-25) with i18next 26.4 and react-i18next 17.0 in an app with 39 tests: the texts are there in the first render, and a wrong key and a missing
text don't compile. The second language was tried in a small test, without a switch in an app.*
