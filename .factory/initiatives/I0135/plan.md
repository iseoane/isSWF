# I0135: Improve the reviewer's references and measure the change

Type: maintenance

Integration: initiative-branch

## Decisions

- 2026-12-26: Origin of I0135. After the reviewer exam (I0133) the operator asked: "Puede ser mas problema de reviewer o sus referencias más que del modelo/esfuerzo?". The coordinator compared the reports with the references and found that three of the four cases with misses point to the instructions or to the reviewer's means. The operator answered "Ok" to preparing this initiative. That prepares the plan and starts no job and no review call.
- Coordinator 2026-12-26: what the reports show, for the design of J002.
  - C06: all six runs find the same defect in the same place. Only the severity changes. `review.md` asks for a demonstrated violation or a material risk, and does not say how to grade an instruction that the change leaves stale.
  - C04: every run misses it, and the reports state that no earlier detection is lost, which is false. No reference asks to compare what a changed pattern accepted before with what it accepts now.
  - C07: three runs state that a path with either slash is handled. The reviewer reads and cannot run code, and no reference asks it to trace one concrete input before it says so.
  - C08: one run reports a first failure in a sequence of steps and not the second one. The rule about variants covers inputs of a parser, not the steps of a sequence.
- Coordinator 2026-12-26: the rules come from these four cases, so an improvement on them alone proves little. J001 therefore prepares cases that no rule was written from, clean ones included.
- Operator 2026-12-26: start of I0135: "Arranca la iniciativa". The exam of J002 still waits for the operator's answer to its cases and number of reviews.
- Operator 2026-12-26: the 12 cases and 32 to 48 reviews with Opus at medium effort: "Ok".
- Operator 2026-12-26: after the comparison of J002 and before P1 is decided, a retrospective across initiatives: "Ok sería como una retro aplicada que abarca más de una inciativa no?". It groups by kind the defects that first reviews found since I0108, and says which ones the worker could have found before the handoff. It is analysis only and changes no rule.
- Coordinator 2026-12-26: the [retrospective](../../retrospectives/2026-12-26-first-reviews-i0108-i0134.md) finds that P1 as written reaches 15 to 22 of 52 defects. Question to the operator: replace P1 by two rules for the worker (probe the inputs of code that judges input; follow the steps that the change writes) and start I0136 with one small job, up to the merge into `main` on green CI?
- Operator 2026-12-26: answer to that question: "Ok". P1 is replaced by the two rules for the worker, which I0136 takes, and I0136 starts up to the merge into `main` on green CI, with no release.
- Coordinator 2026-12-26: retrospective skipped at close (no answer). The operator started I0136 before the offer was made, and can still ask for one.

## Proposals

- P1: a short check of the worker's own change before it hands off, with the same rules that J002 gives the reviewer and one canonical text for both. The worker can run code, so it can prove what the reviewer only reads. Since I0108 the first review failed 29 of 104 jobs of a worker and 8 of 25 done by the coordinator, and the worker's references ask for none of the four checks in full. It is a separate change, so that J002 measures one thing. The operator accepted recording it on 2026-12-26 ("Ok a la propuesta") and decides it with the result of J002. Accepted 2026-12-26 by the operator; I0136 J001 takes it as two rules for the worker instead of the check written here.

## J001

- Status: completed
- Size: S, records only and no review call
- Objective: A second set of cases, chosen before the references change, that shows whether a new rule helps outside the cases it came from
- Depends on: None
- Brief: [brief-r1.md](jobs/J001/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The set holds defective cases and clean ones that the exam of I0133 did not use, with their answers and the scoring rules of I0133 written before any review.
- Each clean case has a stronger sign than "passed and never fixed", because two of the three valid clean cases of I0133 held a real defect.
- The operator sees the cases and the number of reviews before any of them runs.

### Evidence

- [cases.md](cases.md): eight defective and four clean cases, checked again on Linux, with 32 to 48 reviews proposed for J002.
- Attempt [A001](jobs/J001/A001.md). The brief requires no independent review.

## J002

- Status: completed
- Size: M, a short change of instructions and its measurement
- Objective: The reviewer's references ask for the four checks that the exam showed missing, and the change stays only if the measurement supports it
- Depends on: J001
- Brief: [brief-r1.md](jobs/J002/brief-r1.md)
- Blocker: None.
- Next step: None.

### Acceptance

- The references state how to grade an instruction or guide that the change leaves stale, ask what a changed pattern, condition or message no longer accepts, ask for one traced input before a form is reported as handled, and ask to follow a sequence of steps past its first failure.
- Each rule has one canonical place and holds for a project of any kind, and the texts that a reviewer must read do not grow in total.
- The old and the new references run with the same model and effort on the new cases, and the new ones also on C04, C06, C07 and C08, with repetitions, because one run is not a stable measure.
- The result gives detections, underrated defects, false alarms and cost for both versions, and the change is merged only if it finds more without more false alarms.

### Evidence

- [results.md](results.md): over all runs of the new cases, the new references detect 9 of 10 defects and the old ones 6 of 10, with no false alarm in either.
- Reviews [V001](jobs/J002/V001.md) and [V002](jobs/J002/V002.md) pass. Pull request #125 merged as e56cee4f54b02d7fbf8fed8c8ba7e1f52761610e on green CI at 1090d89013c983d710352cef394331c8d7ad0512, on Linux and Windows.
- CI of `main` is green on Linux and Windows at the merge commit (run 51951278362) and at 8f6a70c737b20d0f995c263c1f6f3612a0ef05a1: [close-verification.json](close-verification.json).
