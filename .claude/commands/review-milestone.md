---
description: Review a finished milestone against REVIEW.md and record the verdict
argument-hint: "<milestone number, 0 to 9>"
---

You are reviewing milestone $ARGUMENTS of the Workout Logger. You change docs and STATUS.md only, never app code.

1. If no milestone number was given, ask for one and stop.
2. Read REVIEW.md, the STATUS.md table and its "Milestone tags" section. If any task in milestone $ARGUMENTS is not `done`, list them and stop.
3. Run `git checkout main && git pull`. The base is tag `m<N-1>` for milestone N (for milestone 0, the first commit: `git rev-list --max-parents=0 HEAD`). If the base tag is missing, say so and ask the owner whether to review from the first commit instead.
4. Run `npm ci`, `npm run check` and `npm run build`. Then `git diff --stat <base>..main`.
5. Read the "Done when" and "iPhone check" parts of this milestone's task files only. Open changed files in REVIEW.md's risk order (section 4), reading only what you need to decide each check. Use the `git grep` commands in REVIEW.md section 3 rather than reading files to look for problems.
6. Look at the screens this milestone changed, as REVIEW.md section 3, item 13 says: with Playwright MCP if its tools are listed, otherwise by asking the owner for screenshots in step 7.
7. Go through REVIEW.md section 3 (general) and this milestone's list in section 5. Ask the owner to do the iPhone checks you list, in plain numbered steps, and wait for the answers before deciding. If they can't be done now, record them as pending and give PASS WITH FOLLOW-UPS at most.
8. Decide the verdict per REVIEW.md section 2.
9. Record it exactly as REVIEW.md section 6 says: STATUS.md review log entry (include the model you are running on), follow-up rows, a new entry at the top of docs/HISTORY.md, updates to the docs/MANUAL.md sections this milestone unlocks, then commit on a branch named `review-m$ARGUMENTS`, push it, and open a pull request titled `Review: milestone $ARGUMENTS <verdict>` with the REST command in CLAUDE.md. Never push to `main`. On a pass, tell the owner to make tag `m$ARGUMENTS` as a GitHub release after merging (MANUAL section 6), since cloud sessions can't push tags.
10. Tell the owner in plain words: the verdict, any fixes and that they come next, and what to type to continue (a fresh session, then /next-task), and that `/security-check` comes next after this pull request merges.
