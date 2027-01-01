# Error Codes

Part of [API and Contracts](index.md). The catalog itself, its fields and the response format
are in [DES-ERR](../design/error-handling.md).

## API-ERR-01 The spec lists the same codes

The spec has an `ErrorCode` schema whose `enum` lists exactly the codes in the catalog next to it,
and `Problem.code` refers to it:

```yaml
components:
  schemas:
    Problem:
      type: object
      required: [type, title, status, code]
      properties:
        type: { type: string }
        title: { type: string }
        status: { type: integer }
        code: { $ref: "#/components/schemas/ErrorCode" }
        detail: { type: string }
        traceId: { type: string }                      # with 5xx: leads to the trace (OBS-FE-03c)
        errors:                                        # with VALIDATION_FAILED: one per wrong field
          type: array
          items:
            type: object
            required: [field, code]
            properties:
              field: { type: string }                  # items[0].quantity
              code: { $ref: "#/components/schemas/FieldErrorCode" }
    ErrorCode:
      type: string
      enum: [VALIDATION_FAILED, UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, CONCURRENT_CHANGE, REQUEST_TOO_LARGE, RATE_LIMITED, OVERLOADED, INTERNAL_ERROR, ORDER_NOT_FOUND]
    FieldErrorCode:
      type: string
      enum: [REQUIRED, WRONG_FORMAT, TOO_SHORT, TOO_LONG, TOO_SMALL, TOO_LARGE, NOT_ALLOWED, UNKNOWN_FIELD]
```

This gives every generated client an `ErrorCode` type, and the contract tests reject a response
with a code the catalog doesn't list. `guide check` fails when the enum and the
catalog differ.

## API-ERR-03 Codes for a single field

`errors[]` says which field is wrong and why, with one of the eight codes above. They are the same in every project, so the frontends
translate them once (`fieldErrors.TOO_LONG`).

| Code | When |
|---|---|
| `REQUIRED` | It is missing, `null` or empty |
| `WRONG_FORMAT` | The wrong type, or not an email address, date, UUID, … |
| `TOO_SHORT`, `TOO_LONG` | The length of a text or list |
| `TOO_SMALL`, `TOO_LARGE` | The size of a number, or a date |
| `NOT_ALLOWED` | Not one of the allowed values |
| `UNKNOWN_FIELD` | The API doesn't know this field (SEC-IO) |

The global error handler translates the validation library's own names (Zod's `too_big`, Pydantic's `string_too_long`, Jakarta's
`Size`) into these. A rule about more than one field, or about the business, isn't a field error: it has its own code in the catalog.

## API-ERR-02 Constants are generated from the catalog

`scripts/generate-errors.sh` ([template](../../../../scripts/generate-errors.sh)) writes the
`ErrorCode` constants, with each code's status, from `errors.yaml` (DES-ERR-04):

| Who | Target | Output |
|---|---|---|
| NestJS | `ts` | `src/shared/errors/generated/error-code.ts` |
| FastAPI | `py` | `src/<package>/shared/errors/generated/error_code.py` (`StrEnum`) |
| Spring Boot | `java` | `…/shared/errors/generated/ErrorCode.java` (enum with `status()`) |
| Flutter | `dart` | `lib/shared/errors/generated/error_code.dart` (enhanced enum, `fromCode`) |
| Public docs | `md` | The error codes page (DOC-PUB-01) |
| React | — | Uses `ErrorCode` from its generated SDK (API-GEN-02) |

- **API-ERR-02a** The generated files are committed, so every backend builds without running the
  script, and a change to them shows up in review. `scripts/generate.sh` (API-GEN-04) runs the
  generator for every target of the repo.
- **API-ERR-02b** Code uses the constants, never the string: `ErrorCode.ORDER_NOT_FOUND`, not
  `"ORDER_NOT_FOUND"`.
- **API-ERR-02c** Each error class sets its code from the constants (DES-ERR-01), and the global
  error handler takes the status from the constant's status, so status and code can't disagree.
