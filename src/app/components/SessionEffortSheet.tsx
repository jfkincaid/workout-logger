import type { JSX } from 'preact';
import { Button, EFFORT_WORDS, Icon, Sheet, Stack } from '../../ui';

export interface SessionEffortSheetProps {
  open: boolean;
  /** The workout's current rating, if it has one. */
  current: number | undefined;
  /** `finish` is asked after Finish workout; `edit` is opened from the workout's page. */
  mode: 'finish' | 'edit';
  onPick: (n: number) => void;
  onClose: () => void;
  /** Edit mode only: removes the rating. */
  onClear?: () => void;
}

const NUMBERS = EFFORT_WORDS.map((_, i) => i);

/** The 0 to 10 list for "How hard was this workout?" (Foster's session-RPE). One tap picks. */
export function SessionEffortSheet({
  open,
  current,
  mode,
  onPick,
  onClose,
  onClear,
}: SessionEffortSheetProps): JSX.Element | null {
  const closeLabel =
    mode === 'finish' ? (current === undefined ? 'Not now' : `Keep ${current}`) : 'Cancel';
  return (
    <Sheet open={open} title="How hard was this workout?" onClose={onClose}>
      <Stack>
        <p class="effort-hint">Think of the whole workout.</p>
        <div class="effort-list">
          {NUMBERS.map((n) => {
            const words = EFFORT_WORDS[n] ?? '';
            const selected = n === current;
            return (
              <button
                key={n}
                type="button"
                class="effort-row"
                aria-pressed={selected}
                aria-label={words ? `${n} ${words}` : String(n)}
                onClick={() => onPick(n)}
              >
                <span class="effort-row__number">{n}</span>
                <span class="effort-row__words">{words}</span>
                {selected ? <Icon name="check" size={20} /> : null}
              </button>
            );
          })}
        </div>
        {mode === 'edit' && current !== undefined && onClear ? (
          <Button onClick={onClear}>Clear rating</Button>
        ) : null}
        <Button onClick={onClose}>{closeLabel}</Button>
      </Stack>
    </Sheet>
  );
}
