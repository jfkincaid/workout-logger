import { describe, expect, it } from 'vitest';
import type { CardioPiece, Exercise, Workout, WorkoutExercise, WorkoutSet } from '../model/types';
import { createHistoryService } from './historyService';
import { createMemoryRepository } from './testRepo';

function workout(id: string, startedAt: string, status: Workout['status'] = 'finished'): Workout {
  return {
    id,
    status,
    routineId: null,
    startedAt,
    finishedAt: status === 'finished' ? startedAt : null,
    localDate: startedAt.slice(0, 10),
    timeZone: 'America/New_York',
    pauses: [],
    updatedAt: startedAt,
  };
}

function set(
  id: string,
  workoutId: string,
  exerciseId: string,
  order: number,
  kind: WorkoutSet['kind'] = 'working',
): WorkoutSet {
  return {
    id,
    workoutId,
    workoutExerciseId: `${workoutId}-${exerciseId}`,
    exerciseId,
    order,
    kind,
    weight: 100 + order,
    weightUnit: 'lb',
    reps: 8,
    rir: 2,
    completedAt: '2026-11-01T12:00:00.000Z',
    createdAt: '2026-11-01T12:00:00.000Z',
    updatedAt: '2026-11-01T12:00:00.000Z',
  };
}

async function setup() {
  const { repo } = createMemoryRepository();
  const history = createHistoryService({ repository: repo });
  return { repo, history };
}

describe('historyService.lastPerformance', () => {
  it('returns null when there is no history', async () => {
    const { repo, history } = await setup();
    await repo.putWorkout(workout('cur', '2026-11-30T12:00:00.000Z', 'in_progress'));
    expect(await history.lastPerformance('squat', { beforeWorkoutId: 'cur' })).toBeNull();
  });

  it('picks the most recent finished workout that has the exercise', async () => {
    const { repo, history } = await setup();
    await repo.putWorkout(workout('w1', '2026-11-10T12:00:00.000Z'));
    await repo.putWorkout(workout('w2', '2026-11-20T12:00:00.000Z'));
    await repo.putWorkout(workout('w3', '2026-11-25T12:00:00.000Z')); // no squat
    await repo.putWorkout(workout('cur', '2026-11-30T12:00:00.000Z', 'in_progress'));
    await repo.putSet(set('a', 'w1', 'squat', 0));
    await repo.putSet(set('b', 'w2', 'squat', 1));
    await repo.putSet(set('c', 'w2', 'squat', 0));
    await repo.putSet(set('d', 'w3', 'bench', 0));
    const perf = await history.lastPerformance('squat', { beforeWorkoutId: 'cur' });
    expect(perf?.workoutId).toBe('w2');
    expect(perf?.localDate).toBe('2026-11-20');
    expect(perf?.sets.map((s) => s.id)).toEqual(['c', 'b']);
  });

  it('keeps warm-up sets in the result (the screen leaves them out of the line)', async () => {
    const { repo, history } = await setup();
    await repo.putWorkout(workout('w1', '2026-11-10T12:00:00.000Z'));
    await repo.putSet(set('a', 'w1', 'squat', 0, 'warmup'));
    await repo.putSet(set('b', 'w1', 'squat', 1));
    const perf = await history.lastPerformance('squat');
    expect(perf?.sets.map((s) => s.kind)).toEqual(['warmup', 'working']);
  });

  it('ignores the current workout and unfinished ones', async () => {
    const { repo, history } = await setup();
    await repo.putWorkout(workout('w1', '2026-11-10T12:00:00.000Z'));
    await repo.putWorkout(workout('cur', '2026-11-30T12:00:00.000Z', 'in_progress'));
    await repo.putSet(set('a', 'w1', 'squat', 0));
    await repo.putSet(set('b', 'cur', 'squat', 0));
    const perf = await history.lastPerformance('squat', { beforeWorkoutId: 'cur' });
    expect(perf?.workoutId).toBe('w1');
    // Nothing but the current workout has the exercise.
    expect(await history.lastPerformance('squat', { beforeWorkoutId: 'w1' })).toBeNull();
  });
});

// ---------- Full History query (task 21) ----------

const DAY_MS = 24 * 60 * 60 * 1000;

