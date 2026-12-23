# I0127: Findings of the external audit of 1.13.0

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-23: Origin. The operator sent an external audit of 1.13.0 at the commit that is now `a27a265b`, with eleven findings, and asked for a reproduction before any change and for a plan that starts with findings 1 and 3. The coordinator reproduced the eleven. The audit asks to respect this repository's rules: "Respeta AGENTS.md y REVIEW.md: los cambios en guardias necesitan mi aprobación, y las guías van en inglés y español."
- 2026-12-23: Start of I0127. The operator wrote "Si haz todos los cambios" and "hazlo, mete todo en una iniciativa y adelante con ella, todo pre aprobado". This starts every job. It approves the changes to guard and authority code and to `.github/workflows/` that the audit's findings need, the integration of each job, `--gate-tamper-approved` for their flags after the review assesses each one, and the merge of the initiative's pull request on green CI. It names no release, no change to `REVIEW.md` and no change to the release procedure, so those stay reserved. The coordinator reads "todo" as including findings 7 and 8; of finding 8, only new records change, because old ones are historical evidence.
- 2026-12-23: Rewrite of `main`. Three commits had a wrong author address. After the coordinator listed the cost (2,091 commits with new SHAs, the cited SHAs and the published tag), the operator wrote "Hazlo", "Aunque el. Coste sea alto" and "La idea es que no queden referencias a ese email". `main` was rewritten from the first of those commits and `v1.13.0` was moved to the commit with the same files. Records cite the new SHAs, pinned briefs stay as written, and [rewritten-commits.txt](rewritten-commits.txt) maps the SHAs they cite.
- 2026-12-23: Design. One file, `<state>/project-guards.json`, holds what a project declares to the guards: its CI and quality paths (J002) and its locked installs as exact commands (J005). It is read at the base, so a job cannot change the rules that judge it. Exact commands serve any package manager without a parser for each.
- 2026-12-23: Foreign projects. The operator asked "Y que podemos hacer para que a partir de ahora no se te pase que isswf no es solo el mismo si no para ajecutsrse en otros repos y lo tengas en cuenta??". The coordinator proposed a new job after J005 with a CI test on example projects, a rule in `AGENTS.md` and a line in `REVIEW.md`, and asked "¿Añado ese job con las tres, incluido el cambio en `REVIEW.md`?". The operator answered "Ok". This starts J009 and approves that one line of `REVIEW.md`; any other change to `REVIEW.md` stays reserved.
- 2026-12-23: Audit before the close. The operator wrote "Antes de cerrar la iniciativa por favor lanza una auditoría" and then set its scope: "La auditoría completa, no solo de los cambios que hemos hecho". After the last job is integrated and before the pull request merges, an independent read-only audit covers the whole of isSWF on the closing head, like the external audit of 1.13.0: guards and authority, tools, hooks, dependencies, CI, packaging, skills and roles, tests, and guides in both languages, judged also in a foreign project and on Windows. It also says whether each of the eleven findings and the identity finding is really fixed. Its findings are reported to the operator, and the initiative does not close while one that blocks is open.
- 2026-12-23: Performance audit. The operator wrote "Haz también una auditoría independiente para ver como podemos optimizar en tiempos, consumo de memoria y consumo de cpu". It is a second independent read-only audit, separate from the full one and at the same point: on the closing head, with no other work running that would distort a measurement. It covers wall-clock time, memory and CPU of what an operator of any project waits for (the hooks and guards of each call, dispatch, and the plan, review, verify and integrate commands) and of the development of isSWF (test tiers, CI and temporary files). Each proposal has a measurement, its expected gain and its risk. The proposals are reported to the operator, who decides which ones to do. They do not hold the close.
- 2026-12-23: Parallel jobs. The operator wrote "Recuerda que si quieres paralelizar puedes la máquina deberis estar solo con esto y puedes cerrar edge si quieres". J006 and J007 need nothing from J005 or J009, so they now depend on J004 and run beside J005, each in its own worktree, with at most three agents and one job tier at a time. They are integrated one by one. J009 still needs J005, and J008 waits for all of them because it divides a page they edit. J007 is now M: the recorded run directory has readers in both panes.
- 2026-12-23: Temporary folders and private reports. The coordinator asked whether to turn on private vulnerability reporting on GitHub, and whether to delete about 2,900 `isswf-*` folders of `/tmp` and correct the tests that leave them. The operator answered "1 ok 2 ok, esto son carpetas que generas tu?? Quizás deberíamos hacer algo para no dejar basura...". Private reporting is on. The coordinator deleted 2,989 folders older than one hour, all of them fixtures of this repository's tests, and added J010, which corrects the tests and makes the full check fail when a test leaves something behind.
- 2026-12-23: Corrections of the full audit. The coordinator reported the findings of J011 ([A001](jobs/J011/A001.md)) and recommended three correction jobs: integration and verification with the blocking finding, guards, and guides in both languages. It asked "¿Apruebas los tres trabajos, incluidos los cambios en guardas y en el código de integración?". The operator answered "Apruebo!!". This adds and starts J013, J014 and J015. It covers the refusal of a job whose last review says `fail` (B-F5). The minor code findings A-F5, A-F6, B-F9, B-F10 and B-F11 are not corrected. The operator also agreed to run the performance audit after the corrections ("Mejor dejamos la auditoría de performance para cuando esté ok"), so J012 now depends on them. J013 and J014 change different files and run at the same time, each in its own worktree; J015 follows, because its guides describe the result.
- 2026-12-23: Unused historical files. The operator wrote "Si antes de la auditoría de performance, quizás deberíamos auditar y quitar lo histórico que ya no se usa..". This adds J016 between J015 and J012, so the performance audit measures what stays. J016 first reports the list of candidates with who uses each one, and removes nothing until the operator approves the list. A change to `REVIEW.md`, which names the Python prototype, needs its own approval.
- 2026-12-23: Files that J016 removes. The coordinator listed the candidates in two groups and the operator answered "Ok y ok, los diagramas solo uso los actuales los antiguos ya no". Approved: the Python prototype (`isswf/`, `tests/test_u1.py` and `examples/` except `examples/u1/proposal.json`, which other tests use) with its line in `REVIEW.md`; `tools/pi-jsonl-projection.mjs`; `tooling/maintenance/archive-audit.mjs`; the tests and fixtures of the two skill splits; `tests/git-evidence.md`; each with its test. Also `.factory/models.json`, the reading of the traces of the old Pi launcher, and the copy of the old methodology in each release if nothing needs it. Kept: the warning about open work of the old executor in `tools/isswf.mjs`, the state migration, the Windows measurement workflow and the records. The coordinator had listed the diagram workflow as old, but it publishes the current diagrams that the README links, so it stays and only the sentence of `docs/workflow-index.html` that calls them legacy is corrected.
- 2026-12-23: Performance proposals. The coordinator reported the three proposals of J012 ([A001](jobs/J012/A001.md)). The operator first wrote "No primero quitaría el trabajo de más" about a rewrite in Go or Rust, so no rewrite and no prototype is planned, and then "Quiero todas las propuestas". This adds and starts J017 (proposals 1 and 2, which change the same code) and J018 (proposal 3). They run one after the other, because a second worker would disturb the timings. In proposal 2 each check keeps running as itself and also counts its processes, instead of taking its result from the budget run, so no evidence is weakened.
- 2026-12-23: Stale statements in the language guides. The coordinator explained the open proposal of J017 V002 (F5): the check that stops a retired sentence from returning does not look at the guides in `docs/en/` and `docs/es/`. It asked whether to note it as a future action, its recommendation, or to do it now inside I0127. The operator answered "Ahora". This adds and starts J019, before the pull request of the initiative.
- Coordinator 2026-12-23: J020 added. CI of pull request #104 failed at 6f90f169 in three tests, one on Linux and two on Windows. The integration rules ask for a correction forward on a new job, inside the start of I0127, which covers its jobs, guard and authority code and the merge on green CI. It adds no scope beyond those failures.
- Operator 2026-12-23: retrospective skipped at close. The operator wrote "No hacemos retro de la actual iniciativa".

