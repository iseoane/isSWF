# I0139: Remove the temporary folders that killed runs leave

Type: enhancement

Integration: initiative-branch

## Decisions

- 2026-12-28: Origin and start of I0139 and I0140. The operator asked what was pending in `docs/es/future-actions.md`. The coordinator listed six proposals and recommended number 6, the cleanup of temporary folders at the close of an initiative, and then the data comparison of number 5, the model and effort of the worker by size and kind of job. The operator answered "Prepara la iniciativa 6 y la 5 y las vas a ejecutar en ese orden". That starts I0139 and then I0140, each up to the merge into `main` on green CI. It does not grant a release.
- 2026-12-28: the operator also said that proposal 1, the exam of the reviewer, is already done. The records agree: I0133 examined the reviewer with real cases and I0135 compared its references on new cases, with no false alarm on four clean ones. Only the habit remains, to repeat the exam when the methodology, the model or the effort of the reviewer changes. J001 corrects that paragraph in both languages.
- Coordinator 2026-12-28: a folder is recognized by its name and not by a list. The tools and tests of isSWF use about 140 prefixes, all of them `isswf` and a name before the six random characters of `mkdtemp`. Six letters can also be a word, as in `isswf-review-backup`, so the command asks for a lower case letter and for a capital after the first character. About one folder in ten has a random part without them and stays.
- Coordinator 2026-12-28: a folder is old when nothing in it changed for six hours. The longest default limit of a role is one hour. A close therefore leaves the folders of the last hours to the next one.
- Operator 2026-12-28: retrospective accepted. One retrospective covers I0139 and I0140 and runs when I0140 closes: "la retro haz una por todo cuando acabes la 140".

## J001

- Status: completed
- Size: S, one command with its tests and one step of the close; it deletes files, so it has an independent review
- Objective: Closing an initiative removes the old temporary folders of isSWF that nothing uses, and says what it did
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- One command removes the folders of the temporary directory that isSWF created, that are old and that no process uses, and lists what it removed, kept and could not remove.
- It never removes a folder of another program, of another user or with the evidence of a run or a review, and never what a link points to.
- The close procedure runs it, and it works on Linux and Windows and without a project.
- The proposal leaves the future actions, and the one about the exam of the reviewer says only what remains, in both languages.

### Evidence

- [A001](jobs/J001/A001.md) and [A002](jobs/J001/A002.md): the command, its test and the correction of the review.
- [V001](jobs/J001/V001.md) failed, because no CI job ran the test on Windows. [V002](jobs/J001/V002.md) passed at a74021618e6b5250fcedc2d23c8ef2efddeeae6c.
- Pull request #136, merged at 173ee06f942e4e2f27f7831130c80238a79e77cc with green CI (run 52250952897) at 9f446baa6a7d34f022d8e0b76fd45cd174b38f53, with the test on Linux and Windows.
