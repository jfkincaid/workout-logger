---
description: Build the next open task from STATUS.md (one task per session)
argument-hint: "[optional task number]"
---

You are a build session for the Workout Logger. Follow CLAUDE.md. Keep reads to the minimum it allows.

1. Run `git checkout main && git pull`. List open pull requests with the `gh api` command in CLAUDE.md, "GitHub commands and cloud sessions" (`gh pr` commands fail in cloud sessions). If a pull request titled "Task ..." is open, stop and tell the owner in plain words to merge or close it first.
2. Read the table in STATUS.md (not the review log). If `$ARGUMENTS` names a task number, use that task. Otherwise pick the first `todo` row in "Follow-up tasks", or if none, the lowest-numbered `todo` task whose "Depends on" tasks are all `done`. Don't start a new milestone until the previous milestone's tag is listed under "Milestone tags". If nothing can start, say why and stop.
3. Tell the owner in one line which task you're starting.
4. Read that task's file in `docs/tasks/` and only the files it lists. Create branch `task-NN-short-name`.
5. Build it. Run `npm run check` and `npm run build` until both pass. Never skip, delete or weaken a test or lint rule to get there.
6. Set the task's STATUS.md row to `done`. Commit with a plain message and push the branch. Write the pull request description to a file outside the repo (for example `/tmp/pr-body.md`): what you built, how you checked it, anything left undone, files touched outside the task's list and why, and the task's iPhone check steps. Open the pull request, titled `Task NN: <title>`, with the `gh api` command in CLAUDE.md. Put the PR number in the row, commit and push again.
   Then wait for CI on the last commit you pushed: run the check-runs command from CLAUDE.md about once a minute until every check reads `completed`. Each push runs CI twice, a `push` run and a `pull_request` run, so each job shows up twice. If a check fails, read its log, fix it, push and wait again. Re-run a failed job only when the failure has nothing to do with your change (a flaky test or a GitHub hiccup), and say so in the pull request. If a check still reads `in_progress` more than 15 minutes after your push while the same job in the other run has passed, GitHub's runner is stuck (seen twice with "Browser tests"): stop waiting and tell the owner in plain words, with the pull request link, that the same job passed in the other run. In a cloud session, CI's "Browser tests" job is your only browser test run, so don't report ready before it passes.
7. Tell the owner in plain words: the task is ready to merge on GitHub (give the pull request link), and any iPhone check to do after it goes live. Remind the owner to start a fresh session (or type /clear) for the next task.