## J001

- Status: completed
- Size: M, one core whose patterns cover six languages, with a positive and a negative case for each
- Objective: The gate-tamper check recognizes both state directories, the usual test frameworks of JavaScript, Python, Go, Java, Kotlin, Ruby and C#, and the usual CI systems
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `verification.json` is flagged `quality` under `.isswf/` and under `.factory/`. `.gitlab-ci.yml`, `Jenkinsfile`, `.circleci/`, `azure-pipelines.yml` and the other CI files the brief names are flagged `workflow`.
- A test file named by the convention of each language is a test wherever it lives: its deletion, an added skip and removed assertions are flagged. `Latest.java`, `contest.py` and other near names are not flagged.
- The English and Spanish guides state the languages, the patterns and the limits. Audit finding 1.

### Evidence

- Reviews V001 (fail), V002 and V003 (pass) at 4beb16c9; job tier stamped, 55 checks passed
- merge risk: medium (V003)

## J002

- Status: completed
- Size: M, the risk floor, its caller and a project declaration read at the base by three commands
- Objective: The merge-risk floor reads the content of the change, and a project can declare its own CI and quality paths
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The floors see a weakened or deleted test as `isswf-integrate` does, instead of paths alone.
- `<state>/project-guards.json` declares more CI and quality paths. It is read at the base, only adds to the built-in ones, and a change to it is itself flagged. A malformed file refuses with a named code. A project without the file behaves as before.
- The English and Spanish guides describe the file. Audit finding 1.

