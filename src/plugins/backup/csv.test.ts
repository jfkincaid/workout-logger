import { describe, expect, it } from 'vitest';
import type { CardioPiece, HistoryQuery, WorkoutDetail, WorkoutSummary } from '../../plugin-api';
import { buildSetsCsv, csvField, setsCsvFileName } from './csv';

// Made-up data only.
const HEADER =
  'date,workout_start,time_zone,workout_name,exercise,equipment,primary_muscle,exercise_order,set_order,set_kind,weight,weight_unit,weight_means,sides,reps,rir,completed_at,logged_at,workout_id,exercise_id,set_id,workout_paused_seconds,workout_end,session_effort,session_effort_at,exercise_note,exercise_type,piece_seconds,distance,distance_unit,speed,incline,level,piece_effort,piece_started_at,cardio_style';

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

/** A finished workout with the strength exercise of `detail`, then a cardio one with these pieces. */
function withCardio(
  pieces: CardioPiece[],
  over: { status?: 'finished' | 'in_progress'; notes?: string } = {},
): WorkoutDetail {
  const base = detail('w1', '2026-01-01', { status: over.status });
  return {
    ...base,
    exercises: [
      ...base.exercises,
      {
        workoutExercise: {
          id: 'w1-we2',
          workoutId: 'w1',
          exerciseId: 'ex2',
          order: 1,
          routineItemId: null,
          notes: over.notes,
          pieces,
        },
        exercise: {
          ...base.exercises[0]!.exercise,
          id: 'ex2',
          name: 'Walk (Treadmill)',
          equipment: 'machine',
          primaryMuscle: 'quads',
          type: 'cardio',
        },
        sets: [],
      },
    ],
  };
}

