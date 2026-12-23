# isSWF

English | [Español](README.es.md)

isSWF is an AI-assisted software factory: AI agents do the work and you make the decisions. It splits a request into small jobs that are easy to check, picks the checks that match the risk, and keeps evidence for what was done, so nothing is merged or published without your authorization.

- **Who it is for:** developers who already use Pi or Claude Code and want planned, reviewed changes with a record of what was checked.
- **What it does not do on its own:** start on an ordinary request, merge, publish, or install tools. You authorize each of those. Starting an initiative authorizes merging its jobs once their review and checks pass; starting one job does not. A release or publication outside that start needs its own approval.
- **How work is shaped:** your request becomes an *initiative* (a tracked piece of work), split into *jobs*. Each job has a *brief* (its instructions), a *worker* (an agent that changes and checks the code) and, when the risk calls for it, a reviewer. What you start decides who merges the result.

<table>
<tr>
<td width="50%" valign="top"><img src="docs/en/first-session.svg" alt="A simulated terminal session, shortened: install, set up, ask isswf-howto, send the coordinator a first request, then review, pull request, your approval and a retrospective." width="100%"></td>
<td width="50%" valign="top"><img src="docs/en/workflow.svg" alt="isSWF workflow overview: a request goes from you to the coordinator, then through a prepared brief, a worker, an optional review and delivery, until you approve it." width="100%"></td>
</tr>
</table>

The animation on the left is a simulated, shortened session in Claude Code, not a recording. It follows the steps in the next section.

