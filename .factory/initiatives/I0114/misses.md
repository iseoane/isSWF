# I0114 misses

- Kind: later-fix
- Observer and evidence: coordinator, late-recorded 2026-12-20; `node tools/isswf-verify.mjs --tier job` at a063f54f's predecessor 1bf2564e247498eacba37476529584970b5d5c5d failed only the `format` check (oxfmt `--check`) on `tests/isswf-initiatives-pi.mjs`
- Candidate SHA that passed and passing review (verdict quoted): 9d9a7e939d1da7296d7a011777697638acf3ac3e at J003 V003 (verdict: pass)
- Local checks on that candidate: the brief's focused tests, `node tooling/quality/check-docs.mjs` and `git diff --check`, run by the worker and rerun by the coordinator; the job tier ran only after the review
- Missed defect (path:line, class, origin): tests/isswf-initiatives-pi.mjs:835-837, formatting (one `import(...)` split over three lines), introduced by J003 A003
- Why not caught: the worker task and the brief's check list do not include the `format` row of `.factory/verification.json`; the coordinator ran the job tier after review preparation, not before
- Attribution: check `node tooling/quality/node_modules/oxfmt/bin/oxfmt --check` (job cost, not in the worker's check list)
- Fix and regression, with status: 5eff1ccc02a2d6e2b348657c309dba2360629c20 formats the line; V004 delta review pass; job tier stamp at a063f54fcae5770cad0802fdda63643b68ed6e1b; fixed
