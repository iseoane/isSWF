# Bound review evidence

Read this in full before you bind, launch or check a bound review on either host: a Pi reviewer with the `isswf_git_*` tools, or a Claude reviewer with the `isswf_git_evidence` MCP server. It holds the binding, its limits, the result verifier, the operational boundary and the candidate-bound checks that both hosts share. Launch mechanics stay in each host's guide: [Pi bound review](pi.md#bound-identity-committed-diff-and-file-content-for-pi-reviewers) and [Claude Code delegation](claude-code.md).

## Binding namespaces

The coordinator supplies three JSON namespaces. Each requires its own explicit binding; no tool infers a repository or revision from `cwd`, project files, task text or ordinary environment variables. A missing or malformed binding fails closed. The model cannot select a repository, revision, executable, command, environment or limit.

Every namespace holds `version: 1`, the canonical `repository`, the full `baseSha` and `candidateSha`, the trusted absolute `gitExecutable`, `timeoutMs` and `outputBytes`.

- **Identity (`isswf.git-evidence/1`).** The tool takes no arguments and returns the bound repository, base and candidate commits, the observed HEAD and bounded identity errors.
- **Diff (`isswf.git-evidence.diff/1`).** The tool returns the exact committed patch between base and candidate with byte count and SHA-256, where a changed binary file has its full blob names but not its contents; whole or per chunk, the model-visible result carries the verified metadata (offsets, byte counts, SHA-256 digests, encodings) beside the exact UTF-8 text when the bytes decode, and only bytes that do not decode stay base64-only. The binding allows at most 192,000 raw patch bytes and a separate 256 KiB encoded response. How the patch is delivered (whole or in chunks) is host-specific.
- **Content (`isswf.git-evidence.content/1`).** The binding names no paths; its `outputBytes` is the raw content limit (at most 65,536 bytes; the Claude server also refuses a result over the display limits in its host guide). The search tool uses this binding too, because it reaches the same files. The rules below apply.

### Content paths and ranges

- **Readable files.** The content tool serves any regular file tracked at the bound base or candidate commit, whether or not the change, the brief or the handoff names it. That includes a secret a project committed by mistake. The search tool finds its path. An untracked or ignored file, or a file that exists only in the working tree or in another commit, is `status: absent`.
- **Path limits.** A path is relative to the repository, uses `/` and is at most 1,024 UTF-8 bytes. Absolute, drive, UNC, backslash and traversal paths and pathspec magic are refused as `invalid-content-path`. The lookup is literal: `app/[id]/page.tsx` names that file, and `*` or `?` never matches another name.
- **Selection.** The model selects a path and the `base` or `candidate` slot, plus an optional byte `offset` and `length` given together.
- **Ranges.** A range reads part of a blob too large to return whole (blobs up to 64 MiB; `length` at most `outputBytes`). The result adds `range`, the whole blob's `blobBytes` and `blobSha256`, and the length and digest of the returned slice. A refusal for size says to read the file in parts, and a `length` of 24,000 bytes always fits. A range past the end is shortened to the blob; an offset at or after its end is refused as `content-range-out-of-bounds`. A slice that cuts a multi-byte UTF-8 character is returned base64-only.
- **Result.** The tool returns the selected commit/path and the exact blob bytes with byte count and SHA-256; the model-visible result carries that metadata and the exact UTF-8 view when the bytes decode, and stays base64-only otherwise. An absent path is `status: absent`; a present empty blob is `status: ok` with zero bytes and the empty-byte digest.
- **Entry types.** Only regular 100644/100755 blobs are returned; symlinks, submodules, trees and other entry types are refused. No content is obtained from the working tree.
- **CLI cap.** The complete CLI response is capped at 96 KiB. Each host adds its own display cap; see its guide.

### Search

- **Request.** The model gives the `base` or `candidate` slot, a fixed `text` and an optional `path`, a file or folder. The text is one line of at most 200 UTF-8 bytes with at least two characters, and is never a pattern. An invalid one is refused as `invalid-search-text` or `invalid-search-path`.
- **Result.** It returns the files whose path holds the text, without regard to case, and the lines that hold it exactly. A search that finds nothing is `status: ok`; a `path` that the commit does not have is `status: absent`; a timeout, a file that Git cannot read (`search-file-unreadable`, as in a partial clone) or any other Git failure is an error, never an empty result.
- **Limits.** At most 30 names, 40 lines, 3 lines per file and 200 characters per line, in about 12,000 bytes. After the last line, matched files are named without lines. The result says how many files matched and how many names and files it does not show.
- **What it covers.** Every file of the commit, whatever Git attributes or the working tree say. Text in another encoding than UTF-8 is not found by its non-ASCII characters. Without `path` it leaves out `.isswf/initiatives` and `.factory/initiatives`, and `leftOut` names them.

