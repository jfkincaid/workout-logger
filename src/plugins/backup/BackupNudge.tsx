import { useEffect, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { SlotProps } from '../../plugin-api';
import { Button, Stack } from '../../ui';
import { LAST_BACKUP_KEY } from './BackupScreen';

export const HIDDEN_UNTIL_KEY = 'nudgeHiddenUntil';
const DAY_MS = 24 * 60 * 60 * 1000;

/** The words to show, or null when no nudge is due. Pure so tests can cover every case. */
export function nudgeMessage(opts: {
  hasFinishedWorkout: boolean;
  lastBackupAt: string | undefined;
  nudgeDays: number;
  now: number;
}): string | null {
  const { hasFinishedWorkout, lastBackupAt, nudgeDays, now } = opts;
  if (!hasFinishedWorkout || nudgeDays <= 0) return null;
  const last = lastBackupAt === undefined ? NaN : Date.parse(lastBackupAt);
  if (Number.isNaN(last)) return "You haven't backed up yet";
  const days = Math.floor((now - last) / DAY_MS);
  return days > nudgeDays ? `Last backup was ${days} days ago` : null;
}

export function BackupNudge({ ctx }: SlotProps): JSX.Element | null {
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const now = ctx.platform.now();
      const hiddenUntil = await ctx.storage.get<number>(HIDDEN_UNTIL_KEY);
      if (typeof hiddenUntil === 'number' && hiddenUntil > now) return;
      const finished = await ctx.history.listWorkouts({ limit: 1 });
      const lastBackupAt = await ctx.storage.get<string>(LAST_BACKUP_KEY);
      const { backupNudgeDays } = await ctx.settings.core();
      const text = nudgeMessage({
        hasFinishedWorkout: finished.length > 0,
        lastBackupAt,
        nudgeDays: backupNudgeDays,
        now,
      });
      if (!cancelled) setMessage(text);
    })().catch((err: unknown) => ctx.log.warn('Backup nudge failed', err));
    return () => {
      cancelled = true;
    };
  }, [ctx]);

  if (message === null) return null;

  async function later(): Promise<void> {
    await ctx.storage.set(HIDDEN_UNTIL_KEY, ctx.platform.now() + DAY_MS);
    setMessage(null);
  }

  async function backUpNow(): Promise<void> {
    if (!ctx.backup) return;
    setBusy(true);
    try {
      const { name, blob } = await ctx.backup.createBackupBlob();
      const result = await ctx.platform.shareOrDownload({ name, blob });
      if (result !== 'cancelled') {
        await ctx.storage.set(LAST_BACKUP_KEY, new Date(ctx.platform.now()).toISOString());
        ctx.ui.toast(result === 'shared' ? 'Backup shared.' : 'Backup downloaded.');
        setMessage(null);
      }
    } catch (err) {
      ctx.log.error('Backup from the nudge failed', err);
      ctx.ui.toast("Couldn't make the backup.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside aria-label="Backup reminder">
      <Stack>
        <p>{message}</p>
        <Button variant="primary" disabled={busy} onClick={() => void backUpNow()}>
          Back up now
        </Button>
        <Button onClick={() => void later()}>Later</Button>
      </Stack>
    </aside>
  );
}