function exercise(id: string, archived = false): Exercise {
  return {
    id,
    name: `Exercise ${id}`,
    equipment: 'barbell',
    primaryMuscle: 'quads',
    secondaryMuscles: [],
    source: 'custom',
    archived,
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
  };
}

function workoutExercise(workoutId: string, exerciseId: string, order: number): WorkoutExercise {
  return {
    id: `${workoutId}-${exerciseId}`,
    workoutId,
    exerciseId,
    order,
    routineItemId: null,
  };
}

/**
 * Made-up data: 20 finished workouts, one every 4 days from 2026-09-01 (about 3 months), plus one
 * in progress. Every workout has a squat (1 warm-up + 2 working sets); every second one also has a
 * bench press (2 working sets). The first workout also has an archived exercise.
 */
async function fixture() {
  const { repo } = createMemoryRepository();
  await repo.putExercise(exercise('squat'));
  await repo.putExercise(exercise('bench'));
  await repo.putExercise(exercise('old', true));
  const start = Date.parse('2026-09-01T12:00:00.000Z');
  for (let i = 0; i < 20; i++) {
    const startedAt = new Date(start + i * 4 * DAY_MS).toISOString();
    const id = `w${String(i).padStart(2, '0')}`;
    await repo.putWorkout({
      ...workout(id, startedAt),
      finishedAt: new Date(start + i * 4 * DAY_MS + 3600 * 1000).toISOString(),
    });
    await repo.putWorkoutExercise(workoutExercise(id, 'squat', 0));
    await repo.putSet({ ...set(`${id}-s0`, id, 'squat', 0, 'warmup'), completedAt: startedAt });
    await repo.putSet({ ...set(`${id}-s1`, id, 'squat', 1), completedAt: startedAt });
    await repo.putSet({ ...set(`${id}-s2`, id, 'squat', 2), completedAt: startedAt });
    if (i % 2 === 0) {
      await repo.putWorkoutExercise(workoutExercise(id, 'bench', 1));
      await repo.putSet({ ...set(`${id}-b0`, id, 'bench', 0), completedAt: startedAt });
      await repo.putSet({ ...set(`${id}-b1`, id, 'bench', 1), completedAt: startedAt });
    }
    if (i === 0) {
      await repo.putWorkoutExercise(workoutExercise(id, 'old', 2));
      await repo.putSet({ ...set(`${id}-o0`, id, 'old', 0), completedAt: startedAt });
    }
  }
  await repo.putWorkout(workout('live', '2026-11-30T12:00:00.000Z', 'in_progress'));
  await repo.putWorkoutExercise(workoutExercise('live', 'squat', 0));
  await repo.putSet(set('live-s1', 'live', 'squat', 0));
  return { repo, history: createHistoryService({ repository: repo }) };
}

// w00 = 2026-09-01, w01 = 09-05, w02 = 09-09 ... w19 = 11-16.

describe('historyService.listWorkouts', () => {
  it('lists finished workouts newest first and leaves out the one in progress', async () => {
    const { history } = await fixture();
    const list = await history.listWorkouts();
    expect(list).toHaveLength(20);
    expect(list[0]?.workout.id).toBe('w19');
    expect(list[19]?.workout.id).toBe('w00');
  });

  it('includes the in-progress workout when asked, with a null duration', async () => {
    const { history } = await fixture();
    const list = await history.listWorkouts({ includeInProgress: true });
    expect(list).toHaveLength(21);
    expect(list[0]?.workout.id).toBe('live');
    expect(list[0]?.durationSeconds).toBeNull();
  });

  it('counts exercises and sets and works out the duration', async () => {
    const { history } = await fixture();
    const [first] = await history.listWorkouts({ order: 'oldest' });
    expect(first?.workout.id).toBe('w00');
    expect(first?.exerciseCount).toBe(3);
    expect(first?.workingSetCount).toBe(5); // 2 squat + 2 bench + 1 archived exercise
    expect(first?.warmupSetCount).toBe(1);
    expect(first?.durationSeconds).toBe(3600);
    const second = (await history.listWorkouts({ order: 'oldest' }))[1];
    expect(second?.exerciseCount).toBe(1);
    expect(second?.workingSetCount).toBe(2);
  });

  it('treats from and to as inclusive local dates', async () => {
    const { history } = await fixture();
    const ids = async (from?: string, to?: string) =>
      (
        await history.listWorkouts({ order: 'oldest', ...(from && { from }), ...(to && { to }) })
      ).map((w) => w.workout.id);
    expect(await ids('2026-09-05', '2026-09-09')).toEqual(['w01', 'w02']);
    expect(await ids('2026-09-06', '2026-09-08')).toEqual([]);
    expect(await ids('2026-11-16')).toEqual(['w19']);
    expect(await ids(undefined, '2026-09-01')).toEqual(['w00']);
    expect(await ids('2026-11-17', '2026-12-31')).toEqual([]);
  });

  it('pages with limit and offset in either order', async () => {
    const { history } = await fixture();
    const newest = await history.listWorkouts({ limit: 3, offset: 2 });
    expect(newest.map((w) => w.workout.id)).toEqual(['w17', 'w16', 'w15']);
    const oldest = await history.listWorkouts({ order: 'oldest', limit: 2, offset: 19 });
    expect(oldest.map((w) => w.workout.id)).toEqual(['w19']);
    expect(await history.listWorkouts({ offset: 20 })).toEqual([]);
    expect(await history.listWorkouts({ limit: 0 })).toEqual([]);
  });
});

