import type { DataSnapshot } from '../../../storage/repository';
import type { Exercise, Routine, Workout, WorkoutExercise, WorkoutSet } from '../../model/types';

const T0 = Date.parse('2026-03-02T17:00:00.000Z');
const iso = (ms: number): string => new Date(ms).toISOString();

/**
 * Made-up data only: 5 exercises (one archived, one custom set to each side and one side at a time, two cardio, one of them logged in rounds, each with two pieces in one workout), 2 routines, 10 finished workouts and one
 * in-progress workout, a kg set, every optional field (notes, restSeconds, a session effort rating) used once, plugin data.
 */
export function makeFixture(): DataSnapshot {
  const exercises: Exercise[] = [
    ['ex-bench', 'Bench Press (Barbell)', 'barbell', 'chest', 'builtin', false],
    ['ex-squat', 'Squat (Barbell)', 'barbell', 'quads', 'builtin', false],
    ['ex-old', 'Old Machine Press', 'machine', 'chest', 'builtin', true],
    ['ex-custom', 'Garage Curl', 'dumbbell', 'biceps', 'custom', false],
  ].map(([id, name, equipment, primaryMuscle, source, archived]) => ({
    id: id as string,
    name: name as string,
    equipment: equipment as Exercise['equipment'],
    primaryMuscle: primaryMuscle as Exercise['primaryMuscle'],
    secondaryMuscles: source === 'custom' ? ['forearms'] : [],
    ...(id === 'ex-custom'
      ? { weightMeans: 'each' as const, sides: 'unilateral' as const, notes: 'Use the 15 lb bar' }
      : {}),
    source: source as Exercise['source'],
    ...(source === 'builtin' ? { builtinKey: (id as string).replace('ex-', 'key-') } : {}),
    archived: archived as boolean,
    createdAt: iso(T0),
    updatedAt: iso(T0),
  }));

  exercises.push({
    id: 'ex-cardio',
    name: 'Basement Treadmill',
    equipment: 'machine',
    primaryMuscle: 'full_body',
    secondaryMuscles: [],
    type: 'cardio',
    cardioSettings: ['speed', 'incline'],
    source: 'custom',
    archived: false,
    createdAt: iso(T0),
    updatedAt: iso(T0),
  });

  exercises.push({
    id: 'ex-rounds',
    name: 'Garage Heavy Bag',
    equipment: 'other',
    primaryMuscle: 'full_body',
    secondaryMuscles: [],
    type: 'cardio',
    cardioStyle: 'rounds',
    source: 'custom',
    archived: false,
    createdAt: iso(T0),
    updatedAt: iso(T0),
  });

  const routines: Routine[] = [
    {
      id: 'rt-push',
      name: 'Push Day',
      items: [
        { id: 'ri-1', exerciseId: 'ex-bench', order: 0, targetSets: 3, targetReps: 8 },
        { id: 'ri-2', exerciseId: 'ex-custom', order: 1, restSeconds: 60, notes: 'slow' },
      ],
      archived: false,
      createdAt: iso(T0),
      updatedAt: iso(T0),
    },
    {
      id: 'rt-legs',
      name: 'Leg Day',
      items: [{ id: 'ri-3', exerciseId: 'ex-squat', order: 0 }],
      archived: true,
      notes: 'old plan',
      createdAt: iso(T0),
      updatedAt: iso(T0),
    },
  ];

  const workouts: Workout[] = [];
  const workoutExercises: WorkoutExercise[] = [];
  const sets: WorkoutSet[] = [];
  for (let i = 0; i < 10; i++) {
    const start = T0 + i * 86_400_000;
    const id = `w-${i}`;
    const weId = `we-${i}`;
    workouts.push({
      id,
      status: 'finished',
      ...(i % 2 === 0 ? { name: 'Push Day' } : {}),
      ...(i === 1 ? { notes: 'Felt strong, "easy" warm-up,\nsecond line' } : {}),
      routineId: i % 2 === 0 ? 'rt-push' : null,
      startedAt: iso(start),
      finishedAt: iso(start + 3_600_000),
      localDate: iso(start).slice(0, 10),
      timeZone: 'America/New_York',
      pauses:
        i === 1
          ? [
              {
                startedAt: iso(start + 1_800_000),
                endedAt: iso(start + 2_100_000),
                reason: 'paused',
              },
            ]
          : [],
      ...(i === 5 ? { sessionEffort: 7, sessionEffortAt: iso(start + 3_700_000) } : {}),
      updatedAt: iso(start + 3_600_000),
    });
    workoutExercises.push({
      id: weId,
      workoutId: id,
      exerciseId: i % 3 === 0 ? 'ex-squat' : 'ex-bench',
      order: 0,
      routineItemId: i % 2 === 0 ? 'ri-1' : null,
      ...(i === 2 ? { restSeconds: 120, notes: 'Pause each rep' } : {}),
    });
    for (let n = 0; n < 3; n++) {
      const at = iso(start + (n + 1) * 300_000);
      const kg = i === 4 && n === 2;
      sets.push({
        id: `s-${i}-${n}`,
        workoutId: id,
        workoutExerciseId: weId,
        exerciseId: i % 3 === 0 ? 'ex-squat' : 'ex-bench',
        order: n,
        kind: n === 0 ? 'warmup' : 'working',
        weight: kg ? 60 : 45 + n * 20,
        weightUnit: kg ? 'kg' : 'lb',
        reps: 8 - n,
        rir: n === 0 ? null : 2,
        ...(i === 3 && n === 1 ? { notes: 'grip slipped, a "bad" one' } : {}),
        completedAt: at,
        createdAt: at,
        updatedAt: at,
      });
    }
  }

  // Cardio after the lifting in one finished workout: a piece with every field, and one with only time.
  const cardioStart = T0 + 6 * 86_400_000;
  const cardioAt = (minutes: number): string => iso(cardioStart + minutes * 60_000);
  const times = (minutes: number) => ({
    completedAt: cardioAt(minutes),
    createdAt: cardioAt(minutes),
    updatedAt: cardioAt(minutes),
  });
  workoutExercises.push({
    id: 'we-cardio',
    workoutId: 'w-6',
    exerciseId: 'ex-cardio',
    order: 1,
    routineItemId: null,
    pieces: [
      {
        id: 'p-1',
        order: 0,
        seconds: 600,
        distance: 0.5,
        distanceUnit: 'mi',
        speed: 3,
        incline: 10,
        level: 4,
        effort: 6,
        startedAt: cardioAt(20), // timed: completedAt minus its 600 seconds
        ...times(30),
      },
      {
        id: 'p-2',
        order: 1,
        seconds: 90,
        distance: null,
        distanceUnit: 'mi',
        speed: null,
        incline: null,
        level: null,
        effort: null,
        ...times(32),
      },
    ],
  });

  // Two boxing rounds in another finished workout: one rated, one with every optional field empty.
  const round = (order: number, effort: number | null) => {
    const at = iso(T0 + 7 * 86_400_000 + (40 + order * 4) * 60_000);
    return {
      id: `r-${order + 1}`,
      order,
      seconds: 180,
      distance: null,
      distanceUnit: 'mi' as const,
      speed: null,
      incline: null,
      level: null,
      effort,
      completedAt: at,
      createdAt: at,
      updatedAt: at,
    };
  };
  workoutExercises.push({
    id: 'we-rounds',
    workoutId: 'w-7',
    exerciseId: 'ex-rounds',
    order: 1,
    routineItemId: null,
    pieces: [round(0, 7), round(1, null)],
  });

  // One workout still in progress (no finish time) with one logged set.
  const liveStart = T0 + 10 * 86_400_000;
  workouts.push({
    id: 'w-live',
    status: 'in_progress',
    routineId: null,
    startedAt: iso(liveStart),
    finishedAt: null,
    localDate: iso(liveStart).slice(0, 10),
    timeZone: 'America/New_York',
    pauses: [{ startedAt: iso(liveStart + 600_000), endedAt: null, reason: 'paused' }],
    updatedAt: iso(liveStart + 300_000),
  });
  workoutExercises.push({
    id: 'we-live',
    workoutId: 'w-live',
    exerciseId: 'ex-custom',
    order: 0,
    routineItemId: null,
  });
  sets.push({
    id: 's-live-0',
    workoutId: 'w-live',
    workoutExerciseId: 'we-live',
    exerciseId: 'ex-custom',
    order: 0,
    kind: 'working',
    weight: 25,
    weightUnit: 'lb',
    reps: 12,
    rir: 1,
    completedAt: iso(liveStart + 300_000),
    createdAt: iso(liveStart + 300_000),
    updatedAt: iso(liveStart + 300_000),
  });

  return {
    exercises,
    routines,
    workouts,
    workoutExercises,
    sets,
    settings: [
      { key: 'core.weightUnit', value: 'lb' },
      { key: 'core.lastBackupAt', value: null },
      { key: 'plugin.rest-timer.autoStart', value: true },
    ],
    pluginData: [
      { pluginId: 'rest-timer', key: 'last', value: { seconds: 90 }, updatedAt: iso(T0) },
      { pluginId: 'notes-demo', key: 'list', value: ['a', 'b'], updatedAt: iso(T0) },
    ],
    pluginMeta: [
      { pluginId: 'rest-timer', dataVersion: 1 },
      { pluginId: 'notes-demo', dataVersion: 0 },
    ],
  };
}
