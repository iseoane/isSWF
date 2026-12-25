# I0129 misses

- Kind: ci-only
- Observer and evidence: coordinator, 2026-12-25; pull request #115 CI run 51690235563 at 12b6c4c86f09a1425c39e9907a65e4fcc88f6e80 failed on ubuntu-latest in `node tests/isswf-initiatives-pi.mjs .` (line 2662)
- Candidate SHA that passed and passing review (verdict quoted): cd9fe84855df6e7d9b005b48d909da32a8556e63 at J003 V001 (verdict: pass)
- Local checks on that candidate: `isswf-verify --tier job` and `--tier initiative` on Linux
- Missed defect (path:line, class, origin): tests/isswf-initiatives-pi.mjs:2639, a test defect: the run records of an older case hold the made-up process number 123. Since J003 the Pi widget checks the process, and on the CI machine a process with that number lives, so the widget says `running`. Origin J003
- Why not caught: no process of the local machine has the number 123, and no reviewer looked at the fixtures that the change did not touch
- Attribution: check `node tests/isswf-initiatives-pi.mjs .`, whose result depended on the processes of the machine
- Fix and regression, with status: J003 A002 gives the records the number of a process that has ended. With the number of a live process the old case failed locally as in CI
