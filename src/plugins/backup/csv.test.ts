import { describe, expect, it } from 'vitest';
import type { HistoryQuery, WorkoutDetail, WorkoutSummary } from '../../plugin-api';
import { buildSetsCsv, csvField, setsCsvFileName } from './csv';

// Made-up data only.
const HEADER =
  'date,workout_start,time_zone,workout_name,exercise,equipment,primary_muscle,exercise_order,set_order,set_kind,weight,weight_unit,weight_means,sides,reps,rir,completed_at,logged_at,workout_id,exercise_id,set_id,workout_paused_seconds,workout_end,session_effort,session_effort_at,exercise_note';

function detail(
  id: string,
  localDate: string,
  over: { name?: string; timeZone?: string; status?: 'finished' | 'in_progress' } = {},
): WorkoutDetail {
  return {
    workout: {
      id,
      status: over.status ?? 'finished',
      name: over.name,
      routineId: null,
      startedAt: `${localDate}T14:00:00.000Z`,
      finishedAt: `${localDate}T15:00:00.000Z`,
      localDate,
      timeZone: over.timeZone ?? 'America/New_York',
      pauses: [],
      updatedAt: `${localDate}T15:00:00.000Z`,
    },
    exercises: [
      {
        workoutExercise: {
          id: `${id}-we`,
          workoutId: id,
          exerciseId: 'ex1',
          order: 0,
          routineItemId: null,
        },
        exercise: {
          id: 'ex1',
          name: 'Press, "Strict"\nSeated',
          equipment: 'barbell',
          primaryMuscle: 'shoulders',
          secondaryMuscles: [],
          source: 'custom',
          archived: false,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        sets: [
          {
            id: `${id}-s0`,
            workoutId: id,
            workoutExerciseId: `${id}-we`,
            exerciseId: 'ex1',
            order: 0,
            kind: 'warmup',
            weight: 45,
            weightUnit: 'lb',
            reps: 10,
            rir: null,
            completedAt: `${localDate}T14:05:00.000Z`,
            createdAt: `${localDate}T14:05:00.000Z`,
            updatedAt: `${localDate}T14:05:00.000Z`,
          },
          {
            id: `${id}-s1`,
            workoutId: id,
            workoutExerciseId: `${id}-we`,
            exerciseId: 'ex1',
            order: 1,
            kind: 'working',
            weight: 100.5,
            weightUnit: 'lb',
            reps: 5,
            rir: 2,
            completedAt: `${localDate}T14:30:00.000Z`, // edited later
            createdAt: `${localDate}T14:10:00.000Z`,
            updatedAt: `${localDate}T14:30:00.000Z`,
          },
        ],
      },
    ],
  };
}

function fakeHistory(details: WorkoutDetail[]): HistoryQuery {
  return {
    listWorkouts: async (opts?: Parameters<HistoryQuery['listWorkouts']>[0]) => {
      const list = [...details].sort((a, b) =>
        a.workout.localDate.localeCompare(b.workout.localDate),
      );
      if (opts?.order === 'newest') list.reverse();
      return list.map((d) => ({ workout: d.workout }) as WorkoutSummary);
    },
    getWorkout: async (id: string) => details.find((d) => d.workout.id === id) ?? null,
  } as unknown as HistoryQuery;
}

async function csvOf(details: WorkoutDetail[]): Promise<string[]> {
  const blob = await buildSetsCsv({ history: fakeHistory(details) });
  expect(blob.type).toBe('text/csv');
  const text = await blob.text();
  expect(text.endsWith('\r\n')).toBe(true);
  return text.slice(0, -2).split('\r\n');
}

describe('csvField', () => {
  it('quotes commas, quotes and newlines only', () => {
    expect(csvField('plain')).toBe('plain');
    expect(csvField('a,b')).toBe('"a,b"');
    expect(csvField('say "hi"')).toBe('"say ""hi"""');
    expect(csvField('a\nb')).toBe('"a\nb"');
    expect(csvField(null)).toBe('');
    expect(csvField(7)).toBe('7');
  });
});

describe('buildSetsCsv', () => {
  it('writes weight_means and sides, with the defaults spelled out', async () => {
    const plain = detail('w1', '2026-01-01');
    const each = detail('w2', '2026-02-02');
    each.exercises[0]!.exercise = {
      ...each.exercises[0]!.exercise,
      weightMeans: 'each',
      sides: 'unilateral',
    };
    const lines = await csvOf([plain, each]);
    expect(lines[2]).toContain(',100.5,lb,total,bilateral,5,2,');
    expect(lines[4]).toContain(',100.5,lb,each,unilateral,5,2,');
  });

  it('writes workout_paused_seconds before workout_end: 0 when never paused, 300 for a five-minute pause', async () => {
    const plain = detail('w1', '2026-01-01');
    const paused = detail('w2', '2026-02-02');
    paused.workout = {
      ...paused.workout,
      pauses: [
        {
          startedAt: '2026-02-02T14:20:00.000Z',
          endedAt: '2026-02-02T14:25:00.000Z',
          reason: 'paused',
        },
      ],
    };
    const lines = await csvOf([plain, paused]);
    const header = lines[0]!.split(',');
    expect(header.slice(-4)).toEqual([
      'workout_end',
      'session_effort',
      'session_effort_at',
      'exercise_note',
    ]);
    expect(header[header.length - 5]).toBe('workout_paused_seconds');
    expect(lines[1]!.endsWith(',0,2026-01-01T15:00:00.000Z,,,')).toBe(true);
    expect(lines[3]!.endsWith(',300,2026-02-02T15:00:00.000Z,,,')).toBe(true);
  });

  it('writes workout_end, then the rating and its time, empty when not rated', async () => {
    const plain = detail('w1', '2026-01-02');
    const rated = detail('w2', '2026-01-03');
    rated.workout = {
      ...rated.workout,
      sessionEffort: 7,
      sessionEffortAt: '2026-01-03T15:02:00.000Z',
    };
    const lines = await csvOf([plain, rated]);
    for (const line of lines.slice(1, 3)) {
      expect(line.endsWith(',2026-01-02T15:00:00.000Z,,,')).toBe(true);
    }
    for (const line of lines.slice(3)) {
      expect(line.endsWith(',2026-01-03T15:00:00.000Z,7,2026-01-03T15:02:00.000Z,')).toBe(true);
    }
  });

  it('writes exactly the header from section 6.5', async () => {
    const lines = await csvOf([]);
    expect(lines).toEqual([HEADER]);
    expect(lines[0]).toContain(',time_zone,');
    expect(lines[0]).toContain(',logged_at,');
  });

  it('writes one row per set, oldest workout first', async () => {
    const lines = await csvOf([detail('w2', '2026-02-02'), detail('w1', '2026-01-01')]);
    expect(lines).toHaveLength(5);
    expect(lines[1]!.startsWith('2026-01-01,')).toBe(true);
    expect(lines[2]!.startsWith('2026-01-01,')).toBe(true);
    expect(lines[3]!.startsWith('2026-02-02,')).toBe(true);
    expect(lines[1]).toContain(',w1-s0');
    expect(lines[2]).toContain(',w1-s1');
  });

  it('quotes names and notes, and leaves an empty workout name and empty rir', async () => {
    const text = await (
      await buildSetsCsv({ history: fakeHistory([detail('w1', '2026-01-01')]) })
    ).text();
    expect(text).toContain('"Press, ""Strict""\nSeated"');
    const first = text.split('\r\n')[1]!;
    expect(first.startsWith('2026-01-01,2026-01-01T14:00:00.000Z,America/New_York,,')).toBe(true);
    expect(first).toContain(',warmup,45,lb,total,bilateral,10,,'); // empty rir
    expect(text.split('\r\n')[2]).toContain(',working,100.5,lb,total,bilateral,5,2,');
  });

  it('writes the exercise note last, on each set row of that exercise, quoted when needed', async () => {
    const withNote = detail('w1', '2026-01-01');
    withNote.exercises[0]!.workoutExercise = {
      ...withNote.exercises[0]!.workoutExercise,
      notes: 'Seat 4, "high"\nfeet low',
    };
    const without = detail('w2', '2026-02-02');
    const text = await (await buildSetsCsv({ history: fakeHistory([withNote, without]) })).text();
    const note = '"Seat 4, ""high""\nfeet low"';
    expect(text.split(note + '\r\n')).toHaveLength(3); // on both set rows of w1 only
    const lines = text.slice(0, -2).split('\r\n');
    expect(lines[lines.length - 1]!.endsWith(',')).toBe(true);
    expect(lines[lines.length - 2]!.endsWith(',')).toBe(true);
  });

  it('writes the workout name when there is one', async () => {
    const lines = await csvOf([detail('w1', '2026-01-01', { name: 'Push, day' })]);
    expect(lines[1]).toContain(',"Push, day",');
  });

  it('takes time_zone from the workout', async () => {
    const lines = await csvOf([detail('w1', '2026-01-01', { timeZone: 'Europe/London' })]);
    expect(lines[1]!.split(',')[2]).toBe('Europe/London');
  });

  it('shows the original time in logged_at for an edited set', async () => {
    const lines = await csvOf([detail('w1', '2026-01-01')]);
    const cols = lines[2]!.split(',');
    expect(cols[cols.length - 10]).toBe('2026-01-01T14:30:00.000Z'); // completed_at (edited)
    expect(cols[cols.length - 9]).toBe('2026-01-01T14:10:00.000Z'); // logged_at (original)
  });

  it('skips workouts that are not finished', async () => {
    const lines = await csvOf([detail('w1', '2026-01-01', { status: 'in_progress' })]);
    expect(lines).toEqual([HEADER]);
  });
});

describe('setsCsvFileName', () => {
  it('names the file by date', () => {
    expect(setsCsvFileName(new Date(2026, 11, 2, 12).getTime())).toBe(
      'workout-logger-sets-2026-12-02.csv',
    );
  });
});
