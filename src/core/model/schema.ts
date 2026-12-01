/** Version of the stored data shape. Bump it only together with a migration (docs section 6.4). */
export const DATA_SCHEMA_VERSION = 1;

export const TABLE_NAMES = {
  exercises: 'exercises',
  routines: 'routines',
  workouts: 'workouts',
  workoutExercises: 'workoutExercises',
  sets: 'sets',
  settings: 'settings',
  pluginData: 'pluginData',
  pluginMeta: 'pluginMeta',
  meta: 'meta',
} as const;

export type TableName = (typeof TABLE_NAMES)[keyof typeof TABLE_NAMES];
