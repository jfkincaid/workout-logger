# Fix 26a: Stop CSV text from running as a spreadsheet formula

Follow-up from the security review (Joel, 2026-12-28, "Write the plan"). Excel, Numbers and Google Sheets treat a cell that starts with `=`, `+`, `-` or `@` as a formula. An exercise name, workout name or note from someone else's backup could start that way and show a misleading link or, in older Excel, ask to run something. The usual fix (OWASP's advice on CSV injection) is to put an apostrophe in front of such text, so the spreadsheet shows it as text.
Depends on: 41b (each must show `done` in STATUS.md).

CSV only. No data change, no new npm packages.

## Read first, and only these

- `src/plugins/backup/csv.ts`
- `src/plugins/backup/csv.test.ts`
- `src/app/help/helpContent.ts`: the `csv` section, and `README.md`: the CSV part of the User guide

## Build

1. In `csvField`, when `value` is a **string** that starts with `=`, `+`, `-`, `@`, a tab or a carriage return, put `'` in front before the existing quoting. Numbers are passed as numbers today (weight, incline, distance and the rest), so a negative incline stays `-2`. Don't change how numbers or empty values are written.
2. **Help and README**, the CSV list, in both: add "A name or note that starts with =, +, - or @ gets a ' in front, so spreadsheets show it as text." README's longer CSV notes say the same once.

## Files to touch

`src/plugins/backup/csv.ts`, `src/plugins/backup/csv.test.ts`, `src/app/help/helpContent.ts`, `README.md`, your STATUS.md row.

## Done when

New tests in `csv.test.ts`:

- `csvField('=HYPERLINK("x")')` gives `"'=HYPERLINK(""x"")"`; `'+1'`, `'-5 lb'` and `'@me'` each get a `'` in front; `'Bench Press'` is unchanged.
- `csvField(-2)` gives `-2`, and `csvField(null)` gives an empty field.
- A sets CSV built from a workout whose exercise is named `=1+1` has `'=1+1` in the exercise column, and every other column is as before.

And no test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. **More**, then **Library**, create a custom exercise named `-test` (any type), log one set with it, and finish the workout.
2. **More**, then **Backup & export**, then **Export sets (CSV)**. Open the file in Numbers or Google Sheets: the exercise cell reads `'-test` or `-test`, not an error.
3. Delete that workout and archive the exercise if you like.