### Evidence

- V003 pass with no findings; job tier passed at 3d0cf031 (60 passed); the floors read test changes and project-guards.json is read at the base
- merge risk: medium (V003)

## J003

- Status: completed
- Size: S, two lockfiles with their pins, one advisory note and the tests that name them; coordinator inline because a worker may not install packages
- Objective: The delegation and host-test dependencies have no known vulnerability that a published version fixes
- Depends on: J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `cross-spawn` is 7.1.1 or later in `delegation/package-lock.json`. The `zod` alert inside `pi-acp` is removed with an override that a real start of the adapter supports, or stays as a dated exception with its reason.
- `tooling/host-tests` keeps only alerts without a published fix, each with a dated exception. The dispatch and host tests pass on the new pins. Audit finding 3.
- `isswf dispatch` notes a delegation prefix whose installed packages are not those of the release, so the update reaches a project that already has one.

### Evidence

- V001 pass; job tier and host checks exit 0 at 0f6129d795286a9182c8f8eaa52596ef119b9195
- merge risk: medium (V001)

## J004

- Status: completed
- Size: S, one checked script and two workflow files; coordinator inline because it measures the registry
- Objective: CI audits the three lockfiles, and the identity guard runs on every push to `main`
- Depends on: J003
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- CI runs `npm audit` on `delegation`, `tooling/host-tests` and `tooling/quality`. A high or critical alert fails unless an exception names it with a reason and an expiry date that has not passed. A registry failure is reported as such, not as a pass.
- A push that changes records only runs the identity guard, and after a force push the guard checks a named range instead of failing on a commit the clone does not hold. The checks a pull request requires keep their names. Audit finding 3 and the identity finding.

### Evidence

- V002 pass with no blocking findings; job tier passed at 64b52f0a (63 passed); the three lockfiles are audited and the identity guard runs on every push
- merge risk: high (V002)

## J005

- Status: completed
- Size: M, the command guard on every host and the worktree preparation; three correction cycles
- Objective: A project declares its own locked installs, and the refusal of a package install names what that project allows
- Depends on: J004
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `lockedInstalls` of `<state>/project-guards.json`, read at the base, holds exact commands. The guard allows exactly those at the root of the checkout, on every host that calls it, and `isswf-worktree prepare` runs them. A malformed list allows nothing and says so.
- The refusal names the installs of the project where it runs, and no tool of this repository. isSWF's own installs keep working.
- The guard also refuses `npm update`, `npm create`, `npm init <package>`, `cargo install`, `go install`, `go get`, `pipx`, `poetry add` and `install`, `uv add` and `sync`, `bundle install`, `gem install`, `composer install` and `dotnet add package`, and the guides state what it cannot see. Repositories without isSWF are not affected. Audit findings 2 and 6.

### Evidence

- review V002 pass, coverage complete with one excused guide commit, and job tier passed on dad7b053; the quality and check-tool flags are justified by name in V002
- merge risk: high (V002)

## J009

