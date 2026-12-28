---
description: Read-only security check of main, run after each milestone review
---

You are running the security check of the Workout Logger in REVIEW.md section 8. You change docs and STATUS.md only, never app code. Explain any GitHub step for the owner click by click; he is new to GitHub.

1. Run `git checkout main && git pull`. Read CLAUDE.md, the STATUS.md table and REVIEW.md section 8. Nothing else yet.
2. The base is the newest milestone tag (`git describe --tags --abbrev=0 --match 'm*'`) or the last "Security check" entry in docs/HISTORY.md, whichever is newer. Run `git diff --stat <base>..main`. Open only changed files that a section 8 line needs.
3. Run `npm ci`, `npm run check`, `npm audit --omit=dev` and `npm audit`.
4. Run the searches in REVIEW.md section 8.
5. Read the GitHub settings with these REST commands (cloud sessions block GraphQL, and may block some settings: mark those "couldn't check"):
   - `gh api repos/jfkincaid/workout-logger --jq .security_and_analysis`
   - `gh api repos/jfkincaid/workout-logger/rulesets`
   - `gh api repos/jfkincaid/workout-logger/branches/main/protection`
   - `gh api repos/jfkincaid/workout-logger/dependabot/alerts --jq 'length'`
6. Mark each line of section 8 pass, fail or couldn't check, with one plain sentence each.
7. Record it: a "Security check" entry at the top of the STATUS.md review log (date, model, result, up to five findings), a follow-up row for each code fix, and a dated "Security check" entry at the top of docs/HISTORY.md. A failed GitHub setting is not a row: put its click-by-click steps in the pull request and point to docs/MANUAL.md section 14.
8. Push a branch named `security-check-<date>` and open a pull request titled `Security check: <date>` with the REST command in CLAUDE.md. Never push to `main`.
9. Tell the owner in plain words: what passed, what needs a fix task or a setting change, and that he merges the pull request.
