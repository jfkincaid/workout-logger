import { beforeEach, describe, expect, it } from 'vitest';
import { EventBus } from '../events/eventBus';
import type { CoreEvents } from '../events/types';
import { NotFoundError, ValidationError } from './errors';
import { createExerciseService } from './exerciseService';
import { createRoutineService } from './routineService';
import { createMemoryRepository } from './testRepo';

function setup() {
  const { repo } = createMemoryRepository();
  const events = new EventBus<CoreEvents>();
  const changed: string[] = [];
  events.on('routine.changed', (p) => {
    changed.push(p.routineId);
  });
  let now = new Date('2026-12-02T10:00:00.000Z').getTime();
  const clock = () => new Date((now += 1000));
  const routines = createRoutineService({ repository: repo, events, clock });
  const exercises = createExerciseService({ repository: repo, events, clock });
  return { routines, exercises, changed };
}

async function routineWith(s: ReturnType<typeof setup>, count: number) {
  let r = await s.routines.create('Push Day');
  for (let i = 0; i < count; i++) {
    const ex = await s.exercises.createCustom({
      name: `Move ${i}`,
      equipment: 'other',
      primaryMuscle: 'chest',
    });
    r = await s.routines.addItem(r.id, ex.id);
  }
  return r;
}

const order = (r: { items: Array<{ order: number }> }) => r.items.map((i) => i.order);

describe('routineService', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  it('creates a trimmed, empty routine and fires routine.changed', async () => {
    const r = await s.routines.create('  Push Day ');
    expect(r.name).toBe('Push Day');
    expect(r.items).toEqual([]);
    expect(r.archived).toBe(false);
    expect(s.changed).toEqual([r.id]);
  });

  it('rejects empty, blank and too-long names on create and rename', async () => {
    await expect(s.routines.create('   ')).rejects.toBeInstanceOf(ValidationError);
    await expect(s.routines.create('x'.repeat(81))).rejects.toBeInstanceOf(ValidationError);
    const r = await s.routines.create('x'.repeat(80));
    await expect(s.routines.rename(r.id, '')).rejects.toBeInstanceOf(ValidationError);
    expect((await s.routines.rename(r.id, ' Legs ')).name).toBe('Legs');
    await expect(s.routines.rename('nope', 'A')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('adds items in order with 0-based positions', async () => {
    const r = await routineWith(s, 3);
    expect(order(r)).toEqual([0, 1, 2]);
  });

  it('rejects an unknown exercise', async () => {
    const r = await s.routines.create('A');
    await expect(s.routines.addItem(r.id, 'missing')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('keeps positions 0..n-1 after removes', async () => {
    const r = await routineWith(s, 4);
    const after = await s.routines.removeItem(r.id, r.items[1]!.id);
    expect(after.items.map((i) => i.exerciseId)).toEqual([
      r.items[0]!.exerciseId,
      r.items[2]!.exerciseId,
      r.items[3]!.exerciseId,
    ]);
    expect(order(after)).toEqual([0, 1, 2]);
    await expect(s.routines.removeItem(r.id, 'nope')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('moves an item down and up and keeps positions tidy', async () => {
    const r = await routineWith(s, 4);
    const [a, b, c, d] = r.items.map((i) => i.id);
    const down = await s.routines.moveItem(r.id, a!, 2);
    expect(down.items.map((i) => i.id)).toEqual([b, c, a, d]);
    expect(order(down)).toEqual([0, 1, 2, 3]);
    const up = await s.routines.moveItem(r.id, d!, 0);
    expect(up.items.map((i) => i.id)).toEqual([d, b, c, a]);
    expect(order(up)).toEqual([0, 1, 2, 3]);
    await expect(s.routines.moveItem(r.id, a!, 4)).rejects.toBeInstanceOf(ValidationError);
    await expect(s.routines.moveItem(r.id, a!, -1)).rejects.toBeInstanceOf(ValidationError);
  });

  it('sets, changes and clears targets and rest', async () => {
    const r = await routineWith(s, 1);
    const id = r.items[0]!.id;
    const set = await s.routines.setItemTargets(r.id, id, {
      targetSets: 3,
      targetReps: 8,
      restSeconds: 120,
    });
    expect(set.items[0]).toMatchObject({ targetSets: 3, targetReps: 8, restSeconds: 120 });
    const part = await s.routines.setItemTargets(r.id, id, { targetReps: 10, restSeconds: null });
    expect(part.items[0]!.targetSets).toBe(3);
    expect(part.items[0]!.targetReps).toBe(10);
    expect('restSeconds' in part.items[0]!).toBe(false);
  });

  it('rejects bad targets and keeps the old values', async () => {
    const r = await routineWith(s, 1);
    const id = r.items[0]!.id;
    for (const bad of [
      { targetSets: 0 },
      { targetSets: 2.5 },
      { targetReps: 0 },
      { targetReps: 1000 },
      { restSeconds: -1 },
      { restSeconds: 3601 },
    ]) {
      await expect(s.routines.setItemTargets(r.id, id, bad)).rejects.toBeInstanceOf(
        ValidationError,
      );
    }
    await expect(s.routines.setItemTargets(r.id, 'nope', {})).rejects.toBeInstanceOf(NotFoundError);
    expect((await s.routines.get(r.id))!.items[0]).not.toHaveProperty('targetSets');
  });

  it('hides archived routines from the list until asked, and unarchives', async () => {
    const a = await s.routines.create('Alpha');
    const b = await s.routines.create('Beta');
    await s.routines.archive(a.id);
    expect((await s.routines.list()).map((r) => r.name)).toEqual(['Beta']);
    expect((await s.routines.list({ includeArchived: true })).map((r) => r.name)).toEqual([
      'Alpha',
      'Beta',
    ]);
    expect((await s.routines.unarchive(a.id)).archived).toBe(false);
    expect((await s.routines.list()).map((r) => r.id)).toEqual([a.id, b.id]);
  });

  it('duplicates with new ids, same order and not archived, leaving the original alone', async () => {
    const r = await routineWith(s, 3);
    await s.routines.setItemTargets(r.id, r.items[0]!.id, { targetSets: 4 });
    await s.routines.archive(r.id);
    const copy = await s.routines.duplicate(r.id);
    const original = (await s.routines.get(r.id))!;
    expect(copy.id).not.toBe(r.id);
    expect(copy.name).toBe('Push Day copy');
    expect(copy.archived).toBe(false);
    expect(copy.items.map((i) => i.exerciseId)).toEqual(original.items.map((i) => i.exerciseId));
    expect(order(copy)).toEqual([0, 1, 2]);
    expect(copy.items[0]!.targetSets).toBe(4);
    for (const item of copy.items) expect(original.items.some((o) => o.id === item.id)).toBe(false);
    expect(original.archived).toBe(true);
  });

  it('cuts a long name so the copy still fits 80 characters', async () => {
    const r = await s.routines.create('y'.repeat(80));
    expect((await s.routines.duplicate(r.id)).name.length).toBeLessThanOrEqual(80);
  });

  it('fires routine.changed once per change and not on failures', async () => {
    const r = await s.routines.create('A');
    s.changed.length = 0;
    await expect(s.routines.rename(r.id, '')).rejects.toThrow();
    expect(s.changed).toEqual([]);
    await s.routines.rename(r.id, 'B');
    await s.routines.archive(r.id);
    expect(s.changed).toEqual([r.id, r.id]);
  });
});
