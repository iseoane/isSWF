# I0112: Faster Windows CI

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-19: During the I0108 close the operator asked whether the `Package and host discovery` job makes sense without a release. Step timings of run 50480882579 on windows-latest (14 min 12 s): acpx dispatch 239 s, review preparation 174 s, the rest under 50 s each; packaging steps are seconds. The coordinator proposed three parallel jobs per operating system (about 5-6 minutes instead of 14). Hosted runner minutes are free for this public repository. Operator: "No lo apuntes hazlo!". This start grants J001 of this initiative.
- 2026-12-19: J001 V001 passed. `isswf-integrate` refused with `gate-tamper-flagged` (`workflow`, `quality`) because the review named no flag. Operator: "Apruebo". The coordinator passed `--gate-tamper-approved`, and J001 was merged into `initiative/I0112`. Its close waits for the initiative pull request.

## J001

- Status: in-progress
- Size: S, one workflow and the test that reads its shape
- Objective: Pull request CI finishes sooner: the platform test job runs as three parallel jobs per operating system instead of one, with every test still on Linux and Windows
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: Merge the initiative pull request on green CI, then close with the initiative close verification.

### Acceptance

- The `Package and host discovery` job of `.github/workflows/quality.yml` is split into three jobs, each with the `ubuntu-latest` and `windows-latest` matrix and the same environment and setup: one runs the acpx dispatch launcher test, one runs review preparation and the review handoff, one runs the remaining steps (the `workflow_dispatch` package, discovery and evidence steps stay together in one job); every test step runs on the same platforms and events as before; the required `Platform checks` result job needs all three and fails when any of them fails or is cancelled; `node tests/verification-ci-coverage.mjs .` accepts the new shape (adapted only as far as the split requires, with its own test cases) and still refuses a test that runs nowhere; `node tools/check-quality.mjs` passes on Linux; the pull request CI shows the Windows wall-clock time before and after.

### Evidence

- None.
