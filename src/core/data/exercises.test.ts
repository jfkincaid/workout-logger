import { describe, expect, it } from 'vitest';
import type { CardioSetting, Equipment, Muscle } from '../model/types';
import { builtinExercises } from './seed';

const EQUIPMENT: Equipment[] = [
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'smith',
  'kettlebell',
  'bodyweight',
  'band',
  'other',
];
const MUSCLES: Muscle[] = [
  'chest',
  'back',
  'lats',
  'traps',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'lower_back',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'abductors',
  'calves',
  'full_body',
  'other',
];

const REQUIRED: Record<string, string[]> = {
  barbell: [
    'Back Squat',
    'Front Squat',
    'Deadlift',
    'Romanian Deadlift',
    'Bench Press',
    'Incline Bench Press',
    'Overhead Press',
    'Bent-Over Row',
    'Hip Thrust',
    'Curl',
    'Good Morning',
    'Shrug',
  ],
  dumbbell: [
    'Bench Press',
    'Incline Bench Press',
    'Shoulder Press',
    'Lateral Raise',
    'Rear Delt Fly',
    'One-Arm Row',
    'Curl',
    'Hammer Curl',
    'Overhead Triceps Extension',
    'Goblet Squat',
    'Bulgarian Split Squat',
    'Lunge',
    'Romanian Deadlift',
    'Fly',
    'Shrug',
  ],
  machine: [
    'Leg Press',
    'Hack Squat',
    'Leg Extension',
    'Seated Leg Curl',
    'Lying Leg Curl',
    'Chest Press',
    'Pec Deck',
    'Shoulder Press',
    'Seated Row',
    'Lat Pulldown',
    'Hip Abduction',
    'Hip Adduction',
    'Standing Calf Raise',
    'Seated Calf Raise',
    'Assisted Pull-Up',
    'Preacher Curl',
    'Triceps Dip',
    'Glute Kickback',
  ],
  cable: [
    'Triceps Pushdown',
    'Overhead Triceps Extension',
    'Curl',
    'Face Pull',
    'Seated Row',
    'Lat Pulldown',
    'Crossover',
    'Lateral Raise',
    'Woodchopper',
    'Crunch',
    'Pull-Through',
  ],
  smith: ['Squat', 'Bench Press', 'Incline Press', 'Shoulder Press'],
  bodyweight: [
    'Pull-Up',
    'Chin-Up',
    'Push-Up',
    'Dip',
    'Inverted Row',
    'Plank',
    'Hanging Leg Raise',
    'Back Extension',
    'Crunch',
  ],
  kettlebell: ['Swing', 'Goblet Squat'],
};

const PRESETS: Record<string, { weightMeans?: string; sides?: string }> = {
  'Bench Press (Dumbbell)': { weightMeans: 'each' },
  'Incline Bench Press (Dumbbell)': { weightMeans: 'each' },
  'Shoulder Press (Dumbbell)': { weightMeans: 'each' },
  'Lateral Raise (Dumbbell)': { weightMeans: 'each' },
  'Rear Delt Fly (Dumbbell)': { weightMeans: 'each' },
  'Curl (Dumbbell)': { weightMeans: 'each' },
  'Hammer Curl (Dumbbell)': { weightMeans: 'each' },
  'Romanian Deadlift (Dumbbell)': { weightMeans: 'each' },
  'Fly (Dumbbell)': { weightMeans: 'each' },
  'Shrug (Dumbbell)': { weightMeans: 'each' },
  'One-Arm Row (Dumbbell)': { sides: 'unilateral' },
  'Bulgarian Split Squat (Dumbbell)': { weightMeans: 'each', sides: 'unilateral' },
  'Lunge (Dumbbell)': { weightMeans: 'each', sides: 'unilateral' },
  'Overhead Triceps Extension (Dumbbell)': {},
  'Goblet Squat (Dumbbell)': {},
  'Hip Thrust (Dumbbell)': {},
  'Crossover (Cable)': { weightMeans: 'each' },
  'Lateral Raise (Cable)': { sides: 'unilateral' },
  'Woodchopper (Cable)': { sides: 'unilateral' },
  'Glute Kickback (Machine)': { sides: 'unilateral' },
};