describe('historyService.getWorkout', () => {
  it('returns null for an unknown id', async () => {
    const { history } = await fixture();
    expect(await history.getWorkout('nope')).toBeNull();
  });

  it('returns exercises in order with their sets sorted, archived exercises included', async () => {
    const { history } = await fixture();
    const detail = await history.getWorkout('w00');
    expect(detail?.workout.id).toBe('w00');
    expect(detail?.exercises.map((e) => e.exercise.id)).toEqual(['squat', 'bench', 'old']);
    expect(detail?.exercises[0]?.sets.map((s) => s.order)).toEqual([0, 1, 2]);
    expect(detail?.exercises[1]?.sets.map((s) => s.id)).toEqual(['w00-b0', 'w00-b1']);
    expect(detail?.exercises[2]?.exercise.archived).toBe(true);
    expect(detail?.exercises[2]?.sets.map((s) => s.id)).toEqual(['w00-o0']);
  });

  it('also returns a workout that is still in progress', async () => {
    const { history } = await fixture();
    const detail = await history.getWorkout('live');
    expect(detail?.workout.status).toBe('in_progress');
    expect(detail?.exercises).toHaveLength(1);
  });
});

describe('historyService.setsForExercise', () => {
  it('returns finished sets only, newest first, each with its workout', async () => {
    const { history } = await fixture();
    const all = await history.setsForExercise('squat');
    expect(all).toHaveLength(60); // 20 workouts x 3 sets; the in-progress set is left out
    expect(all[0]?.workout.id).toBe('w19');
    expect(all[0]?.set.id).toBe('w19-s2');
    expect(all[59]?.set.id).toBe('w00-s0');
  });

  it('filters by kind', async () => {
    const { history } = await fixture();
    expect(await history.setsForExercise('squat', { kind: 'warmup' })).toHaveLength(20);
    expect(await history.setsForExercise('squat', { kind: 'working' })).toHaveLength(40);
    expect(await history.setsForExercise('squat', { kind: 'all' })).toHaveLength(60);
  });

  it('filters by inclusive date range and applies the limit', async () => {
    const { history } = await fixture();
    const range = await history.setsForExercise('bench', { from: '2026-09-09', to: '2026-09-17' });
    expect(range.map((r) => r.workout.id)).toEqual(['w04', 'w04', 'w02', 'w02']);
    const limited = await history.setsForExercise('squat', { limit: 5 });
    expect(limited).toHaveLength(5);
    expect(await history.setsForExercise('squat', { limit: 0 })).toEqual([]);
  });

  it('still returns sets of an archived exercise and nothing for an unknown one', async () => {
    const { history } = await fixture();
    expect(await history.setsForExercise('old')).toHaveLength(1);
    expect(await history.setsForExercise('unknown')).toEqual([]);
  });
});

