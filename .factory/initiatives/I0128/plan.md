# I0128: Messages to a running coordinator and better reviewer evidence

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-24: Origin and start of I0128. The operator asked why the director cannot send a message to a coordinator while it works ("porque el director dice: dímelo: no puedo enviarle mensajes mientras trabaja, así que tendría que parar la ejecución ¿?"). The coordinator offered to file an issue for a mailbox, and asked for a decision on the proposals P1 and P2 of `.factory/retrospectives/2026-12-24-v1141-and-director-pane.md`, saying that it would do both in one small initiative. The operator answered "1 ok, 2 ok y ok a la revisión de seguridad, 3 no crees la issue corrigelo ya". This starts the three jobs, approves the change to what a bound reviewer may read with its security review, and approves the change to which files a reviewer launch may read. The mailbox goes first because the operator asked for it now. No release is requested.
- Coordinator 2026-12-24: Mailbox design. The director attaches the delivery only to the run it starts: a settings file that holds nothing but hooks on Claude Code (`--settings`), and an extension on Pi (`-e`). No plugin hook and no environment variable is added, so other sessions and the agents a coordinator dispatches never load it. This changes the documented rule that the director never passes `--settings`; the reason for that rule stays, because the file carries no permission. Live probes on Linux with Claude Code 2.1.354 and Pi 1.10.0 showed delivery after a tool call and at the end of a turn, and on Claude Code also one or two seconds after sending while the coordinator waited for a background command, with a normal end of the session.
- Coordinator 2026-12-24: Authority of a message. A message is the operator's own text inside the grant the run already has. It can answer, correct, narrow or redirect the work. A wider grant still needs `continue --grant-file`.
- Coordinator 2026-12-24: J001 worker interrupted. The host stopped the first worker call after five minutes because the machine was low on memory, with work of another project running. No process of it remains, and its RED commit and its uncommitted changes are intact in the worktree. A second call continues attempt A001 in the same worktree. It takes the place of one of the three correction calls of the brief, so the total of worker calls stays at four and two correction cycles remain.
- Coordinator 2026-12-24: J001 corrections of V001. The coordinator made the four small corrections itself, as the first of the two correction cycles that remain. The two worker calls of brief r2 are the two already made; a further worker call would use a correction cycle.
- 2026-12-24: J004 added to I0128. The operator wrote, about the director pane with a row `stream-too-large-for-pane`, "las ejecuciones del director deberian ser lo primero luego agentes y luego inciativcas, y ademas [Image #4] que es eso de too large to pane??". This sets the order of the pane (the director's runs, then the agents, then the initiatives) and asks about that row. The coordinator decided to fix the row in the same job, because the run had ended well and only its record was over the 4 MiB that Claude Code lets the pane read.
- Operator 2026-12-24: retrospective accepted. The operator answered "Ok a los 3 puntos!" to the close report.

## Proposals

- A live Claude Code run that waits for background work already has a `result` event in its stream, so `status` and the panes show it as `finished` although `alive` is true. It could show as running. Seen in the probes of J001. Accepted 2026-12-24 by the operator; I0129 J003.

## J001

- Status: completed
- Size: M, a new command, one delivery for each host and a changed launch contract
- Objective: The operator can send a message to a coordinator that the director started, and it receives it without stopping the run
- Depends on: None
- Brief: [brief-r2.md](jobs/J001/brief-r2.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `message --run <id> --message-file <file>` leaves the operator's exact text for a live run. A run that has ended, that has no mailbox or that does not exist is refused with a named code.
- A Claude Code coordinator receives it after its next tool call, at the end of its turn, or within seconds while it waits for background work. A Pi coordinator receives it at the end of its current turn. Each message is delivered once, and only to the coordinator itself.
- `status` shows how many messages wait and how many were handed to the host, also for a run that ended with messages waiting.
- Sessions that the director did not start are unchanged. The settings file of a run holds only hooks.
- The guides in both languages and the director skill describe it, with its limits.

### Evidence

- V001 and V002 pass; job tier passed with a stamp at 5d2412ef (41 rows); live probe on Claude and Pi on Linux
- merge risk: medium (V002)

## J002

- Status: completed
- Size: S, one option of one command and the file list of the reviewer launch
- Objective: A second review of a change without a job receives the previous report and the right round
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- `isswf-handoff code-only` accepts the result of the previous review, copies its report beside the handoff with its digest and states the round that follows it.
- The reviewer launch approves the read of that copy and of no other new path.
- Without the option, the handoff is the same as today.
- The guides in both languages describe it.

### Evidence

- Review V002 pass on the exact head; job tier passed with stamp at 89df78ae (58 rows)
- merge risk: high (V002)

## J003

- Status: completed
- Size: M, an access boundary shared by both hosts, with an independent security review
- Objective: A bound reviewer can read any regular file tracked at the bound base or candidate
- Depends on: J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The `content` tool serves any regular file tracked at the bound base or candidate commit, on Claude Code and Pi. Other commits, untracked files, links and unsafe paths stay refused, and the size limits stay as they are.
- A review of many files keeps its bound evidence when only the number of paths made it unbound before.
- An independent security review of the change passes.
- The host guides and the guides in both languages describe it.

### Evidence

- Independent and security review V001 pass on the exact head; job tier passed with stamp at 7e36c635 (58 rows)
- merge risk: high (V001)

## J004

- Status: completed
- Size: S, the order of one pane and one bounded read
- Objective: The director pane shows the director's runs first, then the agents, then the initiatives, and shows how a long run ended
- Depends on: J003
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The Claude Code pane and the Pi widget draw the director's runs, then the running agents, then the projects with their initiatives.
- A Claude run whose record is over the pane's read limit shows its real state. When its end cannot be read, the row says so in plain words in the session's language.
- With the pane option off nothing changes.
- The guides in both languages describe it.

### Evidence

- Reviews V001 and V002 pass, V002 on the exact head; job tier passed with a stamp at cf32863d (59 rows)
- Initiative tier passed with a stamp at 72723760 (92 rows); pull request #114 merged as a699936e with green CI on Linux and Windows at that head
- merge risk: medium (V002)
