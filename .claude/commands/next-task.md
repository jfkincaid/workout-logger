---
description: Build the next open task from STATUS.md (one task per session)
argument-hint: "[optional task number]"
---

You are a build session for the Workout Logger. Follow CLAUDE.md. Keep reads to the minimum it allows.

1. Run `git checkout main && git pull`. Run `gh pr list --state open`. If a pull request titled "Task ..." is open, stop and tell the owner in plain words to merge or close it first.
2. Read the table in STATUS.md (not the review log). If `$ARGUMENTS` names a task number, use that task. Otherwise pick the first `todo` row in "Follow-up tasks", or if none, the lowest-numbered `todo` task whose "Depends on" tasks are all `done`. Don't start a new milestone until the previous milestone's tag is listed under "Milestone tags". If nothing can start, say why and stop.
3. Tell the owner in one line which task you're starting.
4. Read that task's file in `docs/tasks/` and only the files it lists. Create branch `task-NN-short-name`.
5. Build it. Run `npm run check` and `npm run build` until both pass. Never skip, delete or weaken a test or lint rule to get there.
6. Set the task's STATUS.md row to `done`. Commit with a plain message, push the branch, and open a pull request titled `Task NN: <title>` with: what you built, how you checked it, anything left undone, files touched outside the task's list and why, and the task's iPhone check steps. Put the PR number in the row, commit and push again. Then wait for the pull request's CI checks (`gh pr checks <number> --watch`); if one fails, fix it, push, and wait again.
7. Tell the owner in plain words: the task is ready to merge on GitHub (give the pull request link), and any iPhone check to do after it goes live. Remind the owner to start a fresh session (or type /clear) for the next task.
