# I0083: Machine-wide limit on concurrent check runs

Type: enhancement

## J001

- Status: pending
- Size: S
- Objective: A research report measures memory and process use of the job tier, the full check and the heavy test scripts, shows how concurrent runs from parallel jobs (Claude and Pi, Linux and Windows) exhaust memory, and recommends a machine-wide admission mechanism and default limit.
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md) (pending until prepared)
- Blocker: None.
- Next step: Prepare the brief; needs the operator's start.

### Acceptance

- The report gives observed peak memory and process count for isswf-verify --tier job, check-quality and the slowest test scripts on this Linux machine, and states what is unknown for Windows.
- The report compares at least a machine-wide lock or semaphore under the user's temp or state directory, reuse of the I0070 machine-wide ledger, and lowering per-run concurrency when others run; each with stale-lock recovery and Windows behaviour.
- The report recommends one mechanism, a default limit configurable in setup, and S/M implementation jobs.

### Evidence

- None.
