# Writing a Test

Part of [Testing](index.md).

## TEST-BODY-01 Arrange, act, assert

Every test has three parts, in this order, separated by one blank line: set up (arrange), do
the one thing being tested (act), check the result (assert). No comments are needed to label them.

```ts
it("rejects cancelling when the order has shipped", () => {
  const order = anOrder().shipped().build();

  const cancel = () => order.cancel();

  expect(cancel).toThrow(OrderAlreadyShippedError);
});
```

## TEST-BODY-02 One behaviour per test

A test checks one behaviour. Several assertions are fine when they describe the same result (the
fields of one response). A second behaviour gets its own test.

## TEST-BODY-03 No logic in tests

Tests contain no `if`, loops or computed expected values. The same behaviour with several inputs
uses the framework's parameterized tests (`it.each`, `@pytest.mark.parametrize`,
`@ParameterizedTest`, a loop of `test()` calls in a `group`). Expected values are written out,
not calculated the way the code calculates them.

## TEST-BODY-04 Test data comes from builders

Objects with more than a few fields are created with a test data builder or factory in the shared
test folder (TEST-STR-04): `anOrder().shipped().build()`. The test sets only the fields that
matter to it, so the setup shows what the test is about.

## TEST-SIZE-01 A test case is at most 30 lines

The body of one test (`it`, `test`, a test method) is at most 30 non-blank lines
(the app's `test-case-lines` limit in `project.yml`, [CLS-LIM](../../project-file.md#limits)). A longer test
needs a builder for its setup (TEST-BODY-04) or is testing more than one behaviour
(TEST-BODY-02). Checked in review.

## TEST-SIZE-02 A test file is at most 400 lines

A test file is at most 400 non-blank lines (the app's `test-file-lines` limit). When it grows past that:

1. First check the code under test: a class that needs that many tests usually does too much
   (DES-PRIN-01).
2. Otherwise split the file by behaviour: `order.cancel.test.ts` and `order.place.test.ts`,
   `test_order_cancel.py`, or `@Nested` classes moved into `OrderCancelTest.java`.

`guide check` enforces it. These two limits replace the function length limit for
test files (QUAL-CPLX-03).
