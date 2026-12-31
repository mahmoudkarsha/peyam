# Changelog

Part of [Releases](index.md).

## How it works

`CHANGELOG.md` answers one question for the people who use the project: *what is different for me?* The git
history can't answer it. It is written for developers, it has every small step in it, and it says how something was
done instead of what it means.

So the changelog is written by hand, one line at a time, by whoever makes the change, because they know best
what it means for users. On release day the text is already there.

## REL-LOG-01 One `CHANGELOG.md`

- **REL-LOG-01a** Every production project has one `CHANGELOG.md` at the root, from
  [the template](../../../../CHANGELOG.md), in the format of [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
- **REL-LOG-01b** The newest version is at the top, as `## [1.5.0] - 2026-12-23`. Above it is
  `## [Unreleased]`, with what is merged but not released.
- **REL-LOG-01c** Changes are grouped under `### Added`, `### Changed`, `### Deprecated`, `### Removed`,
  `### Fixed` and `### Security`. Groups without changes are left out.

```markdown
# Changelog

## [Unreleased]

### Fixed

- Prices with a discount are rounded the same way in the cart and on the invoice. (#57)

## [1.5.0] - 2026-12-23

### Added

- Customers can cancel an order until it is shipped. (#42)
```

## REL-LOG-02 The line is written with the change

- **REL-LOG-02a** A branch that changes something users notice adds its line under `## [Unreleased]`, so the
  owner reviews it with the code (QUAL-REV-03).
- **REL-LOG-02b** Work that users don't notice (refactoring, tests, tools) gets no line. When a release has
  nothing else in it, its section says "Maintenance only. Nothing changes for you."

## REL-LOG-03 Written for users

- Say what someone can do now, or what works again. Leave out how it was built.
- Use the words that are on the screen, not the names in the code.
- One sentence per change, with the issue's number at the end.
- A change that asks something of people starts with what they must do.

| Instead of | Write |
|---|---|
| `Refactor OrderService and fix null pointer` | Opening an order without a delivery address no longer shows an error. (#61) |
| `Remove legacy endpoint` | **Move to `/v2/orders` before updating:** `/v1/orders` no longer exists. (#70) |
