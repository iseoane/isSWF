# I0130: Record check, consumer names and binary files in the review

Type: bug

Integration: initiative-branch

## Decisions

- 2026-12-25: Origin and start of I0130. The operator asked for a triage of the open issues ("haz triage que tenemos issues") and then asked how each one would be solved. The coordinator told a solution for #113, #116 and #117. The operator asked for a generic way for #116 ("116 pero eso me obliga a integrar lenguajes.. ¿no hay otra forma mas generica? las demas ok"), asked to do all of them together ("quiero que los ataques todos de una") and, with the new solution of #116 and the order in view, answered "ok, pues adelante con todo coordinador". This starts the three jobs and approves the change of the dispatch guard in J003.
- Coordinator 2026-12-25: One job for each issue, in the order #113, #116, #117. J002 and J003 change the same two files, so J003 starts from the integrated J002.
- Coordinator 2026-12-25: Generic names for #116. No list of keywords for each language. A word that is in a large part of the files with the same extension is a word of the language. Measured on 84 Kotlin, 122 JavaScript, 400 Python, 400 Ruby and 400 C header files: the words that this drops are the keywords of each language, and the sampled declarations kept their names. The present expression stays first, because the measure also drops a name that many files of a project declare.
- Coordinator 2026-12-25: J002 learns the words of a language in another way. The entry above measured how many files hold a word. That measure also drops a name that many files declare, and it learns nothing in a project with few files. New signal: a word that stands before another word in two or more different unindented lines is a word of the language. Measured on Kotlin (88 files), JavaScript (122), Python (200) and C headers (200): no name that is right today changed, and the Kotlin names that are wrong today became right. The words that the present expression already knows count as learned from the start. The condition of the operator holds: no list for each language.
- Coordinator 2026-12-25: J002 asks for two different words after a word, not for two different lines. `class Base extends A` and `class Base extends B` are two lines, and they would make `Base` a word of the language.
- Coordinator 2026-12-25: Question to the operator: when a known name is in doubt in J002, does the tool give no name and report the file, or give the likely name with the report? Evidence: V003 (F7). `const char *name_of(int id) {` gives `char` with a report, and `const std::string kName` gives `std` without one. The rule that keeps `Status` in a Go type change is the one that keeps `char` in C. Option 1, recommended: no name, and the file is reported; `Status` is then only reported. In a trial copy, 0 of 2,324 sampled lines of JavaScript, Python and C headers changed their answer. Option 2: keep the present behavior and write it as a limit. Option 1 needs one more correction and one more review round than the budget has.
- 2026-12-25: The operator answered the question above, and two older ones asked with it, with "Si arregla" and then "Y ok". The coordinator read it as yes to its three recommendations and said so. For J002 this is option 1, with one more correction (A004) and one more review (V004) than the brief grants. A name that is in doubt is reported and not searched, so the acceptance about the names that are right today has that exception.
- 2026-12-25: J002 one extra review round: the operator chose option 1 for a name in doubt, with one more correction and this review (V004).
- 2026-12-25: J004 added to I0130, by the same answer: a run started with `--follow-up` records the run whose questions it answers. It comes from the review V001 (F5) of I0129 J007. It runs after J003.
- Coordinator 2026-12-25: Question to the operator: J002 needs one more correction and one more review round, does it get them? Evidence: V004 fails with F9. `const unsigned char table[256] = {` gives `unsigned` as the name and does not report the file, because the words behind `unsigned` are words of the language too. The coordinator confirmed it by running it. Option 1, recommended: every learned word with another word behind it is in doubt. It is one condition. In a trial copy it reports three of the four lines tried, and 0 of 1,677 sampled lines of JavaScript, Python and C headers changed their answer. A word that the project puts before only one other word still gives a wrong name; the guides already name that limit. If the next review finds only another rare form, it is written as a limit and the job is integrated. Option 2: accept F9 as a limit and integrate J002 as it is.
- Coordinator 2026-12-25: J004 runs before J003, against the entry that puts it after. J002 waits for the operator, J003 needs J002, and J004 touches none of their code. J002 merges the new tip of the initiative branch before its next review.
- Coordinator 2026-12-25: J004 uses the field `resumedFrom` that `continue` writes, because both panes read it already. `status` never marks a run as waiting, so there it shows the link: `status` and `list` give `resumedFrom` for a run that has it. The director skill says that they do, and today they do not.
- 2026-12-25: The operator answered "En la misma y todo aprobado" to the question about F9 and to the two proposals of the I0129 retrospective. J002 takes option 1, with one more correction (A005) and one more review (V005). If V005 finds only another rare form, it is written as a limit and J002 is integrated without a new question.
- 2026-12-25: J002 one extra review round: the operator granted the correction of F9 of V004 and this review (V005).
- 2026-12-25: J005 added to I0130, by the same answer: P1 and P2 of the I0129 retrospective (`.factory/retrospectives/2026-12-25-i0129.md`). The operator chose this initiative and not another one. The coordinator puts both in one job, as with the two proposals of I0128. It runs last.
- Operator 2026-12-25: retrospective accepted.