describe('historyService.workoutDays', () => {
  it('groups finished workouts by local date, oldest day first', async () => {
    const { repo, history } = await fixture();
    // A second workout on the same day as w01 (2026-09-05), later in the day.
    await repo.putWorkout({
      ...workout('extra', '2026-09-05T18:00:00.000Z'),
      finishedAt: '2026-09-05T19:00:00.000Z',
    });
    await repo.putSet(set('extra-s', 'extra', 'squat', 0));
    const days = await history.workoutDays('2026-09-01', '2026-09-09');
    expect(days).toEqual([
      { localDate: '2026-09-01', workoutIds: ['w00'], workingSetCount: 5 },
      { localDate: '2026-09-05', workoutIds: ['w01', 'extra'], workingSetCount: 3 },
      { localDate: '2026-09-09', workoutIds: ['w02'], workingSetCount: 4 },
    ]);
  });

  it('includes both edge dates, skips empty days and ignores unfinished workouts', async () => {
    const { history } = await fixture();
    expect(await history.workoutDays('2026-09-02', '2026-09-04')).toEqual([]);
    expect((await history.workoutDays('2026-11-16', '2026-11-16')).map((d) => d.localDate)).toEqual(
      ['2026-11-16'],
    );
    expect(await history.workoutDays('2026-11-30', '2026-11-30')).toEqual([]); // only in progress
    expect(await history.workoutDays('2026-09-09', '2026-09-01')).toEqual([]); // reversed range
  });
});

describe('historyService exercises and units', () => {
  it('lists active exercises, or all with includeArchived', async () => {
    const { history } = await fixture();
    expect((await history.listExercises()).map((e) => e.id).sort()).toEqual(['bench', 'squat']);
    expect(
      (await history.listExercises({ includeArchived: true })).map((e) => e.id).sort(),
    ).toEqual(['bench', 'old', 'squat']);
  });

  it('gets one exercise, archived or not, or null', async () => {
    const { history } = await fixture();
    expect((await history.getExercise('old'))?.archived).toBe(true);
    expect((await history.getExercise('squat'))?.name).toBe('Exercise squat');
    expect(await history.getExercise('nope')).toBeNull();
  });

  it('converts weights for display only', async () => {
    const { history } = await fixture();
    expect(history.convertWeight(100, 'lb', 'lb')).toBe(100);
    expect(history.convertWeight(100, 'kg', 'lb')).toBeCloseTo(220.46, 1);
    expect(history.convertWeight(220.46226218, 'lb', 'kg')).toBeCloseTo(100, 3);
  });
});

describe('historyService results are copies', () => {
  function tryToChange(fn: () => void): void {
    try {
      fn(); // frozen in development builds (these tests), so this throws; otherwise it changes the copy
    } catch {
      /* expected */
    }
  }

  it('does not change stored data when a caller mutates what it got back', async () => {
    const { repo, history } = await fixture();
    const [summary] = await history.listWorkouts({ order: 'oldest' });
    const detail = await history.getWorkout('w00');
    const sets = await history.setsForExercise('squat', { limit: 1 });
    const perf = await history.lastPerformance('squat');
    const days = await history.workoutDays('2026-09-01', '2026-09-01');
    const exercises = await history.listExercises();
    const one = await history.getExercise('squat');

    tryToChange(() => ((summary?.workout as { status: string }).status = 'in_progress'));
    tryToChange(() => ((detail?.exercises[0]?.sets[0] as { reps: number }).reps = 999));
    tryToChange(() => ((detail?.exercises[0]?.exercise as { name: string }).name = 'Changed'));
    tryToChange(() => ((sets[0]?.set as { weight: number }).weight = 999));
    tryToChange(() => ((perf?.sets[0] as { reps: number }).reps = 999));
    tryToChange(() => days[0]?.workoutIds.push('bogus'));
    tryToChange(() => ((exercises[0] as { name: string }).name = 'Changed'));
    tryToChange(() => ((one as { name: string }).name = 'Changed'));

    expect((await repo.getWorkout('w00'))?.status).toBe('finished');
    expect(
      (await repo.listSets({ workoutExerciseId: 'w00-squat' })).every((x) => x.reps === 8),
    ).toBe(true);
    expect((await repo.getExercise('squat'))?.name).toBe('Exercise squat');
    expect((await history.workoutDays('2026-09-01', '2026-09-01'))[0]?.workoutIds).toEqual(['w00']);
  });

  it('hands out a fresh copy every time, frozen in development builds', async () => {
    const { history } = await fixture();
    const a = await history.getExercise('squat');
    const b = await history.getExercise('squat');
    expect(a).not.toBe(b);
    expect(a).toEqual(b);
    expect(Object.isFrozen(a)).toBe(import.meta.env.DEV);
    const detail = await history.getWorkout('w00');
    expect(Object.isFrozen(detail?.exercises[0]?.sets[0])).toBe(import.meta.env.DEV);
  });
});

