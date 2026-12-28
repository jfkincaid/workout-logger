# Fix 40a: "Security and privacy" in Help and the README

Follow-up from the security review (Joel, 2026-12-28, "Write the plan"). Some risks can't be fixed in code: the app has no lock of its own, backup and CSV files are plain readable files, anyone can copy this open-source app and host a look-alike at another address, and a backup from someone else replaces your data. Users should hear about these in plain words.
Depends on: 41b, 25a (each must show `done` in STATUS.md).

Text only. No app logic, no new npm packages.

## Read first, and only these

- `src/app/help/helpContent.ts`
- `src/app/help/Help.test.tsx`
- `README.md`: the "User guide" and "Privacy" sections

## Build

1. **Help**: add a last section, id `privacy`, title **Security and privacy**, after **Update the app**, as `text` blocks with exactly these five paragraphs:

   - Your workouts are stored only on this phone, inside the app. Nothing is sent anywhere, and there is no account and no tracking.
   - The app has no lock of its own, so anyone who can unlock your phone can see your history. Backup and CSV files are plain files that anyone can read, so share them only with people you trust.
   - Restore only backups you made yourself or got from someone you trust. Restoring replaces everything on this phone. **Undo last restore** on the Backup & export screen brings back what you had.
   - The official app is only at jfkincaid.github.io/workout-logger. Copies at other addresses are not this app and may not be safe.
   - The app never asks for payment details.

2. **README**: rename "## Privacy" to "## Security and privacy". Keep its three existing bullets, and add the same five paragraphs as Help after them (the address as a link to https://jfkincaid.github.io/workout-logger/). Add a `### Security and privacy` heading at the end of the User guide that says "See [Security and privacy](#security-and-privacy) below." so the guide and Help still match section for section.
3. If a Help test checks the list of section ids or their count, add `privacy` to it and list the changed line in the pull request.

## Files to touch

`src/app/help/helpContent.ts`, `src/app/help/Help.test.tsx` (only if it lists sections), `README.md`, your STATUS.md row.

## Done when

- Help shows **Security and privacy** as its last section, with the five paragraphs above, word for word.
- README's "Security and privacy" section has the same five paragraphs.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. **More**, then **Help**. Scroll to the bottom: the last section is **Security and privacy**.
2. Open it: five short paragraphs, the third naming **Undo last restore**.