function piece(order: number, over: Partial<CardioPiece> = {}): CardioPiece {
  return {
    id: `w1-p${order}`,
    order,
    seconds: 600,
    distance: null,
    distanceUnit: 'mi',
    speed: null,
    incline: null,
    level: null,
    effort: null,
    completedAt: `2026-01-01T14:5${order}:00.000Z`,
    createdAt: `2026-01-01T14:4${order}:00.000Z`,
    updatedAt: `2026-01-01T14:5${order}:00.000Z`,
    ...over,
  };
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

  it("puts a ' in front of text that a spreadsheet would run as a formula", () => {
    expect(csvField('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvField('+1')).toBe("'+1");
    expect(csvField('-5 lb')).toBe("'-5 lb");
    expect(csvField('@me')).toBe("'@me");
    expect(csvField('\tx')).toBe("'\tx");
    expect(csvField('\rx')).toBe(`"'\rx"`);
    expect(csvField('Bench Press')).toBe('Bench Press');
  });

  it('leaves numbers and empty values alone', () => {
    expect(csvField(-2)).toBe('-2');
    expect(csvField(null)).toBe('');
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
    expect(header.slice(-14, -10)).toEqual([
      'workout_end',
      'session_effort',
      'session_effort_at',
      'exercise_note',
    ]);
    expect(header[header.length - 15]).toBe('workout_paused_seconds');
    expect(lines[1]!.endsWith(',0,2026-01-01T15:00:00.000Z,,,,strength,,,,,,,,,')).toBe(true);
    expect(lines[3]!.endsWith(',300,2026-02-02T15:00:00.000Z,,,,strength,,,,,,,,,')).toBe(true);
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
      expect(line.endsWith(',2026-01-02T15:00:00.000Z,,,,strength,,,,,,,,,')).toBe(true);
    }
    for (const line of lines.slice(3)) {
      expect(
        line.endsWith(',2026-01-03T15:00:00.000Z,7,2026-01-03T15:02:00.000Z,,strength,,,,,,,,,'),
      ).toBe(true);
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
    expect(text.split(note + ',strength,,,,,,,,,\r\n')).toHaveLength(3); // on both set rows of w1 only
    const lines = text.slice(0, -2).split('\r\n');
    expect(lines[lines.length - 1]!.endsWith(',,strength,,,,,,,,,')).toBe(true);
    expect(lines[lines.length - 2]!.endsWith(',,strength,,,,,,,,,')).toBe(true);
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
    expect(cols[cols.length - 20]).toBe('2026-01-01T14:30:00.000Z'); // completed_at (edited)
    expect(cols[cols.length - 19]).toBe('2026-01-01T14:10:00.000Z'); // logged_at (original)
  });

  it('guards an exercise name that looks like a formula and changes no other column', async () => {
    const named = (name: string): WorkoutDetail => {
      const d = detail('w1', '2026-01-01');
      d.exercises[0]!.exercise = { ...d.exercises[0]!.exercise, name };
      return d;
    };
    const plain = await csvOf([named('Press')]);
    const formula = await csvOf([named('=1+1')]);
    expect(formula).toEqual(plain.map((line) => line.replace(',Press,', ",'=1+1,")));
    expect(formula[1]!.split(',')[4]).toBe("'=1+1");
  });

  it('skips workouts that are not finished', async () => {
    const lines = await csvOf([detail('w1', '2026-01-01', { status: 'in_progress' })]);
    expect(lines).toEqual([HEADER]);
  });
});

describe('buildSetsCsv with cardio', () => {
  const columns = HEADER.split(',');
  const asRecord = (line: string): Record<string, string> => {
    const cells = line.split(',');
    expect(cells).toHaveLength(columns.length);
    return Object.fromEntries(columns.map((c, i) => [c, cells[i]!]));
  };
  /** The strength exercise's name has a line break and commas, which would upset the splitting. */
  const plainNames = (d: WorkoutDetail): WorkoutDetail => {
    d.exercises[0]!.exercise = { ...d.exercises[0]!.exercise, name: 'Press' };
    return d;
  };

  it('writes one row per piece, in piece order, after the strength rows', async () => {
    const first = piece(0, {
      seconds: 1200,
      distance: 1.25,
      speed: 3.5,
      incline: -2,
      level: 4,
      effort: 0,
    });
    const second = piece(1, { seconds: 300, speed: 4 });
    const lines = await csvOf([plainNames(withCardio([second, first]))]);
    expect(lines).toHaveLength(5);
    expect(lines.slice(1, 3).map((l) => asRecord(l).set_id)).toEqual(['w1-s0', 'w1-s1']);
    expect(asRecord(lines[3]!)).toEqual({
      date: '2026-01-01',
      workout_start: '2026-01-01T14:00:00.000Z',
      time_zone: 'America/New_York',
      workout_name: '',
      exercise: 'Walk (Treadmill)',
      equipment: 'machine',
      primary_muscle: 'quads',
      exercise_order: '1',
      set_order: '0',
      set_kind: '',
      weight: '',
      weight_unit: '',
      weight_means: '',
      sides: '',
      reps: '',
      rir: '',
      completed_at: '2026-01-01T14:50:00.000Z',
      logged_at: '2026-01-01T14:40:00.000Z',
      workout_id: 'w1',
      exercise_id: 'ex2',
      set_id: 'w1-p0',
      workout_paused_seconds: '0',
      workout_end: '2026-01-01T15:00:00.000Z',
      session_effort: '',
      session_effort_at: '',
      exercise_note: '',
      exercise_type: 'cardio',
      piece_seconds: '1200',
      distance: '1.25',
      distance_unit: 'mi',
      speed: '3.5',
      incline: '-2',
      level: '4',
      piece_effort: '0',
      piece_started_at: '',
      cardio_style: '',
    });
    expect(asRecord(lines[4]!)).toMatchObject({ set_order: '1', set_id: 'w1-p1', speed: '4' });
  });

  it('writes piece_started_at for a timed piece only', async () => {
    const timed = piece(0, { startedAt: '2026-01-01T14:40:00.000Z' });
    const lines = await csvOf([plainNames(withCardio([timed, piece(1)]))]);
    expect(lines.slice(1).map((l) => asRecord(l).piece_started_at)).toEqual([
      '',
      '',
      '2026-01-01T14:40:00.000Z',
      '',
    ]);
  });

  it('leaves what a piece did not record empty, but keeps the distance unit', async () => {
    const lines = await csvOf([plainNames(withCardio([piece(0)]))]);
    expect(asRecord(lines[3]!)).toMatchObject({
      piece_seconds: '600',
      distance: '',
      distance_unit: 'mi',
      speed: '',
      incline: '',
      level: '',
      piece_effort: '',
    });
  });

  it('writes rounds in cardio_style on every row of a rounds exercise only', async () => {
    const d = plainNames(withCardio([piece(0), piece(1)]));
    d.exercises[1]!.exercise = { ...d.exercises[1]!.exercise, cardioStyle: 'rounds' };
    const lines = await csvOf([d]);
    expect(lines.slice(1).map((l) => asRecord(l).cardio_style)).toEqual([
      '',
      '',
      'rounds',
      'rounds',
    ]);
    expect(lines[3]!.endsWith(',rounds')).toBe(true);
  });

  it('quotes the exercise note on a cardio row', async () => {
    const lines = await csvOf([plainNames(withCardio([piece(0)], { notes: 'Fan on, low' }))]);
    expect(lines[3]).toContain(',"Fan on, low",cardio,600,,mi,,,,,');
  });

  it('leaves out the pieces of a workout that is not finished', async () => {
    const lines = await csvOf([withCardio([piece(0)], { status: 'in_progress' })]);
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
