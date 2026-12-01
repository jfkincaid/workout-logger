import { describe, expect, it } from 'vitest';
import type { Equipment, Muscle } from '../model/types';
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

describe('built-in exercise list', () => {
  it('has about 100 entries', () => {
    expect(builtinExercises.length).toBeGreaterThanOrEqual(95);
    expect(builtinExercises.length).toBeLessThanOrEqual(130);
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
