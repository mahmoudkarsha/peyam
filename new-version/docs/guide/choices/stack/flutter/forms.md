# Flutter: forms

For every mobile app. Goes with [screens](screens.md) and [styling](styling.md). Lists are in [Flutter lists](lists.md).

## How it works

A form is checked twice. The app checks it to help the user quickly. The API checks it again, because only the API can be trusted, and because it knows more:
whether an email address is already taken, for example. The user shouldn't notice that these are two checks. So both show the same texts, in the same
place on the screen.

```mermaid
flowchart LR
  input["The user's input"] --> checks["checks of the field"]
  checks -->|"wrong"| field["The message under the field"]
  checks -->|fine| api["API"]
  api -->|"wrong: errors[] with TOO_LONG"| field
  api -->|"other error: a code"| box["The message above the button"]
  api -->|saved| next["The next screen"]
```

Three shared parts do the work, so a form in a feature is little more than a list of its fields:

- **`AppForm`** has the button and the general error. It saves once, brings the API's errors to their fields, and asks before input is lost.
- **`AppTextField`** is one input: label, hint, error, keyboard.
- **Checks** such as `maxLength(200)` look at one value and return the text of what is wrong.

Flutter has a `Form` too, and `AppForm` uses it. What it lacks is the right moment for errors: none of its settings checks a
field when the user leaves it and from then on with every letter.

```
lib/features/orders/presentation/
├── new_order_screen.dart        # saving, and where to go next
└── widgets/order_form.dart      # the inputs; used for creating and for changing
```

## FLUTTER-FORM-01 One way to build a form

```dart
// presentation/widgets/order_form.dart, in the State of OrderForm
late String? _email = widget.initial?.customerEmail;
late int? _quantity = widget.initial?.quantity ?? 1;

@override
Widget build(BuildContext context) {
  final l10n = AppLocalizations.of(context);
  return AppForm(
    submitLabel: widget.submitLabel,
    fieldOfCode: const {ErrorCode.emailBlocked: 'customerEmail'},
    onSubmit: (key) => widget.onSubmit((customerEmail: _email!, quantity: _quantity!), key),
    fields: [
      AppTextField(
        name: 'customerEmail',
        label: l10n.orderEmail,
        initialValue: _email,
        onChanged: (text) => _email = text,
        checks: const [emailFormat],
        keyboardType: TextInputType.emailAddress,
        autofillHints: const [AutofillHints.email],
      ),
      AppTextField(
        name: 'quantity',
        label: l10n.orderQuantity,
        hint: l10n.orderQuantityHint, // "From 1 to 50"
        initialValue: '$_quantity',
        onChanged: (text) => _quantity = int.tryParse(text ?? ''),
        checks: [wholeNumber(min: 1, max: 50)],
        keyboardType: TextInputType.number,
        isLast: true,
      ),
    ],
  );
}
```

```dart
// presentation/new_order_screen.dart
AppScreen(
  title: l10n.ordersNew,
  body: OrderForm(
    submitLabel: l10n.ordersCreate,
    onSubmit: (order, key) async {
      final created = await ref.read(ordersProvider.notifier).create(order, key);
      if (context.mounted) context.go('/orders/${created.id}');
    },
  ),
)
```

- **FLUTTER-FORM-01a** Every form is an `AppForm`, and its fields are `AppTextField`s or made with `AppFormField`. No `TextEditingController` and no `TextField` in a feature.
- **FLUTTER-FORM-01b** The form widget doesn't know whether it creates or changes something, and doesn't call the API. It gets `initial` and `onSubmit`; the
  screen does the rest.
- **FLUTTER-FORM-01c** `name` is the API's name of the field, such as `items[0].quantity`. That is how its errors find the way.
- **FLUTTER-FORM-01d** Something that isn't text, such as a date or a choice, is drawn in the `builder` of an `AppFormField`, which has the value, the error and the focus.
- **FLUTTER-FORM-01e** A form is a screen with an address, such as `/orders/new`. A dialog is for one short question.

## FLUTTER-FORM-02 Checks

