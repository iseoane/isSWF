# Job brief J009 / r1

## Identity and authorization

- Source: J003 report option B' ([research-report.md](../J003/research-report.md)); operator 2026-12-07 ("tienes autorizacion para el j009": the live model calls are authorized).
- Authorization: started; evidence-only job, no code change expected. A defect found becomes an issue draft with evidence; a fix needs its own job. Risk LOW (isolated scratch project and state).
- Target base: `initiative/I0076` with J004, J006 and J008 integrated; checkpoint is the main commit that starts this job.

## Objective

See the J009 entry and acceptance in [plan.md](../../plan.md).

## Scope

- In: on Linux, for each host (`claude`, `pi`), run the B' flow once against a real child coordinator, using the `initiative/I0076` code:
  1. `isswf-director launch` into a scratch Git project with an isSWF state directory, with a task that needs one operator decision, so the child ends its turn with numbered questions.
  2. `isswf-director status` shows the run finished with its questions; the director pane reader marks it waiting for the operator.
  3. `isswf-director continue --run <id> --answers-file <file> --grant-file <file>` resumes the same session with the paired answers.
  4. Observe from the streams that the session id is the same and that the child used the answers.
- Isolation: `ISSWF_INVENTORY` and `ISSWF_DIRECTOR_STATE` point to scratch paths; the real inventory and director state are not touched. Claude runs carry `--max-turns` and `--max-budget-usd` ceilings.
- Out: Windows runs (I0088 J002); code changes; the child loading the isSWF plugin from the source checkout, which the director does not configure (record what the child had).

## Checks

- The observed stream lines (session ids, terminal events, the pairing in the resumed prompt) and the `status` output per host, in the attempt record; record wall-clock times and costs reported by the streams.
