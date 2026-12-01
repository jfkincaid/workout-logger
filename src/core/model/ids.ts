import type { Id } from './types';

/** A new random UUID. */
export function newId(): Id {
  return crypto.randomUUID();
}