describe('built-in loading presets', () => {
  it('gives every named entry exactly the listed values', () => {
    for (const [name, want] of Object.entries(PRESETS)) {
      const entry = builtinExercises.find((e) => e.name === name);
      expect(entry, `missing ${name}`).toBeDefined();
      const got: Record<string, unknown> = {};
      if (entry!.weightMeans !== undefined) got.weightMeans = entry!.weightMeans;
      if (entry!.sides !== undefined) got.sides = entry!.sides;
      expect(got, name).toEqual(want);
      expect('weightMeans' in entry! && entry!.weightMeans === undefined).toBe(false);
    }
  });

  it('makes One-Arm, Split Squat and Lunge entries unilateral', () => {
    for (const e of builtinExercises) {
      if (/One-Arm|Split Squat|Lunge/.test(e.name)) expect(e.sides, e.name).toBe('unilateral');
    }
  });

  it('never marks barbell, smith or bodyweight entries as each', () => {
    for (const e of builtinExercises) {
      if (['barbell', 'smith', 'bodyweight'].includes(e.equipment)) {
        expect(e.weightMeans, e.name).toBeUndefined();
      }
    }
  });

  it('uses only the two allowed values', () => {
    for (const e of builtinExercises) {
      if (e.weightMeans !== undefined) expect(e.weightMeans).toBe('each');
      if (e.sides !== undefined) expect(e.sides).toBe('unilateral');
    }
  });
});

const CARDIO: Record<string, CardioSetting[] | undefined> = {
  'walk-treadmill': ['speed', 'incline'],
  'run-treadmill': ['speed', 'incline'],
  'walk-outdoor': undefined,
  'run-outdoor': undefined,
  'elliptical-machine': ['level', 'incline'],
  'bike-stationary': ['level'],
  'rower-machine': ['level'],
  'stair-climber-machine': ['level'],
  'boxing-heavy-bag': undefined,
  'boxing-pads': undefined,
  'boxing-sparring': undefined,
  shadowboxing: undefined,
};

describe('built-in cardio exercises', () => {
  it('marks exactly the twelve listed entries as cardio', () => {
    const cardio = builtinExercises.filter((e) => e.type === 'cardio').map((e) => e.key);
    expect(cardio.sort()).toEqual(Object.keys(CARDIO).sort());
  });

  it('gives each the listed settings, in order', () => {
    for (const [key, settings] of Object.entries(CARDIO)) {
      const entry = builtinExercises.find((e) => e.key === key);
      expect(entry?.cardioSettings, key).toEqual(settings);
      expect('cardioSettings' in entry!, key).toBe(settings !== undefined);
    }
  });

  it('leaves type and cardioSettings off every strength entry', () => {
    for (const e of builtinExercises) {
      if (e.key in CARDIO) continue;
      expect('type' in e || 'cardioSettings' in e, e.name).toBe(false);
    }
  });
});

describe('built-in rounds exercises', () => {
  it('marks exactly the four boxing entries, all cardio, as rounds', () => {
    const styled = builtinExercises.filter((e) => 'cardioStyle' in e);
    expect(styled.map((e) => e.key).sort()).toEqual([
      'boxing-heavy-bag',
      'boxing-pads',
      'boxing-sparring',
      'shadowboxing',
    ]);
    for (const e of styled) {
      expect(e.cardioStyle, e.key).toBe('rounds');
      expect(e.type, e.key).toBe('cardio');
    }
  });
});

describe('built-in exercise list', () => {
  it('has about 100 entries', () => {
    expect(builtinExercises.length).toBeGreaterThanOrEqual(95);
    expect(builtinExercises.length).toBeLessThanOrEqual(130);
  });

  it('has 113 entries', () => {
    expect(builtinExercises).toHaveLength(113);
  });

  it('has unique, kebab-case keys', () => {
    const keys = builtinExercises.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(k).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('has unique, non-empty names', () => {
    const names = builtinExercises.map((e) => e.name.trim().toLowerCase());
    expect(new Set(names).size).toBe(names.length);
    for (const e of builtinExercises) expect(e.name.trim()).not.toBe('');
  });

  it('uses only valid equipment and muscles', () => {
    for (const e of builtinExercises) {
      expect(EQUIPMENT).toContain(e.equipment);
      expect(MUSCLES).toContain(e.primaryMuscle);
      expect(e.secondaryMuscles).not.toContain(e.primaryMuscle);
      for (const m of e.secondaryMuscles) expect(MUSCLES).toContain(m);
    }
  });

  it('includes the required staples', () => {
    const present = new Set(builtinExercises.map((e) => `${e.equipment}|${e.name}`));
    const label = (eq: string, base: string): string[] =>
      eq === 'smith'
        ? [`smith|${base} (Smith Machine)`]
        : [`${eq}|${base} (${eq[0]!.toUpperCase()}${eq.slice(1)})`];
    for (const [eq, bases] of Object.entries(REQUIRED)) {
      for (const base of bases) {
        const candidates = label(eq, base);
        if (eq === 'machine' && base === 'Triceps Dip')
          candidates.push('machine|Triceps Dip (Machine)');
        expect(
          candidates.some((c) => present.has(c)),
          `missing ${eq}: ${base}`,
        ).toBe(true);
      }
    }
  });
});
