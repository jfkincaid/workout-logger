# Fix 3e: Read-only GitHub permissions for CI

Follow-up from the security review (Joel, 2026-12-28, "Write the plan"). The Deploy workflow limits what its GitHub token may do; the CI workflow doesn't, so it gets the repository's default, which may include write access. CI only needs to read the code.
Depends on: nothing.

Workflow only. No app code, no new npm packages.

## Read first, and only these

- `.github/workflows/ci.yml`
- `.github/workflows/deploy.yml` (to see the existing `permissions:` block; don't change it)

## Build

1. In `ci.yml`, add this block between `on:` and `jobs:`, at the top level:

   ```yaml
   permissions:
     contents: read
   ```

2. Change nothing else. The `upload-artifact` step needs no extra permission.

## Files to touch

`.github/workflows/ci.yml`, your STATUS.md row.

## Done when

- Both CI jobs ("check" and "Browser tests") run and pass on the pull request.
- `deploy.yml` is unchanged.

## iPhone check

None.
