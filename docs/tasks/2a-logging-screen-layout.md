# Fix 2a: Logging screen layout

Follow-up to milestone 2, found on Joel's iPhone on 2026-12-01 after the review.
Depends on: nothing new (tasks 15 to 19, 16a and 18a are done). Styling and small markup changes only.

## The problem

The active workout screen's parts have class names but no CSS, so they run together on the phone:

- Logged sets: the set number is glued to the weight (set 1 at `10 × 5` reads `110 × 5`), the `<ol>` adds its own `1.` in front, and `5RIR 4` has no space. The intended look (section 10) is `1  W  95 × 10` and `2  185 × 8  RIR 2`.
- Entry row: the weight and reps steppers have no visible labels and sit tight on top of each other; the RIR chips have no visible label.
- Card head: the exercise menu button `⋯` sits alone on its own line under the name, and the "First time" / "Last time (…)" line looks like a heading for the sets.
- Cards have no edges, so one exercise runs into the next.

Saved data is fine; this is only how the screen looks.

## Read first, and only these

- `docs/logging-screen.md` (all of it)
- `docs/ios-and-pwa.md`: section 7, the iOS input notes
- `src/app/components/ExerciseCard.tsx` (lines 1 to 120 are enough)
- `src/app/components/SetList.tsx`
- `src/app/components/SetEntryRow.tsx`
- `src/app/components/SetEditSheet.tsx`
- `src/app/components/SetEntry.test.tsx`
- `src/ui/styles/tokens.css`
- `src/ui/styles/components.css`

Open other files only if a check fails, and name them in the pull request.

## Build

Put all new CSS in a "Logging screen" section at the end of `src/ui/styles/components.css` (App.tsx already loads it, so no new import). Use only the tokens in `tokens.css` for colors, spacing, sizes and radius: no hex or rgb values, so light and dark themes both work.

1. **Cards.** `.card`: surface background, 1 px border, `--radius` corners, `--space-3` or `--space-4` padding, and a gap between cards. Inner parts spaced with gaps, not default margins.
2. **Card head.** `.card__head`: one flex row, the name on the left (`h3` with no default margin, takes the free space, may wrap) and the `⋯` button on the right, centered vertically.
3. **Last-time line.** `.card__last`: directly under the head, no default margins, `--font-size-small`, `--color-muted`. It must read as a note, not a heading. Keep the text that `lastTimeText` makes (its tests stay as they are).
4. **Set list.** `.set-list`: no list numbering (`list-style: none`, no padding), keep the `<ol>`. Each `.set-list__btn` is one full-width row at least `--tap` tall, with no pill or chip look (a thin divider between rows is fine). Lay the parts out in fixed columns so rows line up: number (muted), warm-up badge (`W` in a small bordered or muted badge; empty space when working), `weight × reps` (body size, `font-variant-numeric: tabular-nums`), then `RIR n` (muted, at the right end). Give the `weight × reps` span the class `set-list__load`.
5. **Real spaces in the set row.** In `SetList.tsx`, put a space character (`{' '}`) between each span, so the row's text reads `1 W 95 × 10` or `2 185 × 8 RIR 2` even with no CSS. Keep the button's `aria-label` `Edit set N` as it is (other tests use it).
6. **Entry row labels.** In `SetEntryRow.tsx`, show a small muted label above each stepper: `Weight (lb)` and `Reps`. Show `RIR` (or `RIR (reps in reserve)`) above the RIR chips. These labels are visual only: mark them `aria-hidden="true"`, since the inputs and the chip group already have accessible names. Don't change `NumberField` itself.
7. **Entry row layout.** `.set-entry__fields`: weight and reps side by side as two equal columns (CSS grid `1fr 1fr` with a gap); let the input shrink so both fit (for example `flex: 1; min-width: 0; width: auto` on `.set-entry .number-field input`, and the field `display: flex`). `.set-entry__chips`: one line of seven chips with a small gap. `.set-entry__actions`: the Warm-up chip, then "Log set" taking the rest of the width, with a gap between them.
8. **Tap targets.** Inside `.set-entry` and the edit sheet, chips are at least `--tap` (44 px) tall and wide. Seven 44 px chips and their gaps must fit inside a 375 px wide screen with the screen's padding; shrink the gap, never the chips.
9. **Edit sheet.** In `SetEditSheet.tsx`, wrap its fields in the same `set-entry__fields` layout and add the same visual labels (`Weight (lb)`, `Reps`, `RIR`), so the sheet matches the card.
10. **Inputs.** Number inputs keep a font size of at least 16 px (iOS zooms in below that).

## Files to touch

`src/ui/styles/components.css`, `src/app/components/SetList.tsx`, `src/app/components/SetEntryRow.tsx`, `src/app/components/SetEditSheet.tsx`, `src/app/components/ExerciseCard.tsx` (only if the head or last-time markup needs a class), `src/app/components/SetEntry.test.tsx`. No new npm packages. Nothing in `src/core`, `src/storage` or `src/plugins` changes.

## Done when

- New tests in `SetEntry.test.tsx`:
  - after logging a working set (185, 8, RIR 2) as set 2, the row's text with whitespace collapsed is exactly `2 185 × 8 RIR 2`;
  - a warm-up set (95, 10) logged first reads `1 W 95 × 10`;
  - the entry row shows the visible text `Weight (lb)`, `Reps` and `RIR`.
- All existing tests pass unchanged (update a test only if its text query must change, and say which in the pull request; never weaken one).
- The new CSS uses only token variables for colors.
- `npm run check` and `npm run build` pass.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

Open the app from the home screen icon (pull down to refresh once if the old look shows). Start a workout, add two exercises, and log a warm-up set and two working sets with RIR on the first one. Check, in dark mode and again in light mode (iPhone Settings, Display & Brightness):

1. Each set is one row like `1  W  95 × 10` and `2  185 × 8  RIR 2`, with no extra `1.` in front and a gap before `RIR`.
2. The exercise name and the `⋯` button are on one line; the "First time" or "Last time" line under it is small and grey.
3. `Weight (lb)`, `Reps` and `RIR` labels show above their controls, and the weight and reps boxes sit side by side.
4. Each exercise sits in its own box, separate from the next.
5. Nothing scrolls sideways, tapping a number box doesn't zoom in, and tapping a set still opens the edit sheet, which has the same labels.
