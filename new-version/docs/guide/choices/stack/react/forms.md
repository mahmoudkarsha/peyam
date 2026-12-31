# React: forms

For every web app. Goes with [React pages](pages.md) and [styling](../../styling/index.md). Lists and tables are in [React lists](lists.md).

## How it works

A form is checked twice. The browser checks it to help the user quickly. The API checks it again, because only the API can be trusted, and because it
knows more: whether an email address is already taken, for example. The user shouldn't notice that these are two checks. So both use the same limits,
the same error codes and the same place on the screen.

```mermaid
flowchart LR
  spec["contracts/openapi.yaml<br/>maxLength: 200"] -->|orval| schema["Zod schema"]
  spec --> api["API"]
  input["The user's input"] --> schema
  schema -->|"wrong: TOO_LONG"| field["The message under the field"]
  schema -->|fine| api
  api -->|"wrong: errors[] with TOO_LONG"| field
  api -->|"other error: a code"| footer["The message above the button"]
  api -->|saved| next["The next page"]
```

- The **limits** are written once, in the API's spec. orval makes a Zod schema from it.
- The **codes** are the eight of [API-ERR-03](../../../rules/api/errors.md). `formResolver` turns Zod's own messages into them, so `TOO_LONG` has one
  translation, whoever found the mistake.
- The **state** of the inputs is kept by React Hook Form. It doesn't draw the page again for every letter.

