# I0114 misses

- Kind: later-fix
- Observer and evidence: coordinator, late-recorded 2026-12-20; `node tools/isswf-verify.mjs --tier job` at c003ffb3's predecessor 204bb9ba5467cf4eba4688cf5974e602119825d8 failed only the `format` check (oxfmt `--check`) on `tests/isswf-initiatives-pi.mjs`
- Candidate SHA that passed and passing review (verdict quoted): 69b3affb49113eddef75b6ca6916797ec7d82bbf at J003 V003 (verdict: pass)
- Local checks on that candidate: the brief's focused tests, `node tooling/quality/check-docs.mjs` and `git diff --check`, run by the worker and rerun by the coordinator; the job tier ran only after the review
- Missed defect (path:line, class, origin): tests/isswf-initiatives-pi.mjs:835-837, formatting (one `import(...)` split over three lines), introduced by J003 A003
- Why not caught: the worker task and the brief's check list do not include the `format` row of `.factory/verification.json`; the coordinator ran the job tier after review preparation, not before
- Attribution: check `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check` (job cost, not in the worker's check list)
- Fix and regression, with status: 22551a9880933d7eb5939b872e4f2e1be9bad2fa formats the line; V004 delta review pass; job tier stamp at c003ffb376489b0d653d8293b7b4e1492ace6af6; fixed