- **FLUTTER-FORM-02a** Limits come from the API's spec. The Dart generator doesn't write them into the client, so they are typed here a second time, in one place for
  each feature. The API checks them as well: when the two differ, the user still sees the right message, only later.
- **FLUTTER-FORM-02b** A check returns the translated text of what is wrong, or null. An empty field is only reported by `isRequired`, so an optional email address may stay
  empty.
- **FLUTTER-FORM-02c** A check over several fields is a function in the form that reads the other value: "more than 10 items need a note". All fields that the user has
  seen are checked again after every change, so it follows both.
- **FLUTTER-FORM-02d** What needs the database, such as "is this address taken?", only the API checks, when the form is sent.
- **FLUTTER-FORM-02e** An empty text is **missing** (null), not `""`, and spaces around a text are removed. `AppTextField` does this.
- **FLUTTER-FORM-02f** `TextField`'s own `maxLength` isn't used: it silently stops taking letters, and a pasted text loses its end.

## FLUTTER-FORM-03 When the user sees an error

| Moment | What happens |
|---|---|
| Typing in a field for the first time | Nothing. Nobody wants to be told "wrong" after the first letter |
| Leaving the field | It is checked |
| Typing in a field that was left before | It is checked with every letter, so the message goes away as soon as it's right |
| Pressing the button | Everything is checked, and the cursor goes to the first wrong field |

- **FLUTTER-FORM-03a** `AppFormField` does this. `autovalidateMode` is never set.
- **FLUTTER-FORM-03b** The button is never grey because something is wrong or missing. A user who can't press it doesn't learn why.
- **FLUTTER-FORM-03c** Limits that a user can't guess are in the `hint`, before they type: "From 1 to 50". It stays when there is an error.
- **FLUTTER-FORM-03d** Optional fields have `isRequired: false`, which adds "(optional)" to the label. Required ones have no mark. A form asks only for what is needed.

## FLUTTER-FORM-04 Errors from the API

`AppForm` shows them. The user's input always stays.

| The API answers | Shown |
|---|---|
| `VALIDATION_FAILED`, with a field that the form has | Under that field, and the cursor goes there |
| `VALIDATION_FAILED`, with a field that the form doesn't have | Above the button |
| A business error that belongs to a field | Under the field in `fieldOfCode`: `{ErrorCode.emailAlreadyUsed: 'email'}` |
| Any other code, or no answer at all | Above the button |

- **FLUTTER-FORM-04a** The text is the translation of the code, from `errorText` or, for the eight codes of [API-ERR-03](../../../rules/api/errors.md),
  `fieldErrorText`. The API's `detail` is never shown ([DES-ERR-08](../../../rules/design/error-handling.md)).
- **FLUTTER-FORM-04b** `errorText` has no `_ =>` in its `switch`. A new code in the catalog then doesn't compile until it has a text.
- **FLUTTER-FORM-04c** A form error isn't a `SnackBar`. It disappears before the user has found the field.
- **FLUTTER-FORM-04d** `CONCURRENT_CHANGE` means that somebody else saved first. The message says so. The form never overwrites it silently.
- **FLUTTER-FORM-04e** The method that saves **throws** the `ApiError`, and `AppForm` shows it. It doesn't put it into the controller's state: the list behind the form isn't broken
  because one order was refused.

## FLUTTER-FORM-05 Saving happens once

A double tap, or a second try after a lost connection, must not create two orders.

- **FLUTTER-FORM-05a** `AppForm` locks the button while saving, and keeps it locked after a success. There is a short moment between "saved" and the next screen in
  which a second tap would save again.
- **FLUTTER-FORM-05b** `onSubmit` gets a key. A request that creates something or moves money sends it as `Idempotency-Key`
  ([API-DES-05](../../../rules/api/design-conventions.md)). `AppForm` keeps the same key when **no answer** came, because the order may exist already. After any
  answer it makes a new one.
- **FLUTTER-FORM-05c** `onSubmit` waits for everything: `await …create(…)`. Otherwise the form believes that it is done.

```dart
// presentation/orders_controller.dart
Future<Order> create(NewOrder order, String idempotencyKey) async {
  final created = await ref.read(orderRepositoryProvider).create(order, idempotencyKey: idempotencyKey);
  if (ref.mounted) ref.invalidateSelf(); // the list has a new row
  return created;
}
```

