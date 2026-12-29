import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type {
  CardioSetting,
  Equipment,
  Exercise,
  ExerciseType,
  Muscle,
  Sides,
  WeightMeans,
} from '../../core/model/types';
import { normalizeName, NOTES_MAX_LENGTH } from '../../core/model/validation';
import { useExtensionList, usePluginHost } from '../../plugin-host/extensionPoints';
import { Button, Chip, Stack, confirm, showToast } from '../../ui';
import { EQUIPMENT, MUSCLES, label } from '../components/ExerciseFilters';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';
import { goBack as goBackTo } from '../back';
import { useRoute } from '../router';

interface ExerciseData {
  exercise: Exercise | null;
  others: Exercise[];
  hasSets: boolean;
}

interface Draft {
  name: string;
  equipment: Equipment;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  weightMeans: WeightMeans;
  sides: Sides;
  type: ExerciseType;
  cardioSettings: CardioSetting[];
  notes: string;
}

const CARDIO_SETTINGS: { value: CardioSetting; label: string }[] = [
  { value: 'speed', label: 'Speed (mph)' },
  { value: 'incline', label: 'Incline (%)' },
  { value: 'level', label: 'Level' },
];

/** "speed", "speed and incline", "speed, incline and level". */
const sentenceList = (words: string[]): string =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

const NEW_DRAFT: Draft = {
  name: '',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  weightMeans: 'total',
  sides: 'bilateral',
  type: 'strength',
  cardioSettings: [],
  notes: '',
};

const toDraft = (e: Exercise): Draft => ({
  name: e.name,
  equipment: e.equipment,
  primaryMuscle: e.primaryMuscle,
  secondaryMuscles: [...e.secondaryMuscles],
  weightMeans: e.weightMeans ?? 'total',
  sides: e.sides ?? 'bilateral',
  type: e.type ?? 'strength',
  cardioSettings: [...(e.cardioSettings ?? [])],
  notes: e.notes ?? '',
});

const comparable = (name: string): string => name.trim().replace(/\s+/g, ' ').toLowerCase();

/** Back to the screen the person came from; straight to the Library when the app opened here. */
function goBack(): void {
  goBackTo({ fallback: '/library', useHistory: true });
}

const BACK = (
  <a
    class="back-link"
    href="#/library"
    onClick={(e) => {
      e.preventDefault();
      goBack();
    }}
  >
    <span aria-hidden="true">‹</span>
    Back
  </a>
);

function Segmented<T extends string>(props: {
  legend: string;
  value: T;
  options: { value: T; label: string; help?: string }[];
  onChange: (value: T) => void;
}): JSX.Element {
  return (
    <fieldset>
      <legend>{props.legend}</legend>
      <div role="group" aria-label={props.legend}>
        {props.options.map((o) => (
          <Chip
            key={o.value}
            label={o.label}
            selected={props.value === o.value}
            onClick={() => props.onChange(o.value)}
          />
        ))}
      </div>
      {props.options.some((o) => o.help) && (
        <small>{props.options.find((o) => o.value === props.value)?.help}</small>
      )}
    </fieldset>
  );
}

