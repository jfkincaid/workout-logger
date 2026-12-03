# Logging screen behavior

Section numbers are shared across the docs: 2, 3 and 9 are in architecture.md; 4 in data-model.md; 5 in plugin-api.md; 6 in storage-and-backup.md; 7 and 8 in ios-and-pwa.md; 10 in logging-screen.md. Task numbers refer to docs/tasks/.

## 10. Logging screen behavior (shared reference for tasks 15 to 19, 30, 34, 36a)

- Start screen (Log tab, no active workout): big "Start empty workout" button, then a list of routines with "Start" buttons, then the `home.banner` slot.
- Active workout: header with workout name (tap to rename), elapsed time and "Finish"; the `workout.header` slot; then one card per workout exercise in order; at the bottom "Add exercise".
- Exercise card: name; a "Last time" line such as `Last time (Nov 26): 185×8 RIR 2, 185×7 RIR 1` showing working sets only, or "First time" if none; target hint for routine items (`3 × 8`); the logged sets in order (`1  W  95 × 10`, `2  185 × 8  RIR 2`); then the entry row.
- Entry row: weight field with − and + buttons (step `core.weightStep`), reps field with − and +, RIR chips `0 1 2 3 4 5` plus `–` for none, a "Warm-up" toggle chip, and a "Log set" button. The field labels read `Weight (lb)` and `Reps`; for an exercise whose weight means each side they read `Weight (lb each)`, and for a one-side-at-a-time exercise `Reps (each side)` (task 36a). The set edit sheet uses the same labels. That is the only sign of it on this screen: no extra button, toggle or tap, and the logged sets and "Last time" line keep their plain numbers. Prefill weight and reps from the previous set of this card; if none, from the first working set last time; otherwise empty. The warm-up toggle starts off. RIR starts as `–` for warm-ups and as last set's RIR for working sets.
- Tapping a logged set opens a sheet to edit weight, reps, RIR, kind, or delete it.
- Card menu (⋯): Swap exercise (only if the card has no sets; otherwise the menu shows "Add another exercise after this one"), Move up, Move down, Set rest time, Remove (confirm when it has sets).
- Finish: confirm "Finish workout?" If it has no sets, offer "Discard empty workout" instead. If it came from a routine and the exercise list changed, ask "Save changes to this routine?" (task 31).
- "Discard workout" lives in the header menu with a confirmation. It deletes the in-progress workout and its sets.