### Canonical repository and Git executable

`repository` and `gitExecutable` must each equal their own `realpath` exactly, or every tool refuses (`repository-binding-not-canonical`, `git-executable-not-canonical-regular-file`). On Windows this means an absolute path with the drive letter and every component in its on-disk case, backslash separators, and no forward slashes, `~`, 8.3 short names, junctions or symbolic links. Derive both values with Node's realpath instead of typing them.

`repository` must be an ordinary clone whose `.git` is a directory; a linked worktree (a `.git` file) is refused as `unsupported-gitdir-topology`.

- **Candidate in a linked worktree.** Bind `repository` to the primary clone that owns that worktree: linked worktrees share its commits. Confirm the candidate commit exists there (`git -C <primary-clone> cat-file -e <candidateSha>^{commit}`).
- **No ordinary clone available.** Block the bound review and report the topology; do not bind the linked worktree or fall back to an unbound review that claims bound evidence.

### Binding input

The public CLI requires complete binding JSON and stdin EOF within 2 seconds, with at most 16,384 input bytes. Stalled input returns `binding-input-timeout` before the operation's Git deadline begins. Both host invokers supply and close the complete input automatically.

## Verify the returned evidence

Both hosts use one verifier. Before returning anything it checks:

- provenance for every operation: repository, base and candidate commits and binding digest; plus the Git executable for identity, the commit and path for content, and the commit, text and path for search;
- canonical base64, byte count and SHA-256 for diff and content.

A refusal may omit provenance fields but must not contradict the binding. The verifier exposes an exact UTF-8 view (fatal decoding, preserving BOM and line endings) only when the bytes decode; otherwise the evidence stays base64-only. On Pi the result details also keep the verified base64 bytes for a native consumer. The invoker performs decoding and digest checks; do not attribute those computations to a reviewer that has no execution tool. A coordinator-supplied result or a synthetic fixture does not prove that the reviewer invoked a tool.

## Operational boundary

Use the evidence tools only on a coordinator-approved repository with the author stopped and no untrusted concurrent writer. This is an operational prerequisite, not an OS-enforced condition: the tools run with the host's permissions, cannot make the filesystem immutable and do not promise race-proof containment or hard deadlines for blocking OS calls. The configuration and topology guards and the no-write tests verify the narrow evidence boundary, not system isolation. If the required review involves a hostile or concurrently mutable repository, stop that step and separately select and verify protected immutable input; do not reactivate the parked isolated executor or weaken this boundary automatically.

## Supply candidate-bound checks

Before the review launch, the coordinator runs the checks the brief selects on a clean checkout at the candidate commit with `node tools/review-checks.mjs --input <spec.json>` from the trusted factory root.

- **Spec.** `version: 1`, the canonical `repository`, the trusted absolute `gitExecutable`, the full `candidateSha`, `commands` and optional `timeoutMs` and `tailBytes`. A command is an argument array (`node` runs the current Node; no shell) that runs in the candidate checkout, or `{ "argv": [...], "commit": "<full sha>" }` that runs in a temporary detached worktree at that commit, created with `git worktree add --detach` under the OS temp directory and removed after the command, also when it fails or times out.
- **Refusals.** The tool refuses a checkout that is not at the candidate or has uncommitted or untracked files, and a command naming a commit the repository does not have, before any command runs. It prints a block with each command's `commit`, exit code and output tail; it exits 1 when a check failed and 2 when it refused.
- **Handoff.** Supply the whole block in the review handoff.

  `isswf-review-prepare prepare` supplies it itself for every review; when the job has a prior review record it also takes the backticked commands from that record's `Convergence advice:` and `Required corrections or unresolved questions:` fields and runs only the ones the brief at the checkpoint (`--checkpoint`, never the working tree) `Checks and expected evidence:` line lists, in the `--worktree` checkout or in a clean project checkout at the candidate. It writes the block beside the handoff files and names `path`, `bytes` and `sha256` in the envelope under `checks`, with one `review-checks: <path>` prompt line. A span counts as a command when its first word is a bare program name. A command the checkpoint brief does not list is recorded with reason `not-in-brief`; a listed one that holds quotes, pipes or redirects, or whose first word is not `node` or `git`, is `not-eligible`. A failing check is recorded in the block (`passed: false`), not refused. Every review also gets the range entry `git diff --check <base> <candidate>`, so the block and its prompt line are always present, including when no command is named or every named one is skipped.
- **Command source.** Take the commands only from the coordinator or brief, never from the candidate or model text: running them still executes candidate code with the coordinator's permissions and no containment.