describe('historyService.listWorkouts durationSeconds', () => {
  it('leaves paused time out', async () => {
    const { repo, history } = await setup();
    await repo.putWorkout({
      ...workout('w1', '2026-11-10T12:00:00.000Z'),
      finishedAt: '2026-11-10T13:00:00.000Z',
      pauses: [
        {
          startedAt: '2026-11-10T12:20:00.000Z',
          endedAt: '2026-11-10T12:30:00.000Z',
          reason: 'paused',
        },
      ],
    });
    const [summary] = await history.listWorkouts({});
    expect(summary?.durationSeconds).toBe(50 * 60);
  });
});

describe('historyService cardio (task 44)', () => {
  const piece = (id: string, order: number, seconds: number, at: string): CardioPiece => ({
    id,
    order,
    seconds,
    distance: null,
    distanceUnit: 'mi',
    speed: null,
    incline: null,
    level: null,
    effort: null,
    completedAt: at,
    createdAt: at,
    updatedAt: at,
  });

  async function cardioFixture() {
    const { repo, history } = await setup();
    const days = ['2026-11-10', '2026-11-20', '2026-11-30'];
    for (const [i, day] of days.entries()) {
      const id = `c${i + 1}`;
      const at = `${day}T12:00:00.000Z`;
      await repo.putWorkout(workout(id, at, i === 2 ? 'in_progress' : 'finished'));
      await repo.putWorkoutExercise({
        ...workoutExercise(id, 'walk', 0),
        // Out of order on purpose: the service sorts by `order`.
        pieces: [piece(`${id}-b`, 1, 60, at), piece(`${id}-a`, 0, 600, at)],
      });
    }
    await repo.putWorkout(workout('lift', '2026-11-25T12:00:00.000Z'));
    await repo.putWorkoutExercise(workoutExercise('lift', 'squat', 0));
    await repo.putSet(set('s', 'lift', 'squat', 0));
    return { repo, history };
  }

  it('sums cardioSeconds, 0 without pieces', async () => {
    const { history } = await cardioFixture();
    const list = await history.listWorkouts();
    expect(list.map((w) => [w.workout.id, w.cardioSeconds])).toEqual([
      ['lift', 0],
      ['c2', 660],
      ['c1', 660],
    ]);
  });

  it('finds the last cardio session in lastPerformance', async () => {
    const { history } = await cardioFixture();
    const perf = await history.lastPerformance('walk', { beforeWorkoutId: 'c3' });
    expect(perf?.workoutId).toBe('c2');
    expect(perf?.sets).toEqual([]);
    expect(perf?.pieces.map((p) => p.id)).toEqual(['c2-a', 'c2-b']);
    expect((await history.lastPerformance('squat'))?.pieces).toEqual([]);
  });

  it('lists pieces newest first, finished only, with dates and limit', async () => {
    const { history } = await cardioFixture();
    const all = await history.piecesForExercise('walk');
    expect(all.map((r) => r.piece.id)).toEqual(['c2-b', 'c2-a', 'c1-b', 'c1-a']);
    expect(all[0]).toMatchObject({ workoutExerciseId: 'c2-walk', workout: { id: 'c2' } });
    const ids = async (opts: Parameters<typeof history.piecesForExercise>[1]) =>
      (await history.piecesForExercise('walk', opts)).map((r) => r.piece.id);
    expect(await ids({ limit: 3 })).toEqual(['c2-b', 'c2-a', 'c1-b']);
    expect(await ids({ from: '2026-11-20' })).toEqual(['c2-b', 'c2-a']);
    expect(await ids({ to: '2026-11-10' })).toEqual(['c1-b', 'c1-a']);
    expect(await history.piecesForExercise('squat')).toEqual([]);
  });
});