## FLUTTER-FORM-06 After saving, and leaving without

- **FLUTTER-FORM-06a** Creating opens the new thing with `context.go`, so "back" leads to the list and not to an empty form.
- **FLUTTER-FORM-06b** A form that stays open after saving, such as settings, has `staysOpen: true`, which unlocks the button again. A `SnackBar` says that it was saved.
- **FLUTTER-FORM-06c** Changing something sends every field of the form. An optional field that the user emptied is sent as `null`, which deletes it
  ([API-DES-02](../../../rules/api/design-conventions.md)).
- **FLUTTER-FORM-06d** Going back with unsaved input asks first. `AppForm` does it with `PopScope`, for the button in the app and for Android's gesture. On an iPhone, the
  swipe is switched off meanwhile.
- **FLUTTER-FORM-06e** `PopScope` only knows "back". A `context.go` to somewhere else, such as a link from a notification, replaces the form without a question. So
  forms cover the bar ([FLUTTER-SCREEN-01d](screens.md)).

## FLUTTER-FORM-07 The keyboard helps

- **FLUTTER-FORM-07a** Every field has the right `keyboardType`: `emailAddress`, `phone`, `number`.
- **FLUTTER-FORM-07b** Personal data has `autofillHints`, so the phone and password managers can fill it in: `AutofillHints.email`, `.name`, `.newPassword`.
- **FLUTTER-FORM-07c** The keyboard's button goes to the next field. The last one has `isLast: true`, and there the button sends the form.
- **FLUTTER-FORM-07d** Every field has a visible label, and a password `isSecret: true`.
- **FLUTTER-FORM-07e** The button says what it does: "Create order", not "Submit" or "OK".

## FLUTTER-FORM-08 What the tests cover

Like a user, through labels and texts, with a fake API ([TEST-TOOL-06](../../../rules/testing/tools.md)). For each form:

1. Correct input is sent, and the next screen opens.
2. Missing input shows messages, and nothing is sent.
3. A field error from the API is shown on its field.
4. Each check over several fields.
5. `expectAccessible`, with and without errors ([FLUTTER-A11Y-07](accessibility.md)).

What the shared parts do is tested once, not in every form.

## Templates

| File | Copied to | What it does |
|---|---|---|
| [app_form.dart](templates/lib/shared/ui/components/app_form.dart) | `lib/shared/ui/components/` | Saves, shows what the API refuses, locks the button |
| [app_form_field.dart](templates/lib/shared/ui/components/app_form_field.dart) | `lib/shared/ui/components/` | One input of any kind, checked at the right moment. Part of `app_form.dart` |
| [app_text_field.dart](templates/lib/shared/ui/components/app_text_field.dart) | `lib/shared/ui/components/` | Label, input, hint, error |
| [field_checks.dart](templates/lib/shared/ui/components/field_checks.dart) | `lib/shared/ui/components/` | Lengths, numbers, email |
| [error_texts.dart](templates/lib/shared/ui/components/error_texts.dart) | `lib/shared/ui/components/` | The text of every error code |
| [error_box.dart](templates/lib/shared/ui/components/error_box.dart) | `lib/shared/ui/components/` | A message in place |
| [leave_warning.dart](templates/lib/shared/ui/components/leave_warning.dart) | `lib/shared/ui/components/` | Asks before input is lost |
| [idempotency_key.dart](templates/lib/shared/http/idempotency_key.dart) | `lib/shared/http/` | The same key until an answer comes |
| [api_error.dart](templates/lib/shared/errors/api_error.dart) | `lib/shared/errors/` | Turns a failed call into an `ApiError` |

The texts are in [app_en.arb](templates/lib/l10n/app_en.arb).

*Tested with Flutter 3.47 and dio 5.11: 22 widget tests with a fake API, for the checks and their moments, the API's errors, double taps, a lost connection, unsaved
input, the keyboard, passwords, a menu as a field and a form that stays open, and `ApiError` against a real HTTP server. `CONCURRENT_CHANGE`, filling in by the phone, and swiping back
on an iPhone weren't tried.*