The picture on the right is a summary: boxes are steps and arrows show where the work goes next. For the version where each step lists the questions it asks itself, open the [interactive flowchart](https://iseoane.github.io/isSWF/docs/en/workflow.html) ([Español](https://iseoane.github.io/isSWF/docs/es/workflow.html)). [How work is decided](docs/en/reference.md#how-work-is-decided-and-who-decides-it) explains it in words.

## Before you start

- Git and an existing Git project.
- Pi or Claude Code, the coding assistants the agents run in, already installed.
- An authenticated model account for the agents.
- Before your first initiative: a GitHub remote you can push to, CI on pull requests and the records-only grant. Check [what the default flow needs](docs/en/installation.md#what-the-default-flow-needs).
- Node.js 24 or later with npm, to install and run the packages that delegation needs.
- Linux or Windows on x64. The complete workflow needs Linux; Windows support is partial.

## Quick start

Download the [latest release](https://github.com/iseoane/isSWF/releases/latest): `isswf-VERSION-bun-linux-x64.tgz` or `isswf-VERSION-bun-windows-x64.tgz`. Replace `VERSION` with the number of the release, without the `v`.

Linux (the check must print `OK`):

```bash
V=VERSION
mkdir -p ~/isswf/$V && cd ~/isswf/$V
curl -fLO https://github.com/iseoane/isSWF/releases/download/v$V/isswf-$V-bun-linux-x64.tgz
curl -fLO https://github.com/iseoane/isSWF/releases/download/v$V/SHA256SUMS.txt
sha256sum --check --ignore-missing SHA256SUMS.txt &&
  tar -xzf isswf-$V-bun-linux-x64.tgz
```

Windows, in PowerShell (a checksum that does not match prints an error):

```powershell
$V = "VERSION"
New-Item -ItemType Directory -Force "$HOME\isswf\$V" | Out-Null
Set-Location "$HOME\isswf\$V"
curl.exe -fLO "https://github.com/iseoane/isSWF/releases/download/v$V/isswf-$V-bun-windows-x64.tgz"
curl.exe -fLO "https://github.com/iseoane/isSWF/releases/download/v$V/SHA256SUMS.txt"
$published = (Select-String "isswf-$V-bun-windows-x64.tgz" SHA256SUMS.txt).Line.Split(" ")[0]
$actual = (Get-FileHash "isswf-$V-bun-windows-x64.tgz" -Algorithm SHA256).Hash
if ($actual -eq $published) { tar -xzf "isswf-$V-bun-windows-x64.tgz" } else { Write-Error "Checksum mismatch: do not use this archive" }
```

The archive is unpacked only when the check passes. If it fails, stop. A checksum is not a signature: it shows that the file arrived unchanged, not who published it.

Install the `package` folder that you unpacked, and keep it in place. Run these commands in the same terminal, because they use `$V`. For Claude Code:

```bash
claude plugin marketplace add "$HOME/isswf/$V/package"
claude plugin install isswf@isswf --scope user
```

Or for Pi:

```bash
pi install "$HOME/isswf/$V/package"
```

Before your first request, [install the pinned acpx packages](docs/en/installation.md#install-the-delegation-packages): delegation to agents needs them. Then restart your host, open your Git project and run:

| Step | Claude Code | Pi |
| --- | --- | --- |
| Set up the project | `/isswf:isswf-setup` | `/skill:isswf-setup` |
| Make a first request | `/isswf:isswf-coordinator` and your request | `/skill:isswf-coordinator` and your request |

The [installation guide](docs/en/installation.md) covers project scope, updates and building from source.

## A first complete session

1. **Install it.** Follow the [quick start](#quick-start) or the [installation guide](docs/en/installation.md) for your host. The complete installed workflow currently requires Linux; Windows support is partial, and [host support](docs/host-portability.md) lists what each host can do on each system. Every delegation runs through `isswf dispatch`; no separate Pi extension is a prerequisite. Installing does not start any agent.
2. **Set up your project.** In the repository where you want to work, run `/skill:isswf-setup` in Pi or `/isswf:isswf-setup` in Claude Code. Setup asks which models to use, where to keep the work and what the checks are, and it prepares a small entry in the project's `AGENTS.md`.
3. **Make a first request.** Address the coordinator, the agent that plans the work and calls the others, for example: `/isswf:isswf-coordinator Add a clear-filter button that restores the full list.` Use `/skill:isswf-coordinator` in Pi. An ordinary request does not start the factory; only an explicit one does. See [your first request](docs/en/getting-started.md).
4. **Not sure what to ask?** Run `/skill:isswf-howto` in Pi or `/isswf:isswf-howto` in Claude Code. It tells you which skill (a ready-made task you can ask for by name) or flow fits, links its source, and ends with a prompt you can send to the coordinator. It never starts work. For instance (illustrative):

   > You: `/isswf:isswf-howto` A test in my project fails now and then and I do not know why. What should I use?
   >
   > Answer: An unknown, intermittent cause is a debugging task, which the [isswf-debug](.agents/skills/isswf-debug/SKILL.md) skill covers. It reproduces the failure and gathers evidence of the cause; it changes no code unless you ask. You can send the prompt below to the coordinator, or run `/isswf:isswf-debug` directly.
   >
   > ```text
   > Investigate why the test checkout.spec fails intermittently. Diagnose only: find the cause with evidence and do not change any code. Report the cause and the next step.
   > ```

5. **The coordinator plans and records.** It writes a plan and a short brief (the instructions for one job) as Markdown files in your project, and a worker, an agent that changes code and checks it, does each job. The records of one initiative, a tracked piece of work, are described in [how an initiative is recorded](docs/en/reference.md#how-an-initiative-is-recorded).
6. **Follow the progress.** In Claude Code, turn on the [initiatives panel](docs/en/reference.md#the-initiatives-panel) to see plans, jobs and reviews as cards; in Pi, [browse initiatives](docs/en/installation.md#initiatives-in-pi) beside the conversation in compatible fullscreen sessions or check the compact widget in regular mode.

   ![A simulated view of the Claude Code initiatives panel with demo data: an initiative starts inactive, then one job goes from in progress to in review and to completed.](docs/en/initiatives-panel.svg)

   The panel animation is simulated, with demo data. It shows only fields and states that the panel renders.

   If you turn it on, the Claude Code panel can also schedule one resume prompt when the usage window runs low; see the [initiatives pane](docs/en/installation.md#initiatives-pane).
7. **Review, PR and merge.** When the risk calls for it, a reviewer, a separate agent, checks the change; this also applies to small fixes the coordinator makes directly. In a project that uses GitHub, the coordinator then opens a pull request (PR) and waits for continuous integration (CI), the automatic checks, to pass; a project with no remote keeps the work local. Who decides the merge depends on what you started. If you started an initiative, that start authorizes the coordinator to merge each of its jobs once its review and checks pass. If you started one job or one feature, you decide whether to merge. A release or publication outside that start needs its own approval. See [how changes reach main](docs/en/reference.md#how-changes-reach-main).
8. **Close with a retrospective.** When an initiative closes, the coordinator proposes the `isswf-retrospective` skill in one line and runs it only if you accept; it looks back at what happened and proposes improvements as drafts. You decide which to keep.

## Coordinator or director

- **Coordinator: work inside one project.** Use it from a session opened in that project. It plans, dispatches workers and reviews, opens the PR and applies that project's own rules and guards.
- **Director: an overview across projects.** Use it from any session when you juggle several projects: `/isswf:isswf-director` in Claude Code or `/skill:isswf-director` in Pi. It shows, read-only, every inventoried isSWF project with its open initiatives, the next job and what awaits your decision. The view grants nothing and changes nothing. When you state a task and the permission you give for it in that session, the director can also hand it to one project's coordinator, which runs as a separate background session in that project, at most the session limit chosen in setup (default 2) at a time; see [Handing a task to a project's coordinator](docs/en/projects.md#handing-a-task-to-a-projects-coordinator). If that session ends with numbered questions for you, the director can continue the same session with your numbered answers instead of starting over. Turn on the optional [director panel](docs/en/reference.md#the-director-panel), in either host, to keep this overview and the state of each handed-over run beside your session; it marks a run that is waiting for your answers.

The inventory lists only projects set up after it existed; see [Project inventory](docs/en/projects.md#project-inventory).

![A diagram: you reach the director from any session, which shows a read-only view of every project; each project has its own coordinator, used from a session in that project, which hands work to workers and reviewers. An arrow from the director to the coordinators shows the optional handing of one granted task.](docs/en/director.svg)

## How it works, in five lines

- **Small, verifiable jobs.** Each job is sized by how hard it is to check, and a large one is split. [Splitting work into jobs](docs/en/reference.md#splitting-work-into-jobs-by-size).
- **Tests chosen by risk.** Each job runs the tests that match its change; the full check runs at the end and, with GitHub, in CI for every PR. [Which tests run and when](docs/en/reference.md#which-tests-run-and-when).
- **Three ways to verify.** Mechanical (also called deterministic) checks by tools, empirical checks by running tests, and semantic review by a reviewer who reads the change. [Three ways to verify](docs/en/reference.md#three-ways-to-verify).
- **Nothing is published without you.** With GitHub delivery, the factory opens a PR; starting an initiative authorizes merging its jobs after their review and checks pass, starting one job does not, and a release or publication outside that start needs your approval. Without a remote, nothing leaves your machine until you publish it. [Who decides what](docs/en/reference.md#how-work-is-decided-and-who-decides-it).
- **Guards, not memory.** Automatic checks refuse risky commands, such as a commit on the wrong branch or a command that downloads packages, and check that the project's checks passed before a merge, push or PR. [More safeguards and reports](docs/en/reference.md#more-safeguards-and-reports).

## What it builds on

Two optional tools make the agents better informed. isSWF works without them and does not install them.

- [Engram](https://github.com/Gentleman-Programming/engram) gives agents persistent memory across sessions, so decisions and discoveries are not lost. It runs on your machine and has its own installer.
- [Codegraph](https://github.com/colbymchenry/codegraph) indexes your code as a graph on your machine, so agents find where things are and what depends on them with fewer file reads.

Thanks to the Gentleman-Programming organization, which builds Engram, and to colbymchenry, who builds Codegraph, and to their contributors. Setup reports whether each one is available, and the [installation guide](docs/en/installation.md#initialise-a-project) explains how to connect them.

## More

- [How the factory works](docs/en/reference.md)
- [Documentation index](docs/en/index.md)
- [Changelog](CHANGELOG.md)
- [Report a security problem](SECURITY.md)
- [Glossary](GLOSSARY.md)
- [Report a bug or propose a change](https://github.com/iseoane/isSWF/issues/new/choose)
- [Contributing](CONTRIBUTING.md)
- License: MIT.
