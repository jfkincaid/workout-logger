/** A restore was refused. `message` is plain words fit to show the owner. */
export class RestoreError extends Error {
  override name = 'RestoreError';
}

export const NOT_A_BACKUP = "This file isn't a Workout Logger backup.";
export const TOO_NEW = 'This backup came from a newer version of the app. Update the app first.';
