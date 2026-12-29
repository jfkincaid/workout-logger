import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { RestorePreview, ScreenProps } from '../../plugin-api';
import { Button, Stack } from '../../ui';
import { buildSetsCsv, setsCsvFileName } from './csv';

export const LAST_BACKUP_KEY = 'lastBackupAt';

function message(err: unknown): string {
  return err instanceof Error && err.message ? err.message : 'Something went wrong.';
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

function workouts(n: number): string {
  return `${n} ${n === 1 ? 'workout' : 'workouts'}`;
}

/** Called after a restore or undo so the app starts fresh on the new data. */
export type Reload = () => void;

export interface BackupScreenOptions {
  reload?: Reload;
}

export function BackupScreen({
  ctx,
  reload = () => window.location.reload(),
}: ScreenProps & BackupScreenOptions): JSX.Element {
  const backup = ctx.backup;
  const [lastBackup, setLastBackup] = useState<string | undefined>();
  const [canUndo, setCanUndo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<RestorePreview | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void ctx.storage.get<string>(LAST_BACKUP_KEY).then(setLastBackup);
    void backup?.canUndoRestore().then(setCanUndo);
  }, [ctx, backup]);

  if (!backup) {
    return <p>Backup isn't available in this version of the app.</p>;
  }

  async function backUpNow(): Promise<void> {
    if (!backup) return;
    setBusy(true);
    setError(null);
    try {
      const { name, blob } = await backup.createBackupBlob();
      const result = await ctx.platform.shareOrDownload({ name, blob });
      if (result !== 'cancelled') {
        const at = new Date(ctx.platform.now()).toISOString();
        await ctx.storage.set(LAST_BACKUP_KEY, at);
        setLastBackup(at);
        ctx.ui.toast(result === 'shared' ? 'Backup shared.' : 'Backup downloaded.');
      }
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function exportCsv(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      const blob = await buildSetsCsv({ history: ctx.history });
      const name = setsCsvFileName(ctx.platform.now());
      const result = await ctx.platform.shareOrDownload({ name, blob });
      if (result !== 'cancelled') {
        ctx.ui.toast(result === 'shared' ? 'CSV shared.' : 'CSV downloaded.');
      }
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function choose(e: Event): Promise<void> {
    if (!backup) return;
    const picked = (e.currentTarget as HTMLInputElement).files?.[0] ?? null;
    setPreview(null);
    setFile(null);
    setError(null);
    if (!picked) return;
    try {
      setPreview(await backup.previewRestore(picked));
      setFile(picked);
    } catch (err) {
      setError(message(err));
    }
  }

  function cancelRestore(): void {
    setFile(null);
    setPreview(null);
    if (input.current) input.current.value = '';
  }

  async function replaceAll(): Promise<void> {
    if (!backup || !file) return;
    const ok = await ctx.ui.confirm({
      title: 'Replace all my data?',
      message:
        'Everything now in the app is replaced by this backup. You can undo it afterwards.' +
        (canUndo ? ' Your earlier undo copy will be replaced.' : ''),
      confirmLabel: 'Replace all my data',
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      await backup.restore(file);
      reload();
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }

  async function undo(): Promise<void> {
    if (!backup) return;
    const ok = await ctx.ui.confirm({
      title: 'Undo last restore?',
      message: 'This puts back the data you had before the last restore.',
      confirmLabel: 'Undo restore',
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      await backup.undoRestore();
      reload();
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }

  return (
    <section>
      <h2>Backup &amp; export</h2>
      <Stack>
        <p>{lastBackup ? `Last backup: ${formatDate(lastBackup)}` : 'No backup yet.'}</p>
        <Button variant="primary" disabled={busy} onClick={() => void backUpNow()}>
          Back up now (JSON)
        </Button>

        <Button disabled={busy} onClick={() => void exportCsv()}>
          Export sets (CSV)
        </Button>

        <h3>Restore from backup</h3>
        <Button disabled={busy} onClick={() => input.current?.click()}>
          Choose a backup file
        </Button>
        <input
          ref={input}
          class="visually-hidden"
          type="file"
          aria-label="Choose a backup file"
          accept=".json,application/json"
          disabled={busy}
          onChange={(e) => void choose(e)}
        />

        {preview && (
          <div>
            <p>
              Backup from {formatDate(preview.exportedAt)}: {preview.counts.workouts} workouts,{' '}
              {preview.counts.sets} sets, {preview.counts.exercises} exercises,{' '}
              {preview.counts.routines} routines.
            </p>
            <p>
              Now in the app: {preview.currentCounts.workouts} workouts,{' '}
              {preview.currentCounts.sets} sets, {preview.currentCounts.exercises} exercises,{' '}
              {preview.currentCounts.routines} routines.
            </p>
            {preview.hasInProgressWorkout && (
              <p role="alert">You have an unfinished workout. It will be lost.</p>
            )}
            {preview.counts.workouts < preview.currentCounts.workouts && (
              <p role="alert">
                This backup has {workouts(preview.counts.workouts)} and this phone has{' '}
                {preview.currentCounts.workouts}. Restoring removes the workouts that aren't in the
                file.
              </p>
            )}
            <p>
              <Button disabled={busy} onClick={() => void backUpNow()}>
                Back up this phone first
              </Button>
            </p>
            <Button variant="danger" disabled={busy} onClick={() => void replaceAll()}>
              Replace all my data
            </Button>{' '}
            <Button disabled={busy} onClick={cancelRestore}>
              Cancel
            </Button>
          </div>
        )}

        {canUndo && (
          <Button disabled={busy} onClick={() => void undo()}>
            Undo last restore
          </Button>
        )}

        {error && <p role="alert">{error}</p>}
      </Stack>
    </section>
  );
}