- Status: completed
- Size: M, one test over several example projects that runs the guards and tools of J001 to J005, and one rule in two guides for agents
- Objective: A change that works only in this repository fails a check, and the rules for authors and reviewers ask for a foreign project
- Depends on: J005
- Brief: [brief-r1.md](jobs/J009/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A test that CI runs on Linux and Windows builds at least a Python project with GitLab CI, a Java project with Jenkins, both with `.isswf/`, and a repository without isSWF. It fails when a guard or tool misses a weakened test or a CI change there, when a message names a path or command that exists only in this repository, and when a guard acts without isSWF. A negative control shows each failure.
- `AGENTS.md` says that isSWF is a product for other repositories and that a change to a tool, guard or message is tested in a foreign project. `REVIEW.md` has one line that makes an assumption of this repository's language, CI, paths or commands a blocking finding.

### Evidence

- V001 and V002 pass, V002 at 54ff0097; job tier stamped at 1e3c1850, only records after it; the foreign-projects test passes with three controls and two mutants
- merge risk: high (V002)

## J006

- Status: completed
- Size: M, public pages in two languages and one build message
- Objective: A new reader can download, try, report and contribute from the public pages
- Depends on: J004
- Brief: [brief-r1.md](jobs/J006/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- README and the installation guides link the published release and explain its download and checksum. The README has a short quick start, and says that starting an initiative authorizes merging its jobs. `docs/installation.md` no longer names 1.4.0 as the version to install.
- `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md` and issue templates exist, with Spanish mirrors where the documentation rule asks for them.
- `build-release` in a shallow clone names the missing history and `git fetch --unshallow`. `.git-blame-ignore-revs` names the rewritten commits. Audit findings 4, 5, 9, 10 and 11.

### Evidence

- review V002 pass, coverage complete and job tier passed on 36d63f17; the two quality flags are justified by name in V002
- merge risk: high (V002)

## J007

- Status: completed
- Size: M, one check, the writers of records and every reader of a run directory on two hosts
- Objective: New records hold no personal home path
- Depends on: J004
- Brief: [brief-r1.md](jobs/J007/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The record check refuses an absolute home path in a record that is new against the base, and names a portable form. Existing records are not changed or refused. The tools that write records produce the portable form. Audit finding 8, for new records only.

### Evidence

- V003 pass at 000bbc65 after V001 pass and V002 fail, both corrected; job tier 65 passed at a8c7fbd9; operator pre-approval 2026-12-23
- merge risk: high (V003)

## J010

- Status: completed
- Size: S, six tests that clean up and one check in the runner of the full suite
- Objective: The tests of this repository leave nothing in the temporary folder
- Depends on: J005
- Brief: [brief-r1.md](jobs/J010/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-worktree`, `factory-tools-install`, `release-source-batch`, `package-metadata`, `isswf-command-guard` and `isswf-review-prepare-replay` remove what they create, also when an assertion fails. The replay test removes the folder that it locks on purpose, which is the origin of most of the leftovers.
- The full check gives the tests a temporary folder of its own, fails naming the test that leaves something in it, and removes it at the end. A test shows the failure. It works on Linux and Windows.
- The product keeps its behavior: a tool that cannot remove its folder still says so.

### Evidence

- V001 pass at 1b2ab97f; job tier stamped at 2b0e74eb, only the attempt record after it; the full check passed at 2b0e74eb with an empty temporary folder left
- merge risk: medium (V001)

## J008

- Status: completed
- Size: M, one page of 43,000 words divided in two languages without a change of meaning
- Objective: The operations guide holds daily use, and a reference per tool holds the detail
- Depends on: J005, J006, J007, J009, J010
- Brief: [brief-r1.md](jobs/J008/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `docs/en/operations.md` covers the daily use, and the detail of each tool is in its own reference pages. Every link and quoted section name in the repository resolves. No rule is lost: each paragraph of the old page is in one of the new ones. The Spanish mirror matches. Audit finding 7.
- An installed release holds each guide page that its own files name. Today the package ships instructions and messages that name `docs/en/operations.md`, but not the page.
- The message check of `tests/isswf-foreign-projects.mjs` accepts a correct pointer into the installed isSWF at any depth (J009, V002-F1).

### Evidence

- V002 pass with no findings after V001 fail; job tier stamped at 71fd1705 (71 passed), only records after it; the quality and check-tool flags are justified by name in V002
- merge risk: high (V002)

## J011

- Status: completed
- Size: M, one read-only audit in three areas and the reproduction of its findings
- Objective: The operator has an independent assessment of the whole of isSWF at the closing head
- Depends on: J008
- Brief: [brief-r1.md](jobs/J011/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Three independent reports cover guards and authority, tools and delivery, and instructions and guides, judged also in a foreign project, without isSWF and on Windows. Each of the eleven findings and the identity finding has a verdict.
- The coordinator reproduces each finding before it reports it. The initiative does not close while a blocking one is open.

### Evidence

- [A001](jobs/J011/A001.md): three independent reports, the verdicts on the external findings and the reproduction of each finding. One finding is blocking (B-F1); J013 corrects it before the close.

## J012

- Status: completed
- Size: S, one measurement session and one report
- Objective: The operator can choose, from measured proposals, how isSWF uses less time, memory and CPU
- Depends on: J011, J013, J014, J015, J016
- Brief: [brief-r1.md](jobs/J012/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The measurements run with no other work on the machine and cover what an operator of any project waits for and what a developer of isSWF waits for.
- Each proposal has its measurement, expected gain, risk and size. The operator decides which ones to do, and they do not hold the close.

### Evidence

- A001 complete at edfb53b2, measured at d4561ec6, with three proposals; it changes no code, so it has no review
- Repeated by the coordinator on a quiet machine: job tier 330 s to 273 s with proposal 1, 72 passed in both; the 74 rows that ran twice pass once with the counter and all fit their budgets; Stop hook reader 0.75 s and 465 MB to 0.47 s and 107 MB
- The operator chose all three proposals (Decisions 2026-12-23)

## J013

- Status: completed
- Size: M, six corrections in the integration, flow, CI state and verify tools
- Objective: A job closes only when its own work was merged with its records, and no command reports as passed what did not run or did not pass
- Depends on: J011
- Brief: [brief-r1.md](jobs/J013/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A job branch without commits of its own is never merged or closed, and an interrupted close of a merged job still resumes. Finding B-F1, blocking.
- `close` and `integrate` give the same answer about a flagged check, and both refuse a job whose last review says `fail`. Findings B-F2 and B-F5.
- Two different CI runs of one check both count. A verification row that can never run is refused, and no stamp is written when the commit moves during the run. Findings B-F3, B-F4 and B-F8.

### Evidence

- Reviews V001 and V002 fail and corrected, V003 pass at 82d390dce718acd63818fb14a6d8939bec07d647; job tier stamped at 3e5802e01c3a8a249982de7cf369945d841933b3 on Linux; Windows pending in the initiative CI
- merge risk: medium (V003)

## J014

- Status: completed
- Size: M, eight corrections in the guard cores, the largest in the shared tokenizer
- Objective: The guards judge each command as the shell reads it, in a project of any default branch and package manager
- Depends on: J011
- Brief: [brief-r1.md](jobs/J014/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A comment, an escaped quote, a here-string or a shift does not hide the next command. The usual install commands of each named package manager are refused. A push with a branch and `--tags` is judged. Findings A-F1, A-F4 and A-F7.
- The base branch of a project on `master` is protected without configuration when Git knows the remote's default branch. Finding C-F1.
- A user's Git configuration does not hide a weakened test, and a sensitive file in the root is recognized. The two remaining home-path cases are refused. Findings A-F2, A-F3, B-F6 and B-F7.
- The guards stay silent in a project without isSWF.

### Evidence

- Reviews V001 and V002 fail and corrected, V003 pass at 4b454ca2c3dfa10ac1484e995de98630f8375463; job tier stamped at cb38fdbb7fa01377a4cc643415e20b68f4eb2e6c on Linux; Windows pending in the initiative CI
- merge risk: medium (V003)

## J015

- Status: completed
- Size: M, corrections of text in the first-use path and the guides, in two languages
- Objective: A new user of any project learns what isSWF needs and decides before the first initiative, and no guide contradicts another
- Depends on: J013, J014
- Brief: [brief-r1.md](jobs/J015/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The first-use path says that the default flow needs a remote, CI and the records-only grant, and how to set the base branch; setup sets it when the default branch is not `main`. Findings C-F1, C-F3 and C-F4.
- The guides agree on who decides the merge into the base, the coordinator skill shows a command that the default flow accepts, and `docs/source-activation.md` describes the real package. Findings C-F2, C-F5 and C-F6.
- The minor text findings of A001 are corrected, except in files that the operator reserves. Both languages match.

### Evidence

- Review V002 pass at 45fe4597, job tier passed at e9c2ee3d (75 passed, 17 not run), no open findings; risk high by rule (.agents/hosts/**), covered by the initiative start
- merge risk: high (V002)

## J016

- Status: completed
- Size: M, the removal of the files that the operator approved in `## Decisions`
- Objective: The repository holds only files that something uses or that the operator decided to keep
- Depends on: J015
- Brief: [brief-r1.md](jobs/J016/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Each historical or unused file or code path is listed with its size, who names or runs it, and whether an installed project needs it. The operator chooses from that list before anything is removed.
- The approved files are gone together with their tests, configuration rows and mentions in both languages, and every check passes.
- An installed project works as before, also one that still has records or state of an earlier version. The records of past initiatives stay.

### Evidence

- V002 pass on e9faa277; job tier exit 0 at 009abf3e (73 passed); check-quality exit 0
- merge risk: high (V002)

## J017

- Status: completed
- Size: M, an optional field of the verification runner, its consumer, the order of the rows and two tests
- Objective: The job tier takes less time with the same checks and the same evidence
- Depends on: J012, J016
- Brief: [brief-r1.md](jobs/J017/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Base and candidate compared back to back: the tier is faster and the same checks pass.
- No budgeted script that passed as its own row runs again in the same tier. A row that fails, times out or exceeds its budget still fails, and a missing count runs the script again.
- A project that does not use the new field sees no difference.

### Evidence

- V001 and V002 pass, F1 to F4 fixed; job tier green with 73 passed; the full budget comparison went from 350 s to 184 s
- merge risk: medium (V002)

## J018

- Status: completed
- Size: M, two readers of transcripts with one rule for lines
- Objective: A long session no longer pays half a gigabyte of memory at the end of a turn or at a record check
- Depends on: J012, J017
- Brief: [brief-r1.md](jobs/J018/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Old and new readers return identical results on the same fixtures, limits and torn lines included.
- The Stop hook needs under half of the memory on a transcript of about 100 MB and is not slower. The usage reader changes only if a prototype saves at least a third.
- A host that cannot read by lines works as before.

### Evidence

- V001 pass; job tier passed at 72d15c9f; Stop hook 787 to 465 ms and 517 to 74 MiB, record check 847 to 509 ms and 511 to 75 MiB; 135000 comparisons of old and new readers equal
- merge risk: medium (V001)

## J019

- Status: completed
- Size: XS, one more use of an existing check, the scope of 29 list entries and one sentence in two guides
- Objective: A retired sentence cannot return to a current guide in either language without a failed check
- Depends on: J018
- Brief: [brief-r1.md](jobs/J019/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `check-docs` refuses a listed statement in any guide that it reads, in both languages, the root guides included.
- The entries that were limited to `docs/*.md` also reach `docs/en/` and `docs/es/`, and the current guides pass.

### Evidence

- Review V002 pass, job tier passed, merged into initiative/I0127
- merge risk: medium (V002)
- PR #104 merged into main as 7abe76fb515e360d2cca14b36f930608d71ffb2b; CI green on Linux and Windows at its head acce13769506216e3781d6e27b3c8e334efef4d7 (runs 51460658599 and 51460658452)
- Initiative tier at that head: 89 checks passed in 476 s; close verification on main in `close-verification.json`

## J020

- Status: completed
- Size: S, one expression in the dispatch launch and three test corrections, with a review
- Objective: The pull request of the initiative passes CI on Linux and Windows, and a dispatch on Windows writes no home path in the `Run:` line
- Depends on: J019
- Brief: [brief-r1.md](jobs/J020/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- On Windows the `Run:` line that a dispatch gives its worker holds `~/...` for a record directory inside the home directory of the user, as on Linux.
- `tests/isswf-foreign-projects.mjs` passes with `core.autocrlf=true`, and `tests/run-usage.mjs` expects the drive letter as `gitCommonDir` writes it on Windows.
- `ci-misses.md` of the initiative records the three failures of CI run 51455185463.

### Evidence

- Review V001 pass, job tier passed, merged into initiative/I0127
- merge risk: medium (V001)

## Proposals

- Search the language guides for stale statements (J017 V002, F5): `tooling/quality/check-docs.mjs` reads only the files directly under `docs/`, and an entry with scope `docs/*.md` does not reach `docs/en/` or `docs/es/`, so a retired sentence can return there unseen. Accepted 2026-12-23 by the operator; I0127 J019.
