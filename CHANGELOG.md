# Changelog

What changes for a user of isSWF, newest first. The [releases page](https://github.com/iseoane/isSWF/releases) holds the archives and the notes of each release, including the ones older than the first entry here.

## Unreleased

- `isswf-misses methodology` no longer prints `consumption`. Those counts came from free text that each author writes in a different way, so they were misleading. The command still counts how often each resource is selected or declined, with the most repeated reasons.
- In `verification.json`, several checks can have `counts` when all of them name the same module. Each one receives the finished checks that stand before it. Before, only one check of the file could have the field.
- The coordinator can ask for a property test when a job changes a parser, a validation, a permission rule or a calculation. Such a test generates many inputs from a fixed seed and checks one rule for all of them. It works in any language, uses the library your project already has or a small generator, and installs nothing. Each new or changed brief now says whether it selects `property tests`.
- The guards read a command behind `time` also when `time` has flags or follows another prefix, as in `time -p npx x` or `sudo time npx x`. Before, those forms hid the command.
- The guards read a command behind a prefix whose long flag has a separate value, as in `sudo --user me npx x` or `xargs --max-args 1 npx x`. Before, they took the value for the command.
- The shell command guard reads the commands that run inside quoted text: a `$(...)` in double quotes, as in `echo "$(npx x)"`, and the text of `bash -c`, `sh -c`, `zsh -c` and `dash -c`. Before, it took them for text that only mentions a command. A commit message or a search that mentions one is still allowed. A loop around such a text counts, so `until [ "$(gh pr checks 1)" ]; do sleep 30; done` is refused as a wait for CI. A locked install that the project declares must be typed outside `bash -c`.
- On Windows, the guards also read a command as PowerShell does before `gh pr create` and `gh pr merge`. Before, a path that ends in a backslash, as in `cd "C:\my repo\"; gh pr create` or `mkdir C:\tmp\; gh pr create`, hid that command from the integration gate and from the publication rule of a dispatched worker.
- On Windows, a message you send to a coordinator that the director started reaches it once. Before, when two events of the run came at the same moment, both could hand it over.
- On Windows, the guards now read the directory of `cd C:\repo` without quotes before `gh pr create` or `gh pr merge`. Before, the integration gate did not check that `gh pr create`, and a worker that was in another repository was refused.
- The record check no longer reads a longer command name or the name of a tool file, such as `isswf-review-prepare` or `tools/isswf-handoff.mjs`, as a skill in the "Selected methods and required evidence" field of a brief. Before, it asked for an entry of that skill and refused a correct attempt record.
- Before the first brief of an initiative, the coordinator now tells you what it assumes and asks up to four questions, each with a recommendation. The plan keeps them under `## Before the start`, the brief says whether you see or pay for the change, and the commit guard refuses the first brief without these records. Initiatives that already have a brief are not affected. The guard cannot tell whether a question is good or an assumption is missing. This replaces the check of the phrase "acceptance is written"; the interview, one question at a time, is now for large or unclear work or when you ask.
- `isswf-record-new create` accepts a model with brackets in its name, such as `opus[1m]`. Before, a project that used one could launch it but could not create its attempt and review records with the command, and the initiatives pane showed its model as unknown.
- In automatic mode, isSWF looks at the models again with the results of your own project. `isswf-misses models` says, by size of job, how many passed their first review with the models in use, what they cost and whether another worker is worth proposing. After 20 new reviewed jobs, closing an initiative brings that advice to you, and setup shows it when you change to automatic. It calls no model and changes nothing without your answer.
- You can let isSWF choose the worker and the reviewer of each job. Setup now asks between fixed models, which stay the default and suit a small subscription, and an automatic choice: a table in `dispatch-selection.json` that you approve gives the host, model and effort by the size of the job or because it is a hard job. The brief has a new `Job kind:` line for it. A launch on another host is refused with the one to use, `Override:` still replaces the model for one call, and `run.json` and `result.json` say what gave the choice. `isswf-review-prepare` takes `--override` for a review on another model. Existing files keep their meaning. A review prepared from a job worktree now reads the selection file of the primary checkout, as the launch does.
- Closing an initiative removes the old temporary folders that interrupted runs of isSWF left, and you can do it yourself with `isswf-temp-clean`. It removes only folders named as isSWF names its own, in which nothing changed for six hours and that no process uses, and it lists what it removed, kept and could not remove.

## 1.14.4 (2026-12-27)

- A reviewer with bound evidence can search the commit it reviews. The new `search` tool takes a fixed text and returns the files whose path holds it and the lines that hold it, in a short result that says what it leaves out. Before, the reviewer had to guess the path of a file and could not check where else a name or a text was used.
- The consumer list of a review no longer fills with the variables of a changed shell script. It holds the functions and exported variables of the script; when another variable changes, the list names the file in `unnamed` so the reviewer checks it by hand. Before, common names such as `version` matched unrelated files.
- The record check reads `isswf-e2e` whole in the "Selected methods and required evidence" field of a brief. Before, it asked for an entry for `isswf-e`, which does not exist, and refused a correct attempt record.
- A tier run of `isswf-verify` also keeps its report in the Git directory of its checkout, so you can still read which check and test failed when the output is lost. A later run without failures does not replace the report of a failed one, and a failed run says where its report is. When the output is lost, the worker reads that report before it runs the tier again.

## 1.14.3 (2026-12-26)

- Setup asks once how your application starts and records it as the `## Start recipe` of `project-setup.md`; in a project already set up, the coordinator offers it once. The worker of a job that changes the running application then starts it with those commands only, observes the change and stops it.
- The coordinator tells you in a few lines what to look at yourself, in the pull request of an initiative and when it closes: what is hardest to undo, how it was checked, what was not checked and what was decided without you.
- The note about using Engram and Codegraph recognizes a plan edit or a `codegraph` call on a later line of a shell command, behind an assignment or with a variable in the path, and no longer takes a test of the same name, `node --check` or a quoted text for a plan edit.
- `isswf-integrate integrate` no longer merges a job of an initiative branch while the job branch holds a review that the base branch lacks. It refuses with `not-covered`, lists the review under `missing` and says to publish it on the base branch.
- The reviewer compares what a changed pattern accepted before with what it accepts now, follows one input before it calls a form handled, and follows a sequence of steps past its first failure. An instruction that the change makes false blocks when a reader who follows it would act wrongly.
- Before the handoff, a worker that changes a check, guard, parser or classifier runs it on what real producers write, on inputs it must refuse and on what it accepted before, and reports each result. A worker that writes steps, such as a remedy, follows them to the end.
- The delegation packages move to `@agentclientprotocol/claude-agent-acp` 0.120.1. Repeat the install steps of the [installation guide](docs/en/installation.md#install-the-delegation-packages) to get them.

## 1.14.2 (2026-12-25)

- A reviewer with bound evidence learns before the first call how much of a file one call returns, and a refusal for size says how to read the file in parts and which `length` always fits. Before, it said "Use a smaller bound or chunk", or gave only a reason code.
- The impact map of a brief also names the instructions and guides that quote a field, value or message the job changes.
- The diff of a review shows the new commit of a submodule also when your `.gitmodules` has `ignore` for it. Before, neither the diff nor the handoff said that it had changed.
- Images and other binary files no longer fill the diff of a review. The diff names them without their contents, and the handoff lists each one with its status, size and blob, so a change with several images keeps its evidence tools and is not refused as `diff-too-large`. A handoff you prepared with an earlier version is refused: prepare it again.
- The consumer list of a review finds the names that a change declares in any language. Before, `const val LIMIT` in Kotlin made it search `val`, and `internal class Parser` was not searched at all. It learns the words of each language from your own files. When it cannot tell a name, the list says which changed file it could not read (`unnamed`), and the reviewer checks it by hand.
- `isswf-record-check` without `--base` compares with `HEAD`, so a record you have not committed is held to the rules for new records at once. Before, it answered `ok` and the commit was refused later. The answer names the commit it used, or the rules it did not check when there is none, and `isswf-record-new create` names the rules that the empty record has not passed yet.
- A coordinator's turn in which Claude Code's auto mode could not check some actions is no longer a failed run with the reason `result-success`. It is `finished` with `warning: actions-not-run`, keeps its report, can be continued, and `errorMessage` names the tools that did not run. Any other failed run now shows its recorded error text and result too.
- A director panel no longer says that a run waits for you when a later run already continues it or answers its questions with `launch --follow-up`. `status` and `list` name the earlier run as `resumedFrom`.
- A director run that waits for background work shows as `running`, not as `finished`, in `status`, `list` and both director panels, and `--follow-up` refuses it while its process lives. A panel that cannot check the process says when the turn ended and that the process was not checked.
- A retrospective starts from the measured waste of its runs, and a proposal that changes `AGENTS.md`, a skill, a guide or other instruction text says which text it replaces or removes.
- `node tools/isswf-run-waste.mjs --dir <record directory>` shows what a recorded agent run spent on calls that gave nothing: failed calls by tool and cause, repeated reads and commands, and tokens. It prints no command, path or result text.
- A reviewer with bound evidence can read any regular file tracked at the base or the candidate commit, not only the changed files and the ones the brief or the handoff names. That includes a secret your project committed by mistake. A review with many changed files now stays bound; only a patch over 192,000 bytes is reviewed unbound.
- The second code-only review of a change states its real round, and its reviewer can read the previous report: add `--previous-handoff` and `--previous-result` to `node tools/isswf-handoff.mjs code-only`. You no longer paste the report by hand.
- You can say something to a coordinator that the director started while it works: `node tools/isswf-director.mjs message --run <run id> --message-file <absolute file>` hands it your exact text without stopping it and without widening the grant. `status` and `list` count the messages still waiting and those handed to the host. Runs started by an earlier version have no mailbox. On Windows this is covered by tests only.
- The director pane of Claude Code is easier to read: the director's runs come first, then the running agents, now with the coordinators the director launched, and then each project in its own coloured box, with what waits for you at the top and the blocked initiatives at the end. It follows the session's language. The Pi widget keeps its plain lines and uses the same order.
- The director pane of Claude Code shows how a long Claude run ended. Before, a run whose record was over 4 MiB appeared as `stream-too-large-for-pane`.
- `node tools/isswf-projects.mjs forget --project <path>` removes a project that no longer exists from the project inventory. It refuses a project that still has its state directory, or whose folder it cannot inspect.
- `node tools/isswf-misses.mjs methodology` reads each sentence of an attempt's resource list on its own, so a sentence that says one resource was not read no longer counts the others as missing. Reports over old records show fewer missing resources and more unclassified ones.
- The record of a run started by `isswf dispatch` carries an initiative and a job only when its task names that job's brief. A run whose task only cites another record, such as an old review, no longer appears under that job.
- The delegation packages move to `@agentclientprotocol/codex-acp` 2.18.0. Repeat the install steps of the [installation guide](docs/en/installation.md#install-the-delegation-packages) to update them.

## 1.14.1 (2026-12-24)

- The untracked attempt record of the job in progress no longer gets in the way of its code: a commit after a `git add` that does not take the record in is allowed, and the job tier writes its stamp beside it. `git add -A`, `git add .` or a path that covers an unfilled record is still refused.
- The delegation packages move to `@agentclientprotocol/codex-acp` 2.17.0. Repeat the install steps of the [installation guide](docs/en/installation.md#install-the-delegation-packages) to update them.

## 1.14.0 (2026-12-24)

- The Claude Code end-of-turn memory reminder and the usage of a run read a long session line by line instead of whole. On a transcript of 108 MB that takes about 40 % less time and 75 MiB of memory instead of about 515. The results are the same.
- A check of `<state>/verification.json` may have the field `counts`, a module of your project: every `node` check before it then runs with that module preloaded, and the check receives the list of what they finished with, so it does not have to run them again. Without the field nothing changes. Checks start in the order of the file, so put the long ones first.
- A release no longer carries the copy of the old methodology or the unused `tools/pi-jsonl-projection.mjs`, and building one no longer needs the old commit. The usage of a `pi session` record now reads as not found with the reason `pi-launcher-retired`, instead of being read from the retired launcher's trace copy. The records push guard, without the grant, asks you to get it from the operator and no longer offers a pull request for records.
- A job branch with no commits of its own, or a merged job without its records, is no longer closed as merged: `integrate`, `close`, `state` and `isswf-flow` refuse it and say what is missing.
- `integrate` and `close` refuse a job whose last review failed, and both count the reviews of the job branch and of the base.
- The CI state counts every run of a head, so a passing run no longer hides a failed one of the same workflow.
- `isswf-verify` refuses `covers` and `platforms` values that would never select their check (the branch that corrects them verifies itself), writes no stamp or close record when `HEAD` moved during the run, and names `git config isswf.baseBranch` when the base does not resolve.
- The guards read quotes, comments, here-strings and shifts as the shell does, so a command after one of them is checked.
- The package refusal covers the usual install and update commands of each package manager it names, such as `composer require`, `cargo add`, `yarn global add` and `gem update`.
- `git push <remote> <branch> --tags` is checked like a push of that branch.
- In a project whose remote has no `main`, the guards protect the branch of the remote's `HEAD`, such as `master`, without `isswf.baseBranch`.
- Weakened tests are flagged also with an external diff tool, colored diffs, a text conversion or a `-diff` attribute, `**/` matches files in the root, and a home path is found after a CI runner's path. A plan is refused for a home path on a line it adds.
- The check for weakened tests and changed CI covers both state directories, the usual test frameworks of JavaScript, Python, Go, Java, Kotlin, Ruby and C#, and the usual CI systems.
- The merge-risk floor reads the content of a change to tests. A project can declare more CI and quality paths in `<state>/project-guards.json`.
- The delegation packages are updated for published security fixes. `isswf dispatch` notes a prefix installed from another release, so repeat the install steps of the [installation guide](docs/en/installation.md#install-the-delegation-packages).
- A project can declare its own locked installs as exact commands in `<state>/project-guards.json`. The refusal of a package install names what the project where it runs allows, and more package managers are covered.
- New briefs, attempts and reviews that hold a home directory path are refused. The tools write `~/` instead.
- Refusals name the commands and paths of the project where they run, and no longer point to files that exist only in the isSWF repository.
- The operations guide is a short page for daily use, with one reference page per subject. The release now includes the guide pages that its own files name.
- `build-release` in a shallow clone names the missing commit and `git fetch --unshallow`.
- The README and the installation guides explain how to download, check and install a release.
- New security policy, contribution guide and issue templates.
- The guides say what the default flow needs before the first initiative (remote, CI, records-only grant, base branch), setup sets `isswf.baseBranch` when the remote's default branch is not `main`, and no guide offers a pull request path for closing records or says an initiative's merge waits for you.

## 1.13.0 (2026-12-22)

Changes since 1.12.1:

- All delegation goes through `isswf dispatch` and the pinned acpx installation. Codex and OpenCode join Claude Code and Pi as agents.
- A dispatched worker is refused push and pull request commands. A review beyond the rounds of the job's brief does not start.
- The dispatch, Codegraph and assigned-branch guards act only in repositories that use isSWF.
- Reviews grade merge risk, and integration refuses a level below the computed one. The review task lists the flags for weakened checks.
- The Pi side panel matches the Claude Code pane, and `isswf-verify` warns when a dirty tree will withhold its stamp.
