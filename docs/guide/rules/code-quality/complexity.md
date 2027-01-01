# Complexity limits

Part of [Code Quality](index.md).

## QUAL-CPLX-01 The limits

| Limit | Value | Why |
|---|---|---|
| Cognitive complexity per function | ≤ 15 | How hard the function is to understand: nesting, branches, breaks in flow. 15 is SonarQube's default |
| Function length | ≤ 50 lines (blank lines and comments not counted) | A function that doesn't fit on a screen does more than one thing |
| Parameters per function | ≤ 4 | More than 4 means the values belong together: pass one object (a request, options or value object) |

Constructors count too: a class that needs more than 4 injected dependencies does too much and
is split.

These are the defaults. Each app sets its own as `complexity`, `function-lines` and `params` under
its path in the `limits:` block of `project.yml`, and its linter configs MUST use the same numbers
([CLS-LIM-03](../../project-file.md#limits)).

## QUAL-CPLX-02 The tools

| Language | Cognitive complexity | Function length | Parameters |
|---|---|---|---|
| TypeScript | `sonarjs/cognitive-complexity` | `max-lines-per-function` | `max-params` |
| Python | `complexipy` | Ruff `PLR0915` (max 50 **statements**: Ruff has no line-based rule) | Ruff `PLR0913` |
| Java | PMD `CognitiveComplexity` | Checkstyle `MethodLength` | Checkstyle `ParameterNumber` |
| Dart | Review only (no free tool) | Review only | Review only |

TypeScript (the app's `oxlint.config.ts`):

```ts
{
  rules: {
    "sonarjs/cognitive-complexity": ["error", 15],
    "max-lines-per-function": ["error", { max: 50, skipBlankLines: true, skipComments: true }],
    "max-params": ["error", { max: 4 }],
  },
}
```

Python (`pyproject.toml`; the `lint` script runs `uv run complexipy src`, which reads its limit
from `[tool.complexipy]`):

```toml
[tool.ruff.lint.pylint]
max-args = 4
max-statements = 50

[tool.complexipy]
max-complexity-allowed = 15
```

Java (Checkstyle `TreeWalker` and the PMD ruleset):

```xml
<module name="MethodLength">
  <property name="max" value="50"/>
  <property name="countEmpty" value="false"/>
</module>
<module name="ParameterNumber">
  <property name="max" value="4"/>
</module>

<rule ref="category/java/design.xml/CognitiveComplexity">
  <properties>
    <property name="reportLevel" value="15"/>
  </properties>
</rule>
```

## QUAL-CPLX-03 Tests have their own length limits

Test files are exempt from the function length limit (a `describe` block is one long function).
They have their own limits instead: 30 lines per test case and 400 per file
([TEST-SIZE](../testing/writing-a-test.md)). Complexity and parameter limits still apply.

## QUAL-CPLX-04 Fix the code, not the limit

A function over a limit is split or simplified: extract functions, return early, replace branches with a lookup table or polymorphism. A suppression
(QUAL-LINT-04) is allowed only when the shape is forced from outside (a third-party callback signature, a generated mapping) and says so. A long React form is
cut into groups of inputs ([REACT-FORM-01f](../../choices/stack/react/forms.md)).