/** One exercise: a form for a custom exercise (or a new one at `#/library/new`), read-only for built-ins. */
export function ExerciseEditScreen(): JSX.Element {
  const core = useCore();
  const route = useRoute();
  const id = route.name === 'exercise' ? route.id : '';
  const isNew = id === 'new';
  const { extensions } = usePluginHost();
  const screens = useExtensionList(extensions.screens);
  const [draft, setDraft] = useState<Draft>(NEW_DRAFT);
  const [loadedFor, setLoadedFor] = useState('');

  const { data, error } = useQuery<ExerciseData>(
    async () => {
      const all = await core.exercises.list({ includeArchived: true });
      if (isNew) return { exercise: null, others: all, hasSets: false };
      const exercise = all.find((e) => e.id === id) ?? null;
      const sets = exercise ? await core.repository.listSets({ exerciseId: id, limit: 1 }) : [];
      return {
        exercise,
        others: all.filter((e) => e.id !== id),
        hasSets: sets.length > 0,
      };
    },
    [id],
    { events: ['exercise.changed', 'data.restored'] },
  );

  // Fill the form once per exercise, so a reload after saving doesn't overwrite typing.
  useEffect(() => {
    if (isNew && loadedFor !== 'new') {
      setDraft(NEW_DRAFT);
      setLoadedFor('new');
    } else if (data?.exercise && loadedFor !== data.exercise.id) {
      setDraft(toDraft(data.exercise));
      setLoadedFor(data.exercise.id);
    }
  }, [isNew, data, loadedFor]);

  /** Runs the action; returns its result, or null (after a toast) when it failed. */
  const run = async <T extends object>(action: () => Promise<T>): Promise<T | null> => {
    try {
      return await action();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Something went wrong');
      return null;
    }
  };

  if (error && !data) return <p role="alert">Could not load the exercise.</p>;
  if (!data) return <section>{BACK}</section>;
  // Wait until the form holds this exercise's values, so nothing typed gets overwritten.
  const ready = isNew
    ? loadedFor === 'new'
    : data.exercise === null || loadedFor === data.exercise.id;
  if (!ready) return <section>{BACK}</section>;
  if (!isNew && !data.exercise) {
    return (
      <section>
        {BACK}
        <h2>Exercise not found</h2>
      </section>
    );
  }

  const exercise = data.exercise;
  const hasHistoryScreen = screens.some((s) => s.pluginId === 'history' && s.def.id === 'exercise');
  const history = exercise && hasHistoryScreen && (
    <p>
      <a href={`#/p/history/exercise/${encodeURIComponent(exercise.id)}`}>History</a>
    </p>
  );

  const toggleArchive = async (e: Exercise): Promise<void> => {
    if (e.archived) {
      await run(() => core.exercises.unarchive(e.id));
      return;
    }
    const ok = await confirm({
      title: 'Archive this exercise?',
      message:
        'It leaves the exercise picker. Past workouts and routines keep it, and you can unarchive it later.',
      confirmLabel: 'Archive',
    });
    if (ok) await run(() => core.exercises.archive(e.id));
  };

  // Built-in exercises can't be edited: show what they are, and let the person archive them.
  if (exercise && exercise.source === 'builtin') {
    return (
      <section>
        {BACK}
        <h2>{exercise.name}</h2>
        {exercise.archived && <p>Archived</p>}
        {exercise.type === 'cardio' && <p>Cardio</p>}
        {exercise.cardioSettings && exercise.cardioSettings.length > 0 && (
          <p>Logs {sentenceList(exercise.cardioSettings)}</p>
        )}
        <p>Equipment: {label(exercise.equipment)}</p>
        <p>Primary muscle: {label(exercise.primaryMuscle)}</p>
        {exercise.secondaryMuscles.length > 0 && (
          <p>Secondary muscles: {exercise.secondaryMuscles.map(label).join(', ')}</p>
        )}
        {exercise.weightMeans === 'each' && <p>Weight: each side</p>}
        {exercise.sides === 'unilateral' && <p>One side at a time</p>}
        {exercise.notes && <p>{exercise.notes}</p>}
        {history}
        <Button onClick={() => void toggleArchive(exercise)}>
          {exercise.archived ? 'Unarchive' : 'Archive'}
        </Button>
      </section>
    );
  }

  const cleanName = normalizeName(draft.name);
  const duplicate =
    cleanName !== null &&
    (exercise === null || comparable(cleanName) !== comparable(exercise.name)) &&
    data.others.some((o) => comparable(o.name) === comparable(cleanName));
  const set = <K extends keyof Draft>(key: K, value: Draft[K]): void =>
    setDraft((d) => ({ ...d, [key]: value }));
  const toggleSecondary = (m: Muscle): void =>
    set(
      'secondaryMuscles',
      draft.secondaryMuscles.includes(m)
        ? draft.secondaryMuscles.filter((x) => x !== m)
        : [...draft.secondaryMuscles, m],
    );

  const isCardio = draft.type === 'cardio';
  // Keeps the list in the order the boxes are shown, however they were ticked.
  const toggleSetting = (setting: CardioSetting): void =>
    set(
      'cardioSettings',
      CARDIO_SETTINGS.map((s) => s.value).filter(
        (v) => draft.cardioSettings.includes(v) !== (v === setting),
      ),
    );

  const save = async (): Promise<void> => {
    const input = {
      name: draft.name,
      equipment: draft.equipment,
      primaryMuscle: draft.primaryMuscle,
      secondaryMuscles: draft.secondaryMuscles.filter((m) => m !== draft.primaryMuscle),
      type: draft.type,
      ...(isCardio
        ? { cardioSettings: draft.cardioSettings }
        : { weightMeans: draft.weightMeans, sides: draft.sides }),
      notes: draft.notes,
    };
    const saved = await run(() =>
      exercise ? core.exercises.editCustom(exercise.id, input) : core.exercises.createCustom(input),
    );
    if (saved) {
      showToast('Saved');
      if (exercise) setDraft(toDraft(saved));
      else goBack();
    }
  };

  return (
    <section>
      {BACK}
      <h2>{exercise ? exercise.name : 'New exercise'}</h2>
      {exercise?.archived && <p>Archived</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Stack>
          {exercise ? (
            <p>Type: {isCardio ? 'Cardio' : 'Strength'}</p>
          ) : (
            <Segmented<ExerciseType>
              legend="Type"
              value={draft.type}
              options={[
                { value: 'strength', label: 'Strength' },
                { value: 'cardio', label: 'Cardio' },
              ]}
              onChange={(v) => set('type', v)}
            />
          )}
          <label>
            Name
            <input
              type="text"
              value={draft.name}
              maxLength={80}
              onInput={(e) => set('name', e.currentTarget.value)}
            />
          </label>
          {duplicate && <p role="status">You already have an exercise with this name.</p>}
          <label>
            Equipment
            <select
              value={draft.equipment}
              onChange={(e) => set('equipment', e.currentTarget.value as Equipment)}
            >
              {EQUIPMENT.map((v) => (
                <option key={v} value={v}>
                  {label(v)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Primary muscle
            <select
              value={draft.primaryMuscle}
              onChange={(e) => set('primaryMuscle', e.currentTarget.value as Muscle)}
            >
              {MUSCLES.map((v) => (
                <option key={v} value={v}>
                  {label(v)}
                </option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>Secondary muscles</legend>
            <div role="group" aria-label="Secondary muscles">
              {MUSCLES.filter((m) => m !== draft.primaryMuscle).map((m) => (
                <Chip
                  key={m}
                  label={label(m)}
                  selected={draft.secondaryMuscles.includes(m)}
                  onClick={() => toggleSecondary(m)}
                />
              ))}
            </div>
          </fieldset>
          {isCardio ? (
            <fieldset>
              <legend>Settings to log</legend>
              <Stack>
                {CARDIO_SETTINGS.map((s) => (
                  <label key={s.value}>
                    <input
                      type="checkbox"
                      checked={draft.cardioSettings.includes(s.value)}
                      onChange={() => toggleSetting(s.value)}
                    />{' '}
                    {s.label}
                  </label>
                ))}
                <small class="muted">
                  Pick the ones your machine shows. You can leave them all off.
                </small>
              </Stack>
            </fieldset>
          ) : (
            <>
              <Segmented<WeightMeans>
                legend="Weight is"
                value={draft.weightMeans}
                options={[
                  {
                    value: 'total',
                    label: 'Total',
                    help: 'Total: the weight you enter is everything you lift, such as the bar plus all plates.',
                  },
                  {
                    value: 'each',
                    label: 'Each side',
                    help: 'Each side: one dumbbell, one cable stack or one side of a plate-loaded machine.',
                  },
                ]}
                onChange={(v) => set('weightMeans', v)}
              />
              <Segmented<Sides>
                legend="How you do it"
                value={draft.sides}
                options={[
                  {
                    value: 'bilateral',
                    label: 'Both sides together',
                    help: 'Both sides together: both arms or legs work at once, so each rep counts once.',
                  },
                  {
                    value: 'unilateral',
                    label: 'One side at a time',
                    help: 'Reps count per side.',
                  },
                ]}
                onChange={(v) => set('sides', v)}
              />
            </>
          )}
          {data.hasSets && <small>This changes how this exercise's past sets read.</small>}
          <label>
            Notes
            <textarea
              value={draft.notes}
              rows={3}
              maxLength={NOTES_MAX_LENGTH}
              onInput={(e) => set('notes', e.currentTarget.value)}
            />
          </label>
          <Button type="submit" variant="primary" disabled={duplicate}>
            {exercise ? 'Save' : 'Create exercise'}
          </Button>
        </Stack>
      </form>
      {history}
      {exercise && (
        <Button onClick={() => void toggleArchive(exercise)}>
          {exercise.archived ? 'Unarchive' : 'Archive'}
        </Button>
      )}
    </section>
  );
}
