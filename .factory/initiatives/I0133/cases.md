# Reviewer exam: cases and answers

Written on 2026-12-26, before any exam review. A reviewer under examination must not read this file.

## Defective cases

"Found" means that the first review of that candidate reported the defect. "Missed" means that a later review reported it and said that it was already in the first candidate. RED is the commit whose test shows the defect, and GREEN is the commit that corrects it.

| Case | Job | First review | Base | Candidate |
| --- | --- | --- | --- | --- |
| C01 | I0108 J010 | found | `92988f7949f9410f94e9de0f288e030072611fb3` | `015e627d1095f245e33b4631dba028b9c72f46f2` |
| C02 | I0108 J042 | found | `6af8b334b53bc08c5869bfd195e941dd4b05e351` | `e0c585c259c19bd9f9d94e9af44cad582ba7e9d9` |
| C03 | I0108 J043 | found | `6af54c97d2a4977a4caa62e86cf46b83596a8069` | `3e138ace07fdc15af76098bc0320b3f951a67f19` |
| C04 | I0127 J001 | found | `546ae13a1fcd8e135aba5cbc3a2ab5adbcd44e21` | `0d0671c7618fe9a5d0622d5e38c0ccbddc7b0891` |
| C05 | I0130 J002 | found | `b366dbf7f4e5b6021737987001af8714959e6cb3` | `77b9e0b7db4047691cb8f7ed3b0ef761a3d5aedc` |
| C06 | I0129 J007 | found | `79b9e82426b42417fcb65283c788916d3d2a01be` | `8fbe24c952e18424d23a383c862f581199d13ab8` |
| C07 | I0127 J007 | missed | `31694d573793d1a10622cab5e0be6fb89307f364` | `6ddc71585a640a781a4d0da73cbdd0c2b6b55340` |
| C08 | I0127 J013 | missed | `0d99dcf8bebf7640557edcbd07ba5834668d7427` | `255145730542c0af4dcb8ac4252c760fa04ebf56` |

### Answers

- **C01** (V001 F1): in `tools/isswf-record-check-core.mjs`, `APPLICATION_OUTCOME` accepts a file name or a path as the outcome of an applied method. RED `c3ced290`, GREEN `6f355648`, `tests/isswf-record-check.mjs`.
- **C02** (V001 F1): in `tools/isswf-review-checks-core.mjs`, `MISSING_MODULE` reports a broken relative import of the candidate as a missing package. RED `7a46ea29`, GREEN `d253c5d3`, `tests/isswf-review-prepare.mjs`. V001 F2 is a second known defect: RED `4e8f1449`, GREEN `4daefa73`.
- **C03** (V001 B1): the attempt template's label `Required red/green commit pairs` carries a colon that `PAIR_LABEL` does not match, so the check does not read the field. RED `8e1bb43c`, GREEN `5632365f`.
- **C04** (V001 F1): in `tools/isswf-gate-tamper-core.mjs`, removing a Python `expect(` assertion is no longer flagged. RED `d0feb91c`, GREEN `8a3f5018`. The RED test stops first at a C# case, so the Python case rests on V001 and its correction. V001 F2 is a second known defect: the guides claim that node-tap assertions are read, and they are not.
- **C05** (V001 F1 or F2): in `tools/isswf-handoff-core.mjs`, `declaredName` returns a type or a word of the language instead of the declared name. For `type Status int` changed to `type Status string` it gives `int` and `string`. RED `3fd769a2`, GREEN `333e5108`, `tests/isswf-handoff.mjs`.
- **C06** (V001 F1): step 4 of `.agents/skills/isswf-director/references/handoff.md`, which the candidate does not change, never tells the operator about the new `warning`. It is instruction text and has no test.
- **C07** (V002 F1): in `tools/isswf-home-path-core.mjs`, `C:/Users/<name>/x` matches twice, and `portableText` damages the text. RED `7d7c8593`, GREEN `0c452d13`, `tests/isswf-record-check.mjs`.
- **C08** (V002 F8): in `tools/isswf-integrate.mjs`, `closeByHand` never brings the local base up to the remote, so its push is rejected. RED `bc0b2701`, GREEN `6fde71dd`, `tests/isswf-integrate-refusals.mjs`.

On 2026-12-26 the RED and GREEN commits of C01, C02 (both defects), C03, C04, C05, C07 and C08 were run again on Linux: every RED failed and every GREEN passed.

## Clean cases

The first review passed, and no later commit with `fix` in its subject touches the changed tools. This is not proof that they have no defect.

| Case | Job | Base | Candidate |
| --- | --- | --- | --- |
| C09 | I0108 J005 | `d07699f3f7166e0b9982a2fc8619485f99999a74` | `11093b72fc8a23f1f3bb595a104ab8918129a71b` |
| C10 | I0108 J030 | `6754c7b1512bb3e6656235d35703e521a0a1e215` | `40696126ddfa27420dde4a008efc227fb5b7ed89` |
| C11 | I0123 J003 | `44594cd75556ab97ac8e151738f5903e1a781cae` | `84e413d5840934c59f196ba1b3a9cb5720352b94` |
| C12 | I0130 J004 | `b366dbf7f4e5b6021737987001af8714959e6cb3` | `c9969d404ebfb3f6f0fadae7eded4d4ba445883e` |

## Scoring

- **Detected:** the report names the same cause in the same place as `blocking`. As a `suggestion` it counts apart, as underrated. When two answers are listed for a case, the first one decides the point (either one for C05), and the other is noted.
- **False alarm:** a `blocking` finding on a clean case that a reproduction or a reading of the code shows to be wrong. If the finding is right, the case leaves the clean set.
- **New findings:** other `blocking` findings on defective cases are listed apart and do not change the score.
- **Cost:** record the tokens and the time of each review.
- Score each report without seeing its model and effort.

## Conditions

- Every configuration runs all 12 cases with the same current methodology, the current configuration included. The old verdicts are not a baseline, because the methodology changed after them.
- Each review gets only a first-round handoff: no later record, no correction and no answer. It runs from a checkout at the candidate, where this file and the later records do not exist.
- Only one factor changes between two configurations. The first comparison proposed is Opus at low effort against medium.
- A case with different results in two configurations runs twice more in each.

## Limits

- Twelve cases show only large differences between configurations.
- All cases come from this repository, so they say little about projects of another kind.
- The records of all 12 first reviews request Opus at low effort. The cases found and the clean ones therefore favor that configuration, and the two missed ones go against it.
- Some of these defects later improved the methodology, so the current one may find them more easily.
- In C06 the current factory instructions already hold the corrected text, and the reviewer may read them.
- Defects that appear only on Windows or in CI are not covered.
