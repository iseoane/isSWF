# Property tests

Use this reference when the brief selects property tests; the coordinator's [trigger table](../../skills/isswf-coordinator/SKILL.md#optional-methodology-triggers) says when they apply. An ordinary test checks one input. A property test generates many inputs and checks that one rule holds for all of them.

## In the brief

State the rule in one sentence that the operator can judge, such as "every equivalent form of a refused command is refused" or "reading what was written gives the original". Name the forms that the test must write and those left out. If the rule can only be stated by repeating the implementation, use ordinary tests.

## Write the test

1. Take the expected result from the documented behavior, never from the code under test or a copy of its logic. Use inputs with known results, or a rule that needs none: a round trip, an order that does not matter, a total that equals its parts.
2. Use the property library that the project already has. Without one, write a small generator with a seeded random source inside the test. Do not install a library without permission.
3. Build inputs by layers: start from an input that the rule covers, refused ones included, and wrap it in one random layer after another, so that the rule still covers it. Joining random pieces mostly gives malformed inputs whose correct result nobody knows. When a parser or compiler can check their form, run it on all of them.
4. Fix the seed and the number of cases, and keep the time close to that of the neighboring tests. A failure prints the seed, the literal input, and the expected and actual results.
5. For each failure, find out whether the code, the rule or the generator is wrong. Keep a real defect as an ordinary test with its literal input. Never remove a form to make the test pass; when the contract excludes it, say so in the test.
6. Break the code on purpose in a disposable copy, once for each part of the rule, and confirm that the test fails. Cover a fault that it misses with another rule or an ordinary test, or report it.

## Limits

The test knows only the forms that its author taught it, so it replaces neither the review nor the ordinary tests. The attempt record names the forms left out.

## Review

- Does the expected result come from outside the code under test?
- Which form does the contract accept that the generator never writes? Trace one through the code.
- Does the evidence show the test failing with a fault made on purpose?
- Is each defect it found also an ordinary test?
