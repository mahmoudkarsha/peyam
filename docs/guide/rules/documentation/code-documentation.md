# Code documentation

Part of [Documentation](index.md).

Follows the big-tech standard: Google's style guides for Java, Python and TypeScript, TSDoc, and
Effective Dart. Each stack file shows the exact syntax and the linter that enforces it.

## DOC-CODE-01 Every public symbol has a doc comment

Every public class, interface, type, function, method, constant and component MUST have a doc
comment. "Public" means exported (TypeScript), not prefixed with `_` (Python, Dart), or `public` /
`protected` (Java).

Exceptions (no doc comment needed):

- Members that are truly self-explanatory: simple getters and setters, `toString`, `equals`.
- Methods that override or implement a documented method: they inherit its docs. Add a comment
  only when the behaviour differs.
- Generated code and test code.

Private code is documented only when its logic isn't obvious.

## DOC-CODE-02 Summary first

The first sentence is a one-line summary of what the symbol does, written in the third person:
"Creates…", "Returns…", "Dialog that…". No "This method…" or "This class…".

Details follow in a separate paragraph, only when the summary isn't enough.

## DOC-CODE-03 Describe behaviour and intent, not types

- MUST NOT restate what the signature already says (types, "the id parameter is the id").
- SHOULD explain what isn't visible in the code: units, ranges, side effects, why it works this
  way, what happens with empty or missing input.

## DOC-CODE-04 Parameters, return value and errors

- Parameters and return values are documented with the language's standard sections when their
  meaning isn't obvious from the name and summary.
- Errors a caller can reasonably handle MUST be documented, naming the error type and its code
  (`@throws OrderNotFoundError …`, `Raises: OrderNotFoundError …`).

## DOC-CODE-05 Classes describe the class, not their methods

A class's doc comment says what the class is for and, when useful, how to use it. It MUST NOT list
its methods: each method documents itself, and IDEs and doc tools list the members.

Python classes MAY have an `Attributes:` section for public attributes.

## DOC-CODE-06 Docs change with the code

A doc comment MUST change in the same commit as the code it describes. A wrong doc comment is a
bug, and reviewers treat it as one.

## DOC-CODE-07 Comments inside code explain why

- Inline comments explain **why**, never **what**. If a comment is needed to explain what code
  does, rename or extract first.
- `TODO` comments MUST link an issue: `TODO(#123): remove after the v2 migration`.
- Commented-out code MUST NOT be committed.

## DOC-CODE-08 Enforced by linters

DOC-CODE-01 and the syntax of doc comments MUST be checked by a linter in CI. The linter for each stack
is named in its stack file.
