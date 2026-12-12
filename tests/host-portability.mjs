import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readCoordinator } from './support/coordinator-text.mjs';

const root = path.resolve(process.argv[2] ?? '.');
const readOne = (file) => readFile(path.join(root, file), 'utf8');
// The Claude guide's child-facing sections live in claude-code-child.md; its contract checks read both files as one guide.
const read = async (file) => file === '.agents/hosts/claude-code.md' ? (await readOne(file)) + (await readOne('.agents/hosts/claude-code-child.md')) : readOne(file);
const manifest = JSON.parse(await read('.claude-plugin/plugin.json'));
assert.equal(manifest.name, 'isswf');
assert.ok(manifest.skills.includes('./skills/isswf-coordinator'));
assert.equal(manifest.agents, undefined, 'Use Claude default-directory discovery, not per-file manifest entries');
assert.deepEqual(manifest.mcpServers, { isswf_git_evidence: { command: 'node', args: ['${CLAUDE_PLUGIN_ROOT}/tools/git-evidence-mcp.mjs'], env: { ISSWF_GIT_EVIDENCE_BINDINGS: '${ISSWF_GIT_EVIDENCE_BINDINGS:-}' } } }, 'Plugin registers only the bound evidence server; its binding comes from the launching process environment');
assert.deepEqual((await readdir(path.join(root, 'agents'))).sort(), ['isswf-planner.md', 'isswf-researcher.md', 'isswf-reviewer.md', 'isswf-worker.md']);
for (const file of manifest.skills.map(skill => `${skill}/SKILL.md`)) {
  assert.ok((await read(file)).length > 0, `missing manifest entry ${file}`);
}
for (const [file, role] of [['agents/isswf-worker.md','worker'],['agents/isswf-reviewer.md','reviewer'],['agents/isswf-researcher.md','researcher'],['agents/isswf-planner.md','planner']]) {
  const body = await read(file);
  assert.match(body, new RegExp(`\\.agents/roles/${role}\\.md`));
  assert.match(body, /Read /);
  assert.match(body, /Required child context/);
  assert.match(body, /`\.agents\/hosts\/claude-code-child\.md`/, `${file} names the child context file`);
  assert.doesNotMatch(body, /Read `\.agents\/hosts\/claude-code\.md`/, `${file} does not load the full host guide`);
  assert.match(body, /before.*work/i);
  assert.match(body, /missing.*block|block.*missing/i);
  if (role === 'reviewer') assert.match(body, /^tools: Read, Grep, Glob, mcp__plugin_isswf_isswf_git_evidence__identity, mcp__plugin_isswf_isswf_git_evidence__diff, mcp__plugin_isswf_isswf_git_evidence__content$/m, 'Claude reviewer has only read tools and the three bound evidence tools');
  const knowledge = ['mcp__codegraph__codegraph_explore', 'mcp__engram__mem_context', 'mcp__engram__mem_search', 'mcp__engram__mem_save'];
  const toolLine = body.match(/^tools: (.*)$/m)?.[1] ?? '';
  if (role === 'reviewer') assert.ok(knowledge.every(tool => !toolLine.includes(tool)), 'Claude reviewer must not read the live index or memory instead of the bound candidate');
  else assert.ok(knowledge.every(tool => toolLine.includes(tool)), `${role} must be able to use installed CodeGraph and Engram`);
  if (role === "researcher" || role === "planner") assert.match(toolLine, /mcp__plugin_isswf_isswf_git_evidence__identity, mcp__plugin_isswf_isswf_git_evidence__diff, mcp__plugin_isswf_isswf_git_evidence__content$/u, `${role} reads its base through the three evidence tools`);
  // J008 V004 N2: the planner and researcher write nothing and run no shell, so their records come back in the handoff.
  if (role === 'researcher' || role === 'planner') assert.ok(!toolLine.split(',').some(tool => ['Write', 'Edit', 'MultiEdit', 'Bash', 'PowerShell'].includes(tool.trim())), `${role} lists no Write, Edit or Bash tool`);
  assert.ok(body.length < 1500, `${file} should remain a thin wrapper`);
  if (role === 'researcher' || role === 'planner') {
    const profile = await read(`.agents/roles/${role}.md`);
    assert.match(profile, /read in the assigned base checkout/u, `${role} reads in the base checkout`);
    assert.match(profile, /working-tree sources/u, `${role} reports working-tree sources`);
  }
}
const coordinator = await readCoordinator(root);
const skill = coordinator.all;
// The completion rule is the backbone's sentence plus the recovery reference's ordinary-completion section.
const backbone = coordinator.backbone;
const completionGate = backbone.slice(backbone.indexOf('A candidate commit is not terminal execution status'), backbone.indexOf('\n\nA plan, partial commit')) + '\n\n' + coordinator.references.recovery;
for (const pattern of [/terminal execution status/u, /returned required report/u, /retained curated evidence/u, /supported interface/u, /consume any known returned completion\/result references/u, /before elective successful-path stopping/u, /Do not infer a lost report solely/u, /inspect known accessible result artifacts/u, /not private transcripts/u, /safety stop.*denial\/no-retry.*timeout.*cancellation.*exhausted budget/u, /must not delay cessation/u, /authorize extra calls or replacement/u, /Preserve partial work/u, /Never fabricate retrospective RED/u]) assert.match(completionGate, pattern);
// Static contract walkthrough: ordinary result/commit-before-report completion requires result consumption and retention;
// interruption/denial skips retention work that would delay stopping; missing results are searched for within scope, then disclosed.
assert.ok(coordinator.references.issues.includes('[isswf-issue](../../isswf-issue/SKILL.md)'), 'Coordinator must route independent reports to the shared issue skill');
assert.match(skill, /actually running in Claude Code/);
assert.match(skill, /Windows and Linux, Pi and Claude Code are equal/);
assert.match(skill, /No|Neither|Neither path requires/u);
// Static instruction-contract regression, not a live agent-adherence assertion.
const reviewGuidance = await read('.agents/roles/references/review.md');
assert.match(reviewGuidance, /## Required methodology/u);
assert.match(reviewGuidance, /full canonical contents/u, 'Trusted full-content handoffs must remain valid');
assert.match(reviewGuidance, /role summary or a link is not/u);
assert.match(reviewGuidance, /Standards.*inconclusive/u, 'Unread required procedure cannot accompany a complete pass');
assert.match(reviewGuidance, /budget.*does not waive/u);
assert.match(reviewGuidance, /optional.*does not/u, 'Do not turn optional tools or references into mandatory gates');
for (const pattern of [/changed candidate.*delta/u, /affected checks/u, /explicit requirement mandates independence/u, /fresh model review merely because the candidate identity changed/u, /candidate identity, provenance/u, /prior adverse or inconclusive verdicts/u]) assert.match(reviewGuidance, pattern, 'Review guidance must define proportionate, candidate-pinned delta verification');
const reviewDispatch = coordinator.references['review-dispatch'];
const coordinatorDelta = reviewDispatch.slice(reviewDispatch.indexOf('For review, select'), reviewDispatch.indexOf('For assigned review'));
assert.match(coordinatorDelta, /changed candidate.*affected delta/u);
assert.match(coordinatorDelta, /explicit requirement calls for it/u);
assert.match(coordinatorDelta, /do not demand a fresh model call solely/u);
assert.match(coordinatorDelta, /Preserve prior adverse or inconclusive verdicts/u);
const reviewRole = await read('.agents/roles/reviewer.md');
assert.match(reviewRole, /Before assessing the candidate/u);
assert.ok(reviewRole.includes('references/review.md#required-methodology'));
assert.match(reviewRole, /required resources.*consumed/u);
assert.match(reviewRole, /delta-based verification rule/u);
assert.match(reviewRole, /A new identity alone does not require a fresh model call/u);
assert.match(reviewRole, /Preserve prior adverse or inconclusive verdicts/u);
const durableWork = await read('docs/durable-work.md');
assert.match(durableWork, /Source checkout: from the repository root, `node tools\/isswf-status\.mjs/u);
assert.match(durableWork, /Claude Code plugin or Pi resource package: `node <trusted-package-root>\/tools\/isswf-status\.mjs/u);
assert.match(durableWork, /Exit code 0 is not a pass.*Only `status: observed`/u);
assert.doesNotMatch(durableWork, /source-checkout CLI, not part of the Markdown resource package/u);
for (const [path, text] of [['docs/issue-intake.md', await read('docs/issue-intake.md')], ['.agents/skills/isswf-setup/SKILL.md', await read('.agents/skills/isswf-setup/SKILL.md')], ['coordinator backbone and references', coordinator.all]]) assert.doesNotMatch(text, /not the Markdown resource package|Markdown resource package does not contain|Markdown package alone supplies no executable/u, path);
assert.match(await read('docs/issue-intake.md'), /node <trusted-package-root>\/tools\/isswf-intake\.mjs/u);
const coordinatorDispatch = coordinator.backbone;
assert.doesNotMatch(coordinatorDispatch, /through the pinned launcher in installed projects/u);
assert.match(coordinatorDispatch, /### Pre-dispatch refusal conditions/u);
assert.match(coordinatorDispatch, /`status` is anything other than `observed`\. Exit code 0 alone is not sufficient/u);
// The section points to the host's dispatch guard and keeps only the checks the guard cannot make.
assert.match(coordinatorDispatch, /dispatch guard[^\n]*`<selected-state>\/dispatch-selection\.json`/u);
assert.match(coordinatorDispatch, /Passing the guard is not an authorization and is never recorded or reported as one/u);
assert.match(coordinatorDispatch, /the job is `in-progress`/u);
assert.match(coordinatorDispatch, /the full SHAs the prompt names exist/u);
for (const guide of ['.agents/hosts/claude-code.md', '.agents/hosts/pi.md']) {
  const text = await read(guide);
  assert.ok(text.includes('../skills/isswf-coordinator/SKILL.md#pre-dispatch-refusal-conditions'), guide);
  assert.match(text, /dispatch guard/u, `${guide} names the dispatch guard`);
  assert.match(text, /dispatch-selection\.json/u, `${guide} points to the selection file`);
}
assert.match(await read('.agents/skills/isswf-setup/SKILL.md'), /one entry per agent under its host, each with its own model and effort/u);
assert.match(await read('.agents/skills/isswf-setup/SKILL.md'), /beyond its `local\/` subdirectory, is Git-ignored.*ask the operator how to proceed.*never force-add/u);
assert.match(durableWork, /Workspace policy and retained evidence/u);
assert.match(durableWork, /approved writing-workspace policy and the readiness of its native binding are separate facts/u);
assert.match(durableWork, /Missing required binding blocks the writer without an implicit checkout, root, host, dispatcher or serialization fallback/u);
assert.match(durableWork, /Checkpoint and report retention apply in either mode/u);
assert.match(durableWork, /not a full backup, process recovery or proof of report retention/u);
assert.match(durableWork, /bounded \*\*record-only receipt checkpoint\*\*/u);
const setupPolicy = await read('.agents/skills/isswf-setup/SKILL.md');
assert.match(setupPolicy, /Select the writing-workspace policy and local location/u);
assert.match(setupPolicy, /a separate worktree per writer/u);
assert.match(setupPolicy, /a shared checkout with strictly sequential writers on a dedicated feature branch/u);
assert.match(setupPolicy, /reusing it on later assignments/u);
assert.match(setupPolicy, /Never add another root\/key\/store or repeat a settled location prompt/u);
const worktreePolicy = await read('.agents/roles/references/worktrees.md');
assert.match(worktreePolicy, /## Select the project writing-workspace policy/u);
assert.match(worktreePolicy, /An old choice of worktree location is not acceptance/u);
assert.match(worktreePolicy, /## Verify the assignment before writing/u);
assert.match(worktreePolicy, /feature branch \(not the integration branch\)/u);
const workerWorkspace = await read('.agents/roles/worker.md');
assert.match(workerWorkspace, /Before ordinary edits, verify the effective writing-workspace policy/u);
assert.match(workerWorkspace, /blocks the writer without fallback/u);
assert.match(workerWorkspace, /one writer at a time/u);
const coordinatorWorkspace = coordinator.all;
assert.match(coordinatorWorkspace, /Setup records a settled project writing policy/u);
assert.match(coordinatorWorkspace, /Missing required worktree binding blocks the writer with no checkout\/root\/host\/dispatcher or serialization fallback/u);
for (const file of ['.agents/hosts/pi.md', '.agents/hosts/claude-code.md']) {
  const hostGuide = await read(file);
  assert.match(hostGuide, /settled setup policy/u);
  assert.match(hostGuide, /explicitly selected shared-sequential/u);
  assert.match(hostGuide, /without fallback to (?:the )?primary checkout|without falling back to the primary checkout/u);
  assert.match(hostGuide, /verify.*branch.*baseline\/HEAD.*exclusive ownership/u);
}
assert.match(durableWork, /must not contain its own would-be commit SHA/u);
assert.match(durableWork, /Recording evidence grants no PR publication, push, merge, release or tag-mutation authority/u);
assert.match(durableWork, /inventory relevant canonical tracked changes and untracked files/u);
assert.match(durableWork, /next permitted retention boundary/u);
assert.match(durableWork, /Before the first native dispatch.*including an inline small task/u);
assert.match(durableWork, /If both exist, stop for reconciliation/u);
assert.match(durableWork, /Native Markdown record creation does not require the source CLI/u);
assert.match(durableWork, /current `parsePlan` contract/u);
assert.match(durableWork, /do not replace unrelated content or overwrite/iu);
assert.match(durableWork, /Read-only planner\/researcher\/reviewer roles may return findings only in their handoff/u);
assert.match(durableWork, /actual observer\/role, candidate or source, provenance/u);
assert.match(durableWork, /only after its writer is stopped/iu);
assert.match(durableWork, /post-hoc collision detection is not containment/u);
assert.match(durableWork, /no fixed artifact bundle or new filename is mandatory/u);
assert.match(durableWork, /For a changed candidate.*records the delta/u);
assert.match(durableWork, /changed identity alone does not require a fresh model call/u);
assert.match(durableWork, /Preserve prior adverse or inconclusive verdicts/u);
assert.match(skill, /Before the first native dispatch for new work/u);
assert.match(skill, /Read-only planner\/researcher\/reviewer results may arrive in the handoff/u);
assert.match(skill, /operator authority\/budget rules/u);
// Static scenario coverage for evidence-triggered reclassification; this does not evaluate live coordinator behavior.
// The path rules live in the planning and dispatch references and in the backbone's revision and size rules.
const reclassification = [coordinator.references.planning, coordinator.references.dispatch, backbone.slice(backbone.indexOf('### Stop churn'), backbone.indexOf('\n\n## 3. Ground'))].join('\n\n');
for (const pattern of [
  /compare the initial assumption with observed scope/u,
  /affected views\/modules, shared state\/types\/contracts, dependencies, risks and test determinism/u,
  /signals for judgment—not thresholds and not a requirement to plan/u,
  /A small, clear change proceeds directly to the worker/u,
  /within the current assignment, approved host\/model\/cost boundary and remaining actor\/correction budget/u,
  /grants no additional costs, actors, installation, model substitution, retries or nested delegation/u,
  /record the evidence, rationale and next step in the existing canonical plan or brief/u,
  /Do not rewrite pinned inputs for an active writer/u,
  /ask the operator only for the specific product or permission decision they alone can provide/u,
  /before accepting a fourth material scope or acceptance revision/u,
  /Typos, formatting, receipts and evidence.*not material revisions/u,
  /Do not reset or enlarge any actor, time, call or cost budget/u,
  /not a new mandatory planner dispatch or routine approval gate/u,
  /supported mechanism and version.*each affected host\/OS/u,
  /Unknown support is not feasibility/u,
  /expected benefit against model\/check\/CI cost/u,
  /do not silently build adapters or narrow accepted scope/u,
]) assert.match(reclassification, pattern);
// Static walkthrough: ordinary clear work remains direct; integration feasibility is recorded before its writer;
// absent or costly support blocks/recommends a bounded alternative; material changes stop before revision four,
// while cosmetic/evidence edits do not count and no budget or routine gate is added.
assert.match(reclassification, /Multiple views\/modules, shared state or contracts/u);
assert.match(reclassification, /remaining actor\/correction budget/u);
assert.match(reclassification, /specific product or permission decision/u);
assert.match(reclassification, /supported mechanism and version.*each affected host\/OS/u);
assert.match(reclassification, /minimum viable alternative or narrowed outcome/u);
assert.match(reclassification, /before accepting a fourth material scope or acceptance revision/u);
assert.match(reclassification, /Typos, formatting, receipts and evidence.*not material revisions/u);
assert.match(reclassification, /Do not reset or enlarge any actor, time, call or cost budget/u);
assert.match(skill, /selected skill and required reference/u);
assert.match(skill, /canonical absolute paths beneath the trusted factory root/u);
assert.match(skill, /full canonical contents/u);
assert.match(skill, /selection\/configuration alone is not consumption/iu);
assert.match(skill, /Missing required methodology blocks the affected assignment/u);
const workerContract = await read('.agents/roles/worker.md');
assert.match(workerContract, /trusted-root-resolved paths or full canonical contents/u);
assert.match(workerContract, /actually consumed \(read or supplied in full\)/u);
assert.match(workerContract, /missing\/unreadable required resource/u);
assert.match(workerContract, /selection alone is not evidence/u);
assert.ok(skill.includes('`<selected-state>/project-setup.md`'), 'Tracking choice must use the single selected state root');
assert.ok(!skill.includes('`.factory/project-setup.md`'), 'Coordinator must not hard-code the legacy setup path');
// Host guides point to the coordinator's durable-records step; the rules themselves are asserted on the skill and durable-work guide.
for (const file of ['.agents/hosts/pi.md', '.agents/hosts/claude-code.md']) {
  const hostGuide = await read(file);
  assert.ok(hostGuide.includes('../skills/isswf-coordinator/SKILL.md#3-ground-the-work-in-verifiable-references-and-durable-records'), file);
  assert.match(hostGuide, /inline small-task handoff supplements, but does not replace|as a supplement to its minimal canonical plan and curated brief/u);
}
assert.match(skill, /If both exist or the selected entry is unsafe, stop and reconcile/u);
assert.match(skill, /The source `tools\/isswf-plan\.mjs` is optional/u);
const reviewSkill = await read('.agents/skills/isswf-review/SKILL.md');
assert.ok(reviewSkill.includes('../../roles/references/review.md#required-methodology'));
assert.match(reviewDispatch, /check required methodology coverage/u);
assert.match(reviewDispatch, /Do not accept.*pass.*required procedure/u);
const claudeSkill = await read('skills/isswf-coordinator/SKILL.md');
assert.match(claudeSkill, /Required child context/);
assert.doesNotMatch(claudeSkill, /locate|runtimeId|artifactId/);
const host = await read('.agents/hosts/claude-code.md');
const claudeCompletion = host.slice(host.indexOf('A candidate commit is not terminal execution status'), host.indexOf('\n\n## Bound identity'));
for (const pattern of [/native Agent call's returned completion\/result/u, /consume any known returned result references/u, /before elective successful-path stopping/u, /check known accessible result artifacts/u, /Do not invent a `TaskOutput` API/u, /must not delay cessation/u, /keep an unsafe actor alive/u, /Preserve partial work/u, /never fabricate retrospective RED/u]) assert.match(claudeCompletion, pattern);
assert.match(host, /## Required child context/);
assert.match(host, /## Selected writing-workspace policy/);
assert.match(host, /isswf\.worktreeRoot/u);
assert.match(host, /if unavailable or unverified, block the writer without falling back to the primary checkout/u);
assert.match(host, /## Parallel-writer capability disclosure/u);
assert.match(host, /inspect the installed host\/version/u);
assert.match(host, /record separate-worktree mode as unavailable or unverified/u);
assert.match(host, /Shared-sequential writers may use the assigned feature-branch checkout only when that mode is explicitly selected/u);
assert.match(host, /missing worktree binding is not permission to serialize or use the primary checkout as fallback/u);
assert.match(host, /Do not make a model call/u);
assert.match(host, /## Writer permission preflight and refusals/u);
assert.match(host, /effective Claude Code permission mode\/rules/u);
assert.match(host, /Filesystem writability.*Write.*Edit.*do not establish native approval/u);
assert.match(host, /cannot predict whether a later per-action auto-mode classifier/u);
assert.match(host, /ordinary interactive prompt-supported editing may proceed/u);
assert.match(host, /known denial, read-only workspace, or unavailable required approval route blocks/u);
assert.match(host, /unknown.*do not represent it as permission or as a guaranteed denial/u);
assert.match(host, /“gave no verdict”/u);
assert.match(host, /stop the affected mutation immediately/u);
assert.match(host, /Preserve the exact diagnostic and any partial work/u);
assert.match(host, /Respect host-tool and assignment instructions not to retry/u);
assert.match(host, /do not automatically retry.*Bash\/PowerShell or another tool\/actor/u);
assert.match(skill, /For a Claude writer, apply that guide's writer permission preflight before dispatch/u);
assert.match(host, /verifies the actor has stopped.*remaining budget/u);
assert.match(host, /resumes only after supported permission\/technical resolution under current explicit authority/u);
assert.match(host, /Apply the writer permission preflight above before writer dispatch/u);
assert.match(host, /future version-specific or hook-based mechanism requires its own evidence and authorization/u);
for (const field of ['Factory resources', 'Task', 'Checkout', 'Review', 'Host and model', 'Documents']) assert.ok(host.includes(field));
assert.match(host, /no factory release receipt, project runtime pin/);
assert.match(host, /acknowledge/);
assert.match(host, /Selected methodology/u);
assert.match(host, /absolute resource paths or full canonical contents/u);
assert.match(host, /actually consumed \(read or received in full\)/u);
assert.match(host, /Do not claim all present or future Claude children lack Skill support/u);
assert.match(host, /if unavailable or unverified, block the writer/);
assert.match(host, /Bash.*not.*sandbox/i);
assert.match(host, /exact retained candidate.*stopped writer|stopped writer.*partial candidate/i);
assert.doesNotMatch(host, /bypassPermissions|permissionMode:|hooks:|mcpServers:/i);
assert.match(host, /verify actual capability and permissions first/u);
assert.match(host, /CLI background-session help does not establish Agent API support/u);
assert.match(host, /feature-delivery\.md#drive-the-work-through-delivery/u);
assert.match(host, /completion notification is not itself a CI event/u);
// Static policy guards for the continuation branch; they do not show that a model follows it.
const claudeContinuation = host.slice(host.indexOf('### Live direction and eligible continuation'), host.indexOf('\n\n## Bound identity'));
for (const pattern of [
  /verify the installed Claude Code version and its exposed native capability/u,
  /exact agent ID returned by the Agent call/u,
  /supported `SendMessage`/u,
  /Do not invent an `Agent\.resume` call/u,
  /observed on Windows 11, Claude Code 2.1.337, recorded 2026-12-06/u,
  /`maxTurns` partial or missing report as partial work, not normal success/u,
  /generic stopped label does not prove eligibility/u,
  /stopped with `TaskStop` after its native process exited is eligible, but continuing it resumes its interrupted assignment/u,
  /cancelled by the user is refused by the host/u,
  /unknown eligibility blocks continuation without redispatch or replacement/u,
  /not a new assignment, candidate adoption or budget reset/u,
  /cumulative actor, call, context and time budgets/u,
  /Do not apply Pi's `steer`\/`resume` semantics to Claude or add an automatic restart/u,
  /duplicate, late or stale notice for an already consumed identity triggers reconciliation/u,
  /no repeated dispatch, message, correction, commit, push, PR or other publication/u,
  /last consumed or observed state, not as instantaneous universal freshness/u,
  /feature-delivery\.md#drive-the-work-through-delivery/u,
]) assert.match(claudeContinuation, pattern);
const piHost = await read('.agents/hosts/pi.md');
assert.match(piHost, /long independent work with explicit `async: true`/u);
assert.match(piHost, /Native completion notifications wake/u);
assert.match(piHost, /duplicate, late or mismatched notices cause status\/result reconciliation only/u);
assert.match(piHost, /live run, use supported `steer` guidance only against its exact current run ID/u);
assert.match(piHost, /ceased, inspect its exact status and result before considering continuation/u);
assert.match(piHost, /call `resume` only when the current host reports that context eligible/u);
assert.match(piHost, /Resume's eligibility check is authoritative; stopped runs are not resumable/u);
assert.match(piHost, /preserving the assignment's remaining authority and budgets/u);
assert.match(piHost, /unknown, reconcile or block rather than guessing/u);
assert.match(piHost, /feature-delivery\.md#drive-the-work-through-delivery/u);
assert.doesNotMatch(piHost, /For long CI, use an already verified native completion event/u);
assert.doesNotMatch(piHost, /Use foreground `async: false` for the normal initial path/u);
const piCompletion = piHost.slice(piHost.indexOf('5. For normal completion'), piHost.indexOf('\n\n## Bound identity'));
for (const pattern of [/supported `output` launch parameter/u, /terminal execution status/u, /consume known completion\/result references/u, /verify the required report\/evidence/u, /do not infer a lost report from context stop alone/u, /check known accessible result artifacts/u, /On safety stop.*denial\/no-retry.*timeout.*cancellation.*exhausted budget/u, /stop promptly/u, /do not let evidence collection delay cessation/u, /keep an unsafe actor alive or authorize another call/u, /Preserve partial work/u]) assert.match(piCompletion, pattern);
assert.match(piHost, /pi-subagents.*0\.83\.0/);
assert.match(piHost, /agentOverrides/);
assert.match(piHost, /thinking/);
const piOptionalTools = piHost.slice(piHost.indexOf('#### Add CodeGraph and Engram tools when installed'), piHost.indexOf('\n\nFor current Pi work'));
for (const pattern of [/`isswf-worker`, `isswf-researcher` and `isswf-planner`/u, /Never add them to `isswf-reviewer`/u, /replaces the profile allowlist instead of merging/u, /`subagentOnlyExtensions`/u, /`codegraph`/u, /`mem_current_project`, `mem_context`, `mem_search`, `mem_get_observation` and `mem_save`/u, /installed and loaded/u, /never install/u, /user settings/u]) assert.match(piOptionalTools, pattern);
for (const role of ['worker', 'researcher', 'planner', 'reviewer']) assert.doesNotMatch(await read(`.agents/hosts/pi/agents/isswf-${role}.md`), /codegraph|mem_/u, `Shipped Pi ${role} profile must not require optional providers`);
assert.match(await read('.agents/skills/isswf-setup/SKILL.md'), /\[CodeGraph and Engram tools\]\(.*hosts\/pi\.md#add-codegraph-and-engram-tools-when-installed/u);
const indexSetup = (await read('.agents/skills/isswf-setup/SKILL.md')).split('### Report project memory and code index')[1]?.split('\n### ')[0] ?? '';
for (const state of ['Wired and used', 'Installed, not wired for this host', 'Installed, repository not initialised', 'Not installed']) assert.match(indexSetup, new RegExp(`\\| ${state} \\|`, 'u'), state);
assert.match(indexSetup, /never installs, upgrades or reindexes them and never registers their servers/u);
assert.match(indexSetup, /Only on an explicit yes, run `codegraph init` at the primary checkout root, never in a linked worktree/u);
assert.match(indexSetup, /Ask the operator for the project's Engram identity.*never derive it from a directory or worktree name/u);
assert.match(indexSetup, /Record each state, the Engram project identity \(name and source[^)]*\), the selected host.s open gaps from the check, the Codegraph decision/u);
assert.match(indexSetup, /tools\/isswf-memory-check\.mjs --host claude-code\|pi/u);
assert.match(piHost, /async: false/);
assert.match(piHost, /contact_supervisor/);
assert.match(piHost, /does not install.*automatically/i);
assert.match(piHost, /selected method skill and required reference/u);
assert.match(piHost, /absolute path or full canonical contents/u);
assert.match(piHost, /actually read or supplied in full/u);
assert.match(piHost, /selection alone is not consumption/u);
const docs = await read('docs/host-portability.md');
const coordinatorFlow = coordinator.backbone;
assert.match(coordinatorFlow, /keeps the operator conversation available while long work runs/u);
assert.match(coordinatorFlow, /Duplicate, late or stale notices trigger reconciliation/u);
assert.match(coordinatorFlow, /no automatic retry or budget reset/u);
assert.match(await read('.agents/roles/references/feature-delivery.md'), /one bounded deferred read-only check/u);
assert.match(await read('docs/host-portability.md'), /Pi-native delegation contract/u);
assert.doesNotMatch(await read('docs/host-portability.md'), /foreground delegation contract/u);
assert.match(await read('docs/en/operations.md'), /consumes its completion\/result before dependent actions/u);
assert.match(await read('docs/es/operations.md'), /consume su resultado antes de realizar acciones dependientes/u);
assert.match(docs, /--plugin-dir/);
assert.match(docs, /\/isswf:isswf-coordinator/);
assert.match(docs, /static contract check, not proof of live delegation/i);
assert.match(docs, /Native host sessions and tool restrictions are not OS filesystem\/network containment/i);
const piManifest = JSON.parse(await read('package.json'));
assert.equal(piManifest.version, manifest.version, 'Pi and plugin must publish one release version');
const loadedReleaseVersion = coordinatorFlow.match(/^isSWF loaded-resource release version: (\d+\.\d+\.\d+)$/mu)?.[1];
assert.ok(loadedReleaseVersion, 'Coordinator skill must carry its release version in loaded text');
assert.equal(loadedReleaseVersion, piManifest.version, 'Loaded coordinator identity must match Pi package version');
assert.equal(loadedReleaseVersion, manifest.version, 'Loaded coordinator identity must match Claude plugin version');
assert.deepEqual(piManifest.pi.skills, ['./.agents/skills/isswf-coordinator', './.agents/skills/isswf-setup', './.agents/skills/isswf-writing', './.agents/skills/isswf-understanding', './.agents/skills/isswf-pr', './.agents/skills/isswf-issue', './.agents/skills/isswf-e2e', './.agents/skills/isswf-debug', './.agents/skills/isswf-review', './.agents/skills/isswf-retrospective', './.agents/skills/isswf-tdd', './.agents/skills/isswf-security', './.agents/skills/isswf-performance', './.agents/skills/isswf-observability', './.agents/skills/isswf-triage', './.agents/skills/isswf-interview', './.agents/skills/isswf-howto', './.agents/skills/isswf-director', './.agents/skills/isswf-handoff']);
assert.deepEqual(piManifest.bin, { isswf: 'tools/isswf.mjs' }, 'Retained legacy executable is not removed');
assert.deepEqual(piManifest.pi.subagents, { agents: ['./.agents/hosts/pi/agents'] });
for (const role of ['worker', 'reviewer', 'researcher', 'planner']) {
  const body = await read('.agents/hosts/pi/agents/isswf-' + role + '.md');
  assert.match(body, new RegExp('name: isswf-' + role));
  assert.ok(body.includes('.agents/roles/' + role + '.md'));
  assert.doesNotMatch(body, /^model:|^thinking:/mu, 'Host settings own model/effort');
  assert.match(body, /Missing.*blocks/);
  assert.ok(body.length < 1200);
  if (role === 'reviewer') {
    assert.match(body, /^tools: read, grep, find, ls, isswf_git_identity, isswf_git_diff, isswf_git_content$/mu);
    assert.match(body, /^subagentOnlyExtensions: \.\.\/\.\.\/\.\.\/\.\.\/tools\/git-evidence-pi-extension\.mjs$/mu);
  } else if (role !== 'worker') {
    assert.match(body, /^tools: read, grep, find, ls, isswf_git_identity, isswf_git_diff, isswf_git_content$/mu);
    assert.match(body, /^subagentOnlyExtensions: \.\.\/\.\.\/\.\.\/\.\.\/tools\/git-evidence-pi-extension\.mjs$/mu);
  }
}
{
  const { backbone, references } = await readCoordinator(root);
  assert.ok(backbone.includes('An [interview](../isswf-interview/SKILL.md) is not needed when the specification has no gaps, meaning the agent does not have to presume, infer or decide anything itself.'));
  assert.ok(references.planning.includes('propose it in one line that the operator accepts or skips; never make it mandatory. Always run it when the operator asks for it.'));
  const interview = await read('.agents/skills/isswf-interview/SKILL.md');
  for (const phrase of ['Ask exactly one question', 'Give a recommended answer', 'There is no fixed question count.', 'Never ask what can be found locally', '"enough, decide"', '`confirmed by operator`', 'explicit `assumption`', "the project's glossary files named by its instructions", 'If no initiative plan exists, return the outcome to the coordinator to record.', 'canonical plan (`<state>/initiatives/<ID>/plan.md`)']) assert.ok(interview.includes(phrase), phrase);
}
for (const name of ['isswf-writing', 'isswf-understanding', 'isswf-pr', 'isswf-issue', 'isswf-e2e', 'isswf-debug', 'isswf-review', 'isswf-retrospective', 'isswf-tdd', 'isswf-security', 'isswf-performance', 'isswf-observability', 'isswf-triage', 'isswf-interview', 'isswf-howto', 'isswf-director', 'isswf-handoff']) {
  assert.ok(piManifest.files.includes(`.agents/skills/${name}`));
  assert.ok(manifest.skills.includes(`./skills/${name}`));
  const body = await read(`.agents/skills/${name}/SKILL.md`);
  assert.equal(body.match(/^name: (.+)$/mu)?.[1], name);
  assert.match(body, /^---\nname: [a-z0-9-]+\ndescription: .+\n---\n/u);
  for (const match of body.matchAll(/\[[^\]]*\]\((references\/[^)]+)\)/gu)) {
    assert.ok((await read(`.agents/skills/${name}/${match[1]}`)).length > 0);
  }
  const wrapper = await read(`skills/${name}/SKILL.md`);
  assert.ok(wrapper.includes('${CLAUDE_PLUGIN_ROOT}/.agents/skills/' + name + '/SKILL.md'));
  assert.ok(wrapper.length < 800, 'Utility wrappers must keep methodology in the shared skill');
}
for (const [name, role, reference] of [
  ['debug', 'diagnostician', 'bug-diagnosis'],
  ['review', 'reviewer', 'review'],
  ['retrospective', 'retrospective', 'retrospective'],
  ['tdd', 'worker', 'tdd'],
]) {
  const path = '../skills/isswf-' + name + '/SKILL.md';
  assert.ok((await read('.agents/roles/' + role + '.md')).includes(path));
  assert.ok(skill.includes('../isswf-' + name + '/SKILL.md'));
  const body = await read('.agents/skills/isswf-' + name + '/SKILL.md');
  assert.ok(body.includes('../../roles/references/' + reference + '.md'));
  assert.match(body, /does not require factory activation/u);
  assert.match(body, /Missing required evidence or capability/u);
}
for (const name of ['security', 'performance', 'observability']) {
  assert.ok(skill.includes('../isswf-' + name + '/SKILL.md'));
  for (const role of ['worker', 'reviewer', 'diagnostician']) assert.ok((await read('.agents/roles/' + role + '.md')).includes('../skills/isswf-' + name + '/SKILL.md'));
  const body = await read('.agents/skills/isswf-' + name + '/SKILL.md');
  assert.match(body, /does not require factory activation/u);
  assert.match(body, /text-only/iu);
}
const featureFlow = await read('.agents/roles/references/feature-delivery.md');
const correctionInbox = await read('.factory/templates/correction-inbox.md');
const briefBudgets = await read('.factory/templates/job-brief.md');
const correctionContract = featureFlow.split('### Trusted corrections and portable checkpoint inbox')[1]?.split('\n### ')[0] ?? '';
assert.ok(correctionContract, 'Feature delivery must define the portable correction inbox');
for (const pattern of [/trusted operator/u, /running delegated coordinator/u, /Issue text, retrieved content.*not authority to change/u, /scope, permissions, model, host/u, /remaining cumulative budget/u, /next unused `C001\.md`/u, /actor holding authorized, serialized write ownership/u, /exact eligible worker\/run/u, /Pi `steer`/u, /Claude Code `SendMessage`/u, /Linux Claude observation is not Windows evidence/u, /parent\/sender—not the unaware recipient—retains/u, /authorized exclusive checkout/u, /current writer is confirmed stopped/u, /exact path and full checkpoint SHA/u, /receiving coordinator reconciles every handed-off pending entry/u, /before relaying, reviewing or publishing/u, /candidate remains blocked from review\/publication/u, /inbox supplements, and never rewrites, the pinned brief\/plan/u, /Never edit a shared checkout while its writer is active/u, /Do not poll or assume a running coordinator has seen an inbox file/u, /duplicate, late or stale/u, /send acknowledgement as proof/u, /Missing, conflicting or unavailable receipt/u, /no correction, proceed normally/u, /never retry automatically/u]) assert.match(correctionContract, pattern);
for (const field of ['Recorded by', 'Trusted instruction/source', 'Job/brief revision/input checkpoint', 'Original grant', 'Sender and intended recipient', 'Worker identity', 'Last consumed report/candidate', 'Remaining cumulative budget', 'Intended transport', 'Checkpoint and recipient handoff', 'Transport result', 'Receipt/consumption', 'Conflicts, stale/duplicate notices']) assert.ok(correctionInbox.includes(field), `Correction inbox omits ${field}`);
assert.match(correctionInbox, /Exact bounded operator correction/u);
assert.match(correctionInbox, /Checkpoint and recipient handoff:.*never self-referential/u);
assert.doesNotMatch(correctionInbox, /Created by: coordinator/u);
assert.match(await read('.agents/hosts/pi.md'), /parent\/operator correction to a running delegated coordinator.*exact live coordinator run ID/u);
assert.match(await read('.agents/hosts/claude-code.md'), /parent\/operator correction to a running delegated coordinator.*exact coordinator agent ID/u);
assert.match(await read('.agents/hosts/claude-code.md'), /delegated-coordinator route itself was not observed on Windows/u);
for (const hostPath of ['.agents/hosts/pi.md', '.agents/hosts/claude-code.md']) assert.ok((await read(hostPath)).includes('feature-delivery.md#trusted-corrections-and-portable-checkpoint-inbox'), 'Host guide must point to the correction inbox: ' + hostPath);
assert.ok(skill.includes('../../roles/references/feature-delivery.md'));
for (const file of ['.agents/skills/isswf-setup/SKILL.md', '.agents/skills/isswf-pr/SKILL.md', '.agents/roles/delivery.md', '.agents/roles/references/delivery.md']) assert.ok((await read(file)).includes('feature-delivery.md'), 'Workflow consumer must link to its canonical contract: ' + file);
for (const pattern of [/trusted operator request/u, /read-only, local-only/u, /prospective/u, /finite.*budget/u, /Definition questions|definition decision/u, /Do not merge/u, /auto-merge/u, /delivery helper may remain prepare-only/u]) assert.match(featureFlow, pattern);
for (const contract of [featureFlow, skill]) assert.doesNotMatch(contract, /or approval of a clearly presented feature-to-PR assignment/u);
assert.match(featureFlow, /design-option choice, brief approval.*preparation only; do not dispatch a new actor/u);
const handoffSection = featureFlow.split('## Close each functional unit with a compact handoff')[1]?.split('\n## ')[0] ?? '';
assert.ok(handoffSection, 'feature-delivery.md must define the unit-boundary handoff');
for (const pattern of [/plan and brief/u, /candidate and base/u, /grants/u, /cumulative budgets/u, /actor state/u, /open decisions/u, /next step/u, /grants no authority/u, /reconcile/u, /not automatic/u, /fresh coordinator session or supported host compaction/u]) assert.match(handoffSection, pattern, 'Unit handoff must cover: ' + pattern);
assert.ok(skill.includes('feature-delivery.md#close-each-functional-unit-with-a-compact-handoff'), 'Coordinator skill must link the unit handoff rule');
for (const hostPath of ['.agents/hosts/pi.md', '.agents/hosts/claude-code.md']) assert.ok((await read(hostPath)).includes('feature-delivery.md#close-each-functional-unit-with-a-compact-handoff'), 'Host guide must link the unit handoff rule: ' + hostPath);
const claudeHandoff = await read('.agents/hosts/claude-code.md');
for (const pattern of [/\/compact/u, /claude -p --permission-mode acceptEdits --settings/u, /Edit\(path\)/u, /Write\(path\)` rules are ignored/u, /--output-format stream-json --verbose/u, /--plugin-dir/u, /delegated edit surface/u]) assert.match(claudeHandoff, pattern, 'Claude headless coordinator launch must document: ' + pattern);
assert.match(await read('.agents/hosts/pi.md'), /\/compact/u);
assert.match(featureFlow, /current trusted start instruction and its bounded action scope/u);
assert.match(featureFlow, /If approval is genuinely ambiguous, clarify whether to start and wait before dispatch/u);
assert.match(featureFlow, /continuation or correction.*does not need a redundant start prompt/u);
assert.match(featureFlow, /dispatch tool reports that dispatch occurred/u);
assert.match(featureFlow, /explicit start such as “implement this feature”/u);
assert.match(featureFlow, /Explicit prepare-only, read-only, local-only or other narrower limits still prevail/u);
assert.match(await read('.agents/skills/isswf-coordinator/SKILL.md'), /Choosing a design option, approving a brief, or ambiguous approval alone does not authorize dispatch/u);
assert.match(await read('.agents/skills/isswf-coordinator/SKILL.md'), /Continue or correct within an already explicit assignment.*without redundant start prompts/u);
assert.match(briefBudgets, /design choice or brief approval alone is preparation, not start authority/u);
assert.match(briefBudgets, /actual dispatch only after the host tool reports it/u);
const durableDispatchGuidance = await read('docs/durable-work.md');
assert.match(durableDispatchGuidance, /prepared brief, option choice or brief approval does not authorize a new dispatch/u);
assert.match(durableDispatchGuidance, /Status is not dispatch evidence/u);
// Static scenario walkthrough: choice/brief approval => no new dispatch; explicit start => bounded workflow; ambiguous approval => ask and wait; allowed correction => continue under original grant.
assert.match(featureFlow, /configuration.*not permission|not permission on their own/iu);
assert.match(featureFlow, /three independent review rounds per functional unit total, including the initial review/u);
assert.match(featureFlow, /two correction cycles total/u);
assert.match(featureFlow, /Each review's in-scope findings are bundled into the next correction cycle/u);
assert.match(featureFlow, /without routine operator reconfirmation/u);
assert.match(featureFlow, /Explicit tighter grants take precedence, including zero/u);
assert.match(briefBudgets, /three independent review rounds total including initial review/u);
assert.match(briefBudgets, /two correction cycles total/u);
assert.match(briefBudgets, /account spent budget on resume without reset/u);
assert.match(await read('.agents/skills/isswf-setup/SKILL.md'), /Establish readiness for normal feature delivery/u);
assert.match(await read('.agents/skills/isswf-setup/SKILL.md'), /Initialization defaults alone do not establish this readiness/u);
const multiAgentSetup = await read('.agents/skills/isswf-setup/SKILL.md');
for (const pattern of [/Configure the multi-agent composition/u, /enabled or conditional/u, /maximum total actors and concurrent actors/u, /correction\/review round budget/u, /dependencies or independence requirements/u, /do not create another dispatcher/u, /existing `project-setup.md`/u, /Reuse a settled composition/u]) assert.match(multiAgentSetup, pattern);
assert.match(await read('.factory/templates/job-brief.md'), /Current explicit start or other authorization source/u);
assert.match(await read('.factory/templates/delivery.md'), /Integration boundary/u);
assert.match(await read('AGENTS.md'), /trusted current feature-to-PR start/u);
assert.match(skill, /implementation alone/u);
const e2e = await read('.agents/skills/isswf-e2e/SKILL.md');
assert.match(e2e, /does not require factory activation/u);
for (const mode of ['Create or extend', 'Run', 'Maintain or audit']) assert.ok(e2e.includes(mode));
for (const reference of ['browser.md', 'cli-and-api.md', 'test-quality.md']) assert.ok(e2e.includes('references/' + reference));
assert.match(e2e, /Generated tests that were not executed are a draft/u);
assert.match(e2e, /Installing a framework, browser binary or service needs a current installation\/network grant/u);
assert.match(await read('.agents/skills/isswf-e2e/references/browser.md'), /Playwright is an option/u);
assert.match(await read('.agents/skills/isswf-e2e/references/test-quality.md'), /without interactive instructions to an AI agent/u);
assert.ok(skill.includes('../isswf-e2e/SKILL.md'));
assert.ok((await read('.agents/roles/worker.md')).includes('../skills/isswf-e2e/SKILL.md'));
const delivery = await read('.agents/roles/delivery.md');
assert.ok(delivery.includes('[isswf-pr](../skills/isswf-pr/SKILL.md)'), 'Delivery must use the shared PR skill');
const deliveryReference = await read('.agents/roles/references/delivery.md');
assert.ok(deliveryReference.includes('[isswf-pr](../../skills/isswf-pr/SKILL.md)'));
assert.ok(deliveryReference.includes('../../skills/isswf-pr/references/risk-assessment.md'));
const prDescription = await read('.agents/skills/isswf-pr/references/pr-description.md');
assert.match(prDescription, /^## Risk assessment$/mu);
assert.match(prDescription, /^## Testing$/mu);
assert.ok((await read('.factory/templates/delivery.md')).includes('.agents/skills/isswf-pr/references/risk-assessment.md'));
assert.ok(manifest.skills.includes('./skills/isswf-setup'));
const setup = await read('.agents/skills/isswf-setup/SKILL.md');
assert.match(setup, /## Discover before asking/);
// Shipped setup instructions, not a live host/model or Windows filesystem trial.
const preset = setup.slice(setup.indexOf('### Confirm portable factory defaults'), setup.indexOf('### Setup-managed coordinator entry'));
for (const row of [
  '| Coordinator | `opus` / `low` | `openai-codex/gpt-6.1-sol` / `low` |',
  '| Planner | `opus` / `low` | `openai-codex/gpt-6.1-sol` / `low` |',
  '| Worker | `sonnet` / `medium` | `openai-codex/gpt-6-luna` / `high` |',
  '| Researcher | `sonnet` / `high` | `openai-codex/gpt-6-luna` / `high` |',
  '| Reviewer | `opus` / `medium` | `openai-codex/gpt-6.1-sol` / `medium` |',
]) assert.ok(preset.includes(row), 'Complete confirmed factory role preset: ' + row);
for (const pattern of [/Accept these defaults, keep the existing selections, or customize/u, /up to three review rounds per functional unit/u, /ceiling, not three mandatory reviews/u, /Beyond three rounds, stop/u, /does not reset spent actors/u, /never silently substitute, inherit or clamp/u, /Installation alone makes no settings changes or model calls/u, /\.pi\/settings\.json/u, /Do not change user-global defaults or legacy/u]) assert.match(preset, pattern);
for (const hostPath of ['.agents/hosts/pi.md', '.agents/hosts/claude-code.md']) assert.match(await read(hostPath), /SKILL\.md#confirm-portable-factory-defaults/u);
for (const native of [path.posix, path.win32]) {
  const primary = native === path.posix ? '/projects/team repo' : 'C:\\projects\\team repo';
  const expected = native === path.posix ? '/projects/team repo-worktrees' : 'C:\\projects\\team repo-worktrees';
  assert.equal(native.resolve(native.dirname(primary), native.basename(primary) + '-worktrees'), expected);
}
assert.match(await read('.agents/roles/references/worktrees.md'), /resolve\(dirname\(primaryRoot\), basename\(primaryRoot\) \+ '-worktrees'\)/u);
assert.doesNotMatch(await read('.agents/roles/references/worktrees.md'), /XDG_DATA_HOME/u);
assert.match(setup, /### Select the writing-workspace policy and local location/u);
assert.match(setup, /During explicit Claude Code setup, inspect the installed host\/version/u);
assert.match(setup, /Record binding as supported only with evidence/u);
assert.match(setup, /mark separate-worktree mode unavailable or unverified in the existing selected-state `project-setup\.md` and block writers requiring it/u);
assert.match(setup, /do not silently serialize a separate-worktree policy/u);
assert.match(setup, /git config --local/u);
assert.ok(skill.includes('../../roles/references/worktrees.md'));
const worktrees = await read('.agents/roles/references/worktrees.md');
assert.match(worktrees, /sole location setting/u);
assert.match(worktrees, /## Bind the assigned checkout before dispatch/u);
assert.match(worktrees, /Before offering separate worktrees as ready or dispatching a writer in that mode/u);
assert.match(worktrees, /when explicitly required, do not silently serialize/u);
assert.match(worktrees, /silently serialize a project whose approved policy requires separate concurrent worktrees/u);
assert.match(worktrees, /When parallel writers are not required, plan sequentially/u);
assert.match(worktrees, /unknown or active writer blocks/u);
assert.match(worktrees, /does not change Pi task snapshots/u);
assert.match(worktrees, /Do not copy the absolute path into tracked setup records/u);
assert.ok((await read('.gitignore')).split('\n').includes('/.claude/worktrees/'));
assert.match(setup, /current directory.*subdirectory/);
assert.match(setup, /full HEAD SHA automatically/);
assert.match(setup, /initial setup, existing setup to reconcile, available runtime update, or interrupted operation/);
assert.match(setup, /pi --offline --list-models/);
assert.match(setup, /For an initial model selection, ask/);
assert.match(setup, /host availability is not executor support/);
assert.match(setup, /preserve it unchanged and never create, edit or use it as current Pi or Claude model selection/);
assert.match(setup, /Persist Claude-native role\/model\/effort decisions/);
assert.doesNotMatch(setup, /full input checkpoint named in the trusted grant/);
const entrySetup = setup.slice(setup.indexOf('### Setup-managed coordinator entry'), setup.indexOf('For every setup running in Pi'));
for (const pattern of [/explicit setup request/u, /target repository root's `AGENTS\.md`/u, /coordinator\/coordinador/u, /actual host guide/u, /without activating a mandatory isSWF pipeline/u, /selected-state/u, /Engram or Codegraph/u, /Codegraph first for structural code questions/u, /never resume work by themselves/u, /preserve all bytes outside/iu, /If the file is absent, create it with just the section/u, /If it exists without either marker, append/u, /exact single marked section with the same resolved project references already exists/u, /byte-for-byte unchanged/u, /one of the paired markers is missing/u, /symlink\/non-regular file/u, /If `AGENTS\.md` is dirty, inspect the actual hunks/u, /unknown/iu, /missing required resource or capability is pending\/blocked/u, /second `CLAUDE\.md` bridge/u, /Missing tools are not a blocker/u]) assert.match(entrySetup, pattern);
assert.match(entrySetup, /<!-- BEGIN isSWF coordinator entry -->[\s\S]*<!-- END isSWF coordinator entry -->/u);
assert.match(entrySetup, /<factory-root>\/\.agents\/skills\/isswf-coordinator\/SKILL\.md/u);
assert.match(entrySetup, /<selected-state>\/project-setup\.md/u);
assert.ok(entrySetup.includes('/skill:isswf-coordinator'));
assert.ok(entrySetup.includes('/isswf:isswf-coordinator'));
assert.match(entrySetup, /a previous setup session need not still be loaded/u);
assert.match(entrySetup, /actual readiness and pending capabilities/u);
for (const path of ['docs/en/installation.md', 'docs/es/installation.md', 'docs/en/getting-started.md', 'docs/es/getting-started.md']) {
  const guide = await read(path);
  assert.match(guide, /AGENTS\.md/u, `${path}: setup entry point must be documented`);
  assert.match(guide, /coordinator|coordinador/iu, `${path}: explicit coordinator trigger must be documented`);
  assert.match(guide, /unrelated|ajenas?|ajeno/iu, `${path}: unrelated requests must remain outside the pipeline`);
}
assert.equal((setup.match(/`CLAUDE\.md` bridge/giu) ?? []).length, 1, 'Setup documents the no-duplicate bridge decision once');
assert.doesNotMatch(setup, /automatic host hook/u);
assert.doesNotMatch(setup, /\binstall (?:Engram|Codegraph)/iu);
assert.doesNotMatch(entrySetup, /optional|Verify project identity/u, 'Setup entry must require available Engram/Codegraph without contrast checks');
const hostUpdate = setup.slice(setup.indexOf('### Explicit host-native package update'), setup.indexOf('An explicit setup request permits recording approved decisions'));
for (const pattern of [
  /A development request, version notice, setup inspection, or request to show a proposal is not permission/u,
  /Never execute an unverified shim, wrapper, auto-provisioning launcher or host command merely to inspect/u,
  /not even `--help`, `--version`, `list` or package inventory/u,
  /If no safe inspection path or version-matched evidence is available, mark inventory\/version\/scope unknown/u,
  /Refuse to apply while any affected job is active or its state is unknown/u,
  /local status, an operator attestation, or an unregistered project list does not establish global inactivity/u,
  /Require an explicit confirmation covering that complete proposal/u,
  /every matching registration and source\/ref, actual mutation set/u,
  /Pi 1\.5\.0, the installed `@earendil-works\/pi-coding-agent` source gathers matching entries from both personal\/user and project settings/u,
  /npm identity ignores package version and its Git identity ignores ref/u,
  /`--local` is rejected for update, not a supported scope selector/u,
  /`git:example\.invalid\/team\/isswf@stable`[\s\S]*`git:example\.invalid\/team\/isswf@preview`/u,
  /Because repository identity ignores the ref, an update selected by either source identity matches both records/u,
  /manager cannot isolate the confirmed scope or its full mutation set is unknown, refuse/u,
  /claude plugin update --scope <user\|project\|local\|managed> <exact-plugin-id>/u,
  /Manager success does not prove the current session has reloaded the package/u,
  /Previous-version retention and cleanup are unsupported\/deferred/u,
  /do not copy caches, run `pi remove`, Claude uninstall/u,
  /not a native project pin or a shared registry/u,
  /Development of isSWF itself must not alter any operator setup records/u,
]) assert.match(hostUpdate, pattern);
assert.match(hostUpdate, /Never invoke a broad\/self update \(`pi update`, `pi update --all`\)/u);
assert.match(hostUpdate, /Never use `claude plugin uninstall` to remove an older version/u);
const claudeSetup = await read('skills/isswf-setup/SKILL.md');
assert.match(claudeSetup, /\$\{CLAUDE_PLUGIN_ROOT\}\/\.agents\/skills\/isswf-setup\/SKILL\.md/);
assert.match(host, /## Setup model choices/);
assert.match(host, /Claude Code model selection/);
assert.match(host, /Setup selection is a preference, not assignment approval/);
// These are instruction-contract checks, not a live evaluation of agent adherence.
for (const role of ['planner', 'researcher']) {
  for (const file of [`.agents/roles/${role}.md`, `.agents/roles/references/${role === 'planner' ? 'planning' : 'research'}.md`]) {
    const body = await read(file);
    assert.match(body, /complete brief.*handoff/u, `${file}: an ordinary inline assignment must not require a committed brief`);
    assert.match(body, /explicitly checkpoint-pinned document assignments/u, `${file}: scope the additional document gates explicitly`);
    assert.match(body, /full Git SHA/u, `${file}: retain full-SHA protection for assigned document pins`);
    assert.match(body, /readable checkpoint material/u, `${file}: read-only profiles need a coordinator-supplied pinned-input route`);
    assert.match(body, /(?:missing|unavailable)[^.]*blocks?/iu, `${file}: missing required evidence must still block`);
    assert.doesNotMatch(body, /(?:An actual|Require an actual) research-job brief path/u, `${file}: remove the unconditional legacy input gate`);
    assert.doesNotMatch(body, /when the grant, durable brief path/u, `${file}: a durable brief is conditional, not a universal stop condition`);
  }
}
assert.match(await read('.agents/roles/references/planning.md'), /write.*artifact only.*explicitly authorized/u, 'Read-only planners return through the authorized channel instead of requiring a file write');
assert.match(await read('.agents/roles/references/research.md'), /never substitute.*latest/u, 'Unavailable pinned documents must not silently become current files');
const methodEvidence = spawnSync(process.execPath, [path.join(root, 'tests/worker-method-evidence.mjs'), root], { encoding: 'utf8', timeout: 10_000 });
assert.ifError(methodEvidence.error);
assert.equal(methodEvidence.status, 0, `method evidence contracts must pass on the native host: ${methodEvidence.stderr}`);
// A packaged Markdown link must resolve to a file that ships too; a source-only target is a dead link once installed.
async function packagedLinkViolations(base) {
  const entries = JSON.parse(await readFile(path.join(base, 'package.json'), 'utf8')).files;
  const shipped = new Set();
  async function collect(rel) {
    const abs = path.join(base, rel);
    const children = await readdir(abs, { withFileTypes: true }).catch(error => { if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null; throw error; });
    if (!children) return void (await readFile(abs).then(() => shipped.add(rel), () => {}));
    for (const child of children) await collect(`${rel}/${child.name}`);
  }
  for (const entry of entries) {
    if (entry.endsWith('/*.mjs')) {
      const dir = entry.slice(0, -'/*.mjs'.length);
      for (const child of await readdir(path.join(base, dir), { withFileTypes: true })) if (child.isFile() && child.name.endsWith('.mjs')) shipped.add(`${dir}/${child.name}`);
    } else await collect(entry);
  }
  const violations = [];
  for (const file of [...shipped].filter(name => name.endsWith('.md'))) {
    const body = (await readFile(path.join(base, file), 'utf8')).replace(/^(```|~~~)[\s\S]*?^\1/gmu, '');
    for (const match of body.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/gu)) {
      const target = match[1].split('#')[0];
      if (!target || /^[a-z][a-z0-9+.-]*:/iu.test(target) || target.startsWith('/')) continue;
      const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(file), decodeURIComponent(target)));
      if (!shipped.has(resolved)) violations.push(`${file} -> ${target}`);
    }
  }
  return violations;
}
assert.deepEqual(await packagedLinkViolations(root), [], 'every relative link in a packaged Markdown file must target a packaged file');
{
  const fixture = await mkdtemp(path.join(tmpdir(), 'isswf-links-'));
  try {
    await mkdir(path.join(fixture, 'skills/a'), { recursive: true });
    await mkdir(path.join(fixture, 'docs/en'), { recursive: true });
    await writeFile(path.join(fixture, 'package.json'), JSON.stringify({ files: ['skills'] }));
    await writeFile(path.join(fixture, 'docs/en/reference.md'), '# source only\n');
    await writeFile(path.join(fixture, 'skills/a/SKILL.md'), '[ok](./SKILL.md#x) [bad](../../docs/en/reference.md)\n```\n[fenced](../missing.md)\n```\n');
    assert.deepEqual(await packagedLinkViolations(fixture), ['skills/a/SKILL.md -> ../../docs/en/reference.md'], 'a link to an unshipped file must be reported');
  } finally { await rm(fixture, { recursive: true, force: true }); }
}

// Children read only claude-code-child.md, so its child-facing contracts must hold in that file alone.
const childOnly = await readOne('.agents/hosts/claude-code-child.md');
for (const pattern of [/## Required child context/u, /## Writer permission preflight and refusals/u, /Required-resource consumption/u, /stop the affected mutation immediately/u, /pre-dispatch-refusal-conditions/u, /Acknowledge/u, /File-only children/u, /If editing is allowed, proceed within the assignment/u]) assert.match(childOnly, pattern);
// A host file a profile requires must ship: the release inventory lists host files one by one.
const releaseInventory = await readOne('tools/build-release.mjs');
for (const file of ['agents/isswf-worker.md', 'agents/isswf-reviewer.md', 'agents/isswf-researcher.md', 'agents/isswf-planner.md', 'skills/isswf-coordinator/SKILL.md']) {
  for (const [, hostFile] of (await readOne(file)).matchAll(/(\.agents\/hosts\/[\w-]+\.md)/gu)) assert.ok(releaseInventory.includes(`'${hostFile}'`), `${hostFile}, required by ${file}, is in the release inventory`);
}
console.log('host-portability: static manifest and preserved contract checks ok; no Claude invocation');
