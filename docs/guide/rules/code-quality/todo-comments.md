# TODO comments

Part of [Code Quality](index.md).

## QUAL-TODO-01 Every TODO links an issue

A TODO is a promise, so it points at the issue that tracks it:

```ts
// TODO(#123): Support partial refunds once the payment provider allows them.
```

```python
# TODO(#123): Support partial refunds once the payment provider allows them.
```

- The format is `TODO(#<issue>): <what is left to do>`.
- `FIXME`, `HACK`, `XXX` and bare `TODO` are not allowed: open an issue and write a `TODO(#…)`.
- When the issue is closed, its TODOs are gone.

## QUAL-TODO-02 Enforced by `guide check`

[`guide check`](../../project-file.md#enforcement) fails on any `TODO`, `FIXME`, `HACK` or `XXX` that doesn't match the
format. The pre-commit hook runs it as
`guide check --staged`, only on staged files (QUAL-HOOK-01). It also runs in `scripts/verify.sh` and
in CI (on the whole repo).
