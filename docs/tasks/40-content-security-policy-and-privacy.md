# Task 40: Content Security Policy and privacy audit

Milestone 9: iPhone polish and version 1.0
Depends on: 25 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/architecture.md`: section 9
- `docs/plugin-api.md`: section 5.5
- `index.html`
- `README.md`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

CSP meta tag in `index.html`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'`. Search the codebase for network calls and third-party URLs and remove any. README "Privacy" section: data stays on the phone, no tracking, backups are files you control.

## Files to touch

`index.html`, `README.md`, fixes as needed.

## Done when

Built app runs with no CSP errors in the desktop Safari or Chrome console through a full log, backup, restore cycle.
