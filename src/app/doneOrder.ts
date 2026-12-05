import type { Id } from '../core/model/types';

/** Cards not done in saved order, then the done ones in the order they were marked. Unknown ids are skipped. */
export function displayOrder<T extends { id: Id }>(
  cards: readonly T[],
  doneIds: readonly Id[],
): T[] {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const done = new Set<Id>();
  const folded: T[] = [];
  for (const id of doneIds) {
    const card = byId.get(id);
    if (card && !done.has(id)) {
      done.add(id);
      folded.push(card);
    }
  }
  return [...cards.filter((c) => !done.has(c.id)), ...folded];
}

/** Marks a card done; marking again moves it to the end. */
export function markDone(doneIds: readonly Id[], id: Id): Id[] {
  return [...doneIds.filter((d) => d !== id), id];
}

/** Takes a card out of the done list. */
export function reopen(doneIds: readonly Id[], id: Id): Id[] {
  return doneIds.filter((d) => d !== id);
}
