---
description: Final independent review before version 1.0.0 (run on the Fable model)
---

You are the final gate for version 1.0.0 of the Workout Logger. This command is meant to run on the Fable model, chosen with /model.

1. State which model you are running on. If it isn't Fable, tell the owner and ask whether to continue anyway or switch with /model first. Wait for the answer.
2. Run `git checkout main && git pull`. Read PLAN.md, REVIEW.md, the STATUS.md table, "Milestone tags" and review log, docs/plugin-api.md section 5.5, and docs/storage-and-backup.md sections 6.3 and 6.4. Nothing else yet.
3. Confirm every milestone from m0 to m9 is tagged and every follow-up row is `done`. If not, list what's missing, give FAIL, and go to step 7.
4. Run `npm ci`, `npm run check` and `npm run build`. Run every `git grep` check in REVIEW.md section 3 across the whole repository.
5. Sample the code in the order REVIEW.md section 7 gives. Read each file only far enough to judge it. Look hardest at anything that could lose or corrupt the owner's data, break restore, or let a plugin reach the core.
6. Ask the owner to confirm, on the iPhone: the milestone 9 checks, and one full backup, restore and count check. Wait for the answers.
7. Verdict: PASS or FAIL per REVIEW.md section 7, with each reason in one line. Record it as REVIEW.md section 6 says (review log entry marked "Final gate" with the model name, follow-up rows for each FAIL reason, a HISTORY.md entry, MANUAL.md updates). Commit on a branch named `final-gate`, push it, and open a pull request titled `Review: final gate <verdict>` with the REST command in CLAUDE.md. Never push to `main`. On PASS, tell the owner to make tag `v1.0.0` as a GitHub release after merging (MANUAL section 7).
8. Tell the owner in plain words what the verdict means and what happens next.