## Proposals

None.

## J001

- Status: completed
- Size: S, one default of one command and one line of another
- Objective: The record check judges a record that is not in Git yet with the rules for new records, and says what it compared with
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- Without `--base`, a record that is not in `HEAD` is checked with the rules for new records, and one that is there keeps the rules for existing records.
- The output names the base that it used. When there is none, it names the rules that it did not check.
- `isswf-record-new create` names the rules that its empty record has not passed yet.
- The guides in both languages describe it.

### Evidence

- V002 pass at 99f92473067b6dbd4c9ba7b4650191a573d4c901; job tier passed at f84a6cccf6f92a59ff74672ef4d9264ec23f729e
- merge risk: medium (V002)

## J002

- Status: completed
- Size: M, a new rule that must hold in many languages, with a bounded read of the candidate
- Objective: The consumer list of a review searches the names that a change declares, in any language, and never a word of the language
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The six declarations of issue #116 give `LIMIT`, `timeout`, `Parser`, `Item`, `render` and `Mode`, and no keyword.
- Declarations of Kotlin, Java, Go, Rust, Python, Ruby and C give their names with no list of keywords for a language.
- The names that are right today do not change, unless the name is in doubt: then the file is reported.
- When a changed code file gives no name, or the name is in doubt, the reviewer is told which file.
- The guides in both languages describe it, with its limits.

### Evidence

- Review V005 pass; job tier exit 0 at 9b4798cd14ecac70842919ba24cf774c699dfebb; handoff and foreign-project tests exit 0
- merge risk: medium (V005)

## J003

- Status: completed
- Size: M, the diff that the dispatch guard compares, on both hosts
- Objective: The diff of a review holds no binary contents, and the reviewer receives the list of the changed binary files
- Depends on: J002
- Brief: [brief-r1.md](jobs/J003/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A change with several images gives a patch without their contents, and only text counts for the limits.
- The handoff lists each changed binary file with its path, status, size and blob.
- A changed image after the review is still found by the digest.
- The guard refuses a handoff that was prepared with the old arguments, and says to prepare it again.
- The guides in both languages describe it.

### Evidence

- Reviews V001 and V002 pass; job tier exit 0 at 8662355c6844367436b68f05e06244bf0d9ec616; the operator started the initiative, which covers the host guide
- merge risk: high (V002)

## J004

- Status: completed
- Size: S, one link in the record of a run and its readers
- Objective: A run that answers the questions of an earlier run records that link, so the earlier run stops asking for the operator
- Depends on: None
- Brief: [brief-r1.md](jobs/J004/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- A run started with `--follow-up` records the run whose questions it answers, as `continue` does.
- The panes and `status` no longer show the earlier run as waiting for the operator.
- It works for a project of another kind, on both hosts, with tests.
- The guides in both languages agree with it.

### Evidence

- Reviews V001 and V002 pass; job tier exit 0 at fbd1ebfd27fa2ae2fce722abd9788c7cbc594846; director and foreign-project tests exit 0
- merge risk: low (V002)

## J005

- Status: completed
- Size: S, the messages of one read tool and one rule of the brief
- Objective: A reviewer learns the size limit of the bound read tool before it loses a call, and a brief names the texts that quote what it changes
- Depends on: J003
- Brief: [brief-r1.md](jobs/J005/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The description of the bound `content` tool states its limit, and a refusal over the limit says how to read the file in parts.
- The impact map of a brief includes the guides and instructions that quote what the job changes.
- It works for a project of another kind, with tests for the tool.
- The guides in both languages agree with it.

### Evidence

- Reviews V001, V002 and V003 pass. The full check passed at 0142afcb1dd9b0651a5971d50b7d01278071be19 (94 of 94).
- Pull request #120 merged as bab7e15f1efcb626c69a603a618c4f190a9f93b5, with green CI on Linux and Windows at 6ec5d34679d9b5b9d3928c735fbc32fd1f5e5ba8 (run 51814155062).
- merge risk: high (V003)