A form is made of four files. Everything else is shared, and comes from the [templates](#templates):

```
src/features/orders/
├── data/
│   ├── order-form-schema.ts        # what is checked, from the generated schema
│   └── orders-queries.ts           # useCreateOrder
└── presentation/
    ├── order-form.tsx              # the inputs; used for creating and for changing
    └── new-order-page.tsx          # default values, saving, where to go next
```

## REACT-FORM-01 One way to build a form

```tsx
// presentation/order-form.tsx
export function OrderForm({ defaultValues, submitLabel, onSubmit }: OrderFormProps) {
  const { t } = useTranslation();
  const form = useForm({ resolver: formResolver(orderFormSchema), defaultValues, mode: "onTouched" });

  return (
    <form noValidate className="grid max-w-md gap-6" onSubmit={submitForm(form, onSubmit, { EMAIL_BLOCKED: "customerEmail" })}>
      <TextField form={form} name="customerEmail" label={t("orders.customerEmail")} type="email" autoComplete="email" />
      <TextField form={form} name="quantity" label={t("orders.quantity")} hint={t("orders.quantityHint")} type="number" />
      <FormFooter control={form.control} submitLabel={submitLabel} />
    </form>
  );
}
```

```tsx
// presentation/new-order-page.tsx
export function NewOrderPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const createOrder = useCreateOrder();
  return (
    <>
      <PageHeader title={t("orders.new")} />
      <OrderForm
        defaultValues={{ customerEmail: "", quantity: 1 }}
        submitLabel={t("orders.create")}
        onSubmit={async (order) => {
          const { id } = await createOrder.mutateAsync(order);
          await navigate(`/orders/${id}`, { replace: true });
        }}
      />
    </>
  );
}
```

- **REACT-FORM-01a** Every form uses `useForm` with `formResolver`, `submitForm`, `TextField` or `FormField`, and `FormFooter`. No `useState` per input.
- **REACT-FORM-01b** The form component doesn't know whether it creates or changes something, and doesn't call the API. It gets `defaultValues` and
  `onSubmit`; the page does the rest.
- **REACT-FORM-01c** Every field has a default value, `""` for an empty one. Without it, React Hook Form doesn't know that the field exists.
- **REACT-FORM-01d** Inputs that the user types in (text, number, date, password) are a `TextField`: label, input, hint and error in one. Controls that aren't
  inputs, such as shadcn's `Select` or a date picker, use React Hook Form's `Controller` inside `FormField`.
- **REACT-FORM-01e** A form is a page with an address, such as `/orders/new`. A dialog is for one or two inputs.
- **REACT-FORM-01f** A form that passes the limit of 50 lines ([QUAL-CPLX-01](../../../rules/code-quality/complexity.md)) is cut into the groups that the user
  sees, such as "Address" and "Payment". The limit stays. With `TextField`, that happens after about four inputs. The call of `useForm` moves into a hook, and
  its type is what each group gets:

```tsx
// presentation/use-order-form.ts
export function useOrderForm(defaultValues: OrderFormInput) {
  return useForm({ resolver: formResolver(orderFormSchema), defaultValues, mode: "onTouched" });
}

// presentation/address-fields.tsx
export function AddressFields({ form }: { form: ReturnType<typeof useOrderForm> }) {
  const { t } = useTranslation();
  return (
    <fieldset className="grid gap-6">
      <legend className="font-medium">{t("orders.address")}</legend>
      <TextField form={form} name="address.street" label={t("orders.street")} autoComplete="street-address" />
      <TextField form={form} name="address.city" label={t("orders.city")} autoComplete="address-level2" />
    </fieldset>
  );
}
```

## REACT-FORM-02 What is checked comes from the API's spec

```ts
// data/order-form-schema.ts
import * as z from "zod";
import { CreateOrderBody } from "@/shared/http/schemas"; // API-GEN-03

export const orderFormSchema = CreateOrderBody.pick({ customerEmail: true, quantity: true, note: true }).refine(
  ({ quantity, note }) => quantity <= 10 || note !== undefined,
  { error: "NOTE_NEEDED_FOR_LARGE_ORDERS", path: ["note"] },
);

export type OrderFormInput = z.input<typeof orderFormSchema>; // before the check
export type OrderFormValues = z.output<typeof orderFormSchema>; // after it
```

- **REACT-FORM-02a** The schema is built from the generated one ([API-GEN-06](../../../rules/api/generated-clients.md)) with `pick`, `omit` or `extend`.
  Limits and formats are never typed again: a changed limit in the spec then changes the form too.
- **REACT-FORM-02b** A rule about several fields is a `refine`. Its `error` is a code that has a translation under `fieldErrors`, and its `path` is the field
  that shows it. The API checks the rule as well.
- **REACT-FORM-02c** What needs the database, such as "is this address taken?", only the API checks, when the form is sent.
- **REACT-FORM-02d** An input that was left empty is **missing**, not `""`. `formResolver` does this, so an optional email address may stay empty.
  So the schema has `.optional()` for every field that may be empty, and the checked values then don't have it. Without it, the form is never sent, and an input that isn't shown gives no error either.
- **REACT-FORM-02e** When the inputs differ from what the API wants, the function that converts them is in `data/`. Money is typed as `19.99` and sent as
  `1999` ([API-DES-03](../../../rules/api/design-conventions.md)).

## REACT-FORM-03 When the user sees an error

| Moment | What happens |
|---|---|
| Typing in a field for the first time | Nothing. Nobody wants to be told "wrong" after the first letter |
| Leaving the field | It is checked |
| Typing in a field that has an error | It is checked with every letter, so the message goes away as soon as it's right |
| Pressing the button | Everything is checked, and the cursor goes to the first wrong field |

- **REACT-FORM-03a** This is `mode: "onTouched"`, in every form.
- **REACT-FORM-03b** The button is never grey because something is wrong or missing. A user who can't press it doesn't learn why.
- **REACT-FORM-03c** Limits that a user can't guess are in the `hint`, before they type: "From 1 to 50".
- **REACT-FORM-03d** Optional fields are marked "(optional)" in the label. Required ones have no mark. A form asks only for what is needed.

## REACT-FORM-04 Errors from the API

`submitForm` shows them. The user's input always stays.

| The API answers | Shown |
|---|---|
| `VALIDATION_FAILED`, with a field that the form has | Under that field, and the cursor goes there |
| `VALIDATION_FAILED`, with a field that the form doesn't have | Above the button |
| A business error that belongs to a field | Under the field named in the third argument: `{ EMAIL_ALREADY_USED: "email" }` |
| Any other code, or no answer at all | Above the button |

- **REACT-FORM-04a** Forms never read `error.message` or `detail`. The text is the translation of the code: `fieldErrors.…` or `errors.…`
  ([DES-ERR-08](../../../rules/design/error-handling.md)).
- **REACT-FORM-04b** A form error isn't a toast. A toast disappears before the user has found the field.
- **REACT-FORM-04c** `CONCURRENT_CHANGE` means that somebody else saved first. The message says so and offers to load the new version. The form never
  overwrites it silently.

## REACT-FORM-05 Saving happens once

A double click, or a second try after a lost connection, must not create two orders.

- **REACT-FORM-05a** `FormFooter` locks the button while saving, and keeps it locked after a success. There is a short moment between "saved" and the next page
  in which a second click would save again.
- **REACT-FORM-05b** A request that creates something or moves money sends an `Idempotency-Key` ([API-DES-05](../../../rules/api/design-conventions.md)). The hook in
  `data/` makes it. The key stays the same when **no answer** came, because the order may exist already. After any answer it is a new one:

```ts
// data/orders-queries.ts
export function useCreateOrder() {
  const queries = useQueryClient();
  const key = useRef(crypto.randomUUID());
  return useMutation({
    mutationFn: async (order: OrderFormValues) =>
      toOrder(await createOrder(order, { headers: { "Idempotency-Key": key.current } })),
    onSettled: (_order, error) => {
      if (!(error instanceof ApiError && error.code === "NO_CONNECTION")) key.current = crypto.randomUUID();
    },
    onSuccess: () => queries.invalidateQueries({ queryKey: getListOrdersQueryKey() }),
  });
}
```

- **REACT-FORM-05c** `onSubmit` waits for everything: `await mutateAsync(…)`, then `await navigate(…)`. Otherwise the form believes that it is done.

## REACT-FORM-06 After saving

- **REACT-FORM-06a** Creating opens the new thing, with `replace: true`, so "back" doesn't return to an empty form.
- **REACT-FORM-06b** A form that stays open after saving, such as settings, has `<FormFooter staysOpen … />`, which unlocks the button again. Its save function
  ends with `form.reset(form.getValues())`, so the form no longer counts as changed, and a toast says that it was saved.
- **REACT-FORM-06c** Changing something sends every field of the form. An optional field that the user emptied is sent as `null`, which deletes it
  ([API-DES-02](../../../rules/api/design-conventions.md)): `note: values.note ?? null`.
- **REACT-FORM-06d** Leaving with unsaved input asks first. `FormFooter` does it, also when the tab is closed. A form that nobody minds losing, such as the login, has
  `<FormFooter leavesFreely … />`. Otherwise a user who typed their email first can't simply go on to "Forgot your password?".
  React Router listens to only one blocker at a time, the newest. So a page that saves a draft or has several forms asks in one place:
  its forms have `leavesFreely` and tell the page whether something is unsaved.

## REACT-FORM-07 Everyone can use it

`FormField` connects label, hint and error to the input, so a screen reader reads them together. The rules for
the rest of a page are in [accessibility](accessibility.md).

- **REACT-FORM-07a** Every input has a visible label. A placeholder is not a label: it's gone after the first letter.
- **REACT-FORM-07b** The input has the right `type` (`email`, `tel`, `number`, `date`), so phones show the right keyboard, and `autoComplete` for personal data,
  so browsers and password managers can fill it in.
- **REACT-FORM-07c** The whole form works with the keyboard alone, and Enter sends it.
- **REACT-FORM-07d** The button says what it does: "Create order", not "Submit" or "OK".

## REACT-FORM-08 What the tests cover

Like a user, through labels and texts ([TEST-TOOL-03](../../../rules/testing/tools.md)), with the API's answers from MSW. For each form:

1. Correct input is sent, exactly once also with a double click, and the next page opens.
2. Missing input shows messages, and nothing is sent.
3. A field error from the API is shown on its field.
4. Each `refine` of the schema.

What the shared parts do is tested once, not in every form.

## Templates

They need `react-hook-form`, `@hookform/resolvers`, `zod` and `react-i18next`, and shadcn's `field`, `input`, `button` and `alert-dialog`. With
`styling: tailwind`, the app writes these four itself, with the same names. Two web apps share the components through
`packages/ui` ([UI-SHADCN-04](../../styling/tailwind-shadcn.md)); the two files of `shared/forms/` are in each app, because they know its API.

| File | Copied to | What it does |
|---|---|---|
| [form-resolver.ts](templates/forms/form-resolver.ts) | `src/shared/forms/` | Checks with Zod, with the API's codes |
| [submit-form.ts](templates/forms/submit-form.ts) | `src/shared/forms/` | Saves, and shows what the API refuses |
| [text-field.tsx](templates/components/text-field.tsx) | `src/shared/ui/components/` | One line of a form in which the user types |
| [form-field.tsx](templates/components/form-field.tsx) | `src/shared/ui/components/` | Label, hint and error around any other control |
| [form-footer.tsx](templates/components/form-footer.tsx) | `src/shared/ui/components/` | General error, button, lock |
| [leave-warning.tsx](templates/components/leave-warning.tsx) | `src/shared/ui/components/` | Asks before input is lost |
| [en.json](templates/locales/en.json) | `src/locales/` | The texts ([translations](translations.md)) |
| [api-fetch.ts](templates/http/api-fetch.ts) | Next to the generated client ([API-GEN-03](../../../rules/api/generated-clients.md)) | Turns a failed call into an `ApiError` |
| [load-again.ts](templates/http/load-again.ts) | Next to `api-fetch.ts` | When loading is tried again ([REACT-PAGE-05a](pages.md)) |

Import Zod as `import * as z from "zod"`. It adds about 50 kB to the download, once, with the first form or list that is opened.

Zod tries at its start whether it may make code from text. Our policy forbids that (SEC-HTTP-03c), so every page load would report a violation, although nothing is wrong. A file `src/app/zod.ts`, which
`main.tsx` imports **first**, switches it off:

```ts
import * as z from "zod";
z.config({ jitless: true });
```

*Tested with React 19.3, React Hook Form 7.94, Zod 4.6, orval 8.55 and TanStack Query 5.108: nine tests with a fake API, for the
checks and their moments, the API's errors, double clicks, a lost connection, unsaved input and a form that stays open. `Controller`, `null` for emptied fields
and `CONCURRENT_CHANGE` weren't tried. (2026-12-25) `TextField` in forms with one, two and three inputs, and a form cut into groups, all within the limits of
the linter.*
