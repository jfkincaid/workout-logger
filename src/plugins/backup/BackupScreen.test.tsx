import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import type { BackupApi, PluginContext, RestorePreview } from '../../plugin-api';
import { BackupScreen } from './BackupScreen';
import backupPlugin from './index';
import { registry } from '../registry';

// Made-up fixture: a tiny file the fake backup service "reads".
const fixture = new File(['{"made":"up"}'], 'workout-logger-backup-2026-12-01.json', {
  type: 'application/json',
});

const preview: RestorePreview = {
  schemaVersion: 1,
  exportedAt: '2026-12-01T10:00:00.000Z',
  counts: { exercises: 4, routines: 2, workouts: 10, sets: 55 },
  currentCounts: { exercises: 3, routines: 0, workouts: 1, sets: 5 },
  hasInProgressWorkout: true,
};

function setup(
  opts: {
    confirm?: boolean;
    canUndo?: boolean;
    shared?: 'shared' | 'cancelled';
    fileWorkouts?: number;
    phoneWorkouts?: number;
  } = {},
) {
  const backup: BackupApi = {
    createBackupBlob: vi.fn(async () => ({ name: 'b.json', blob: new Blob(['{}']) })),
    previewRestore: vi.fn(async () => ({
      ...preview,
      counts: { ...preview.counts, workouts: opts.fileWorkouts ?? preview.counts.workouts },
      currentCounts: {
        ...preview.currentCounts,
        workouts: opts.phoneWorkouts ?? preview.currentCounts.workouts,
      },
    })),
    restore: vi.fn(async () => undefined),
    canUndoRestore: vi.fn(async () => opts.canUndo ?? false),
    undoRestore: vi.fn(async () => undefined),
  };
  const store = new Map<string, unknown>();
  const confirm = vi.fn(async () => opts.confirm ?? true);
  const ctx = {
    pluginId: 'backup',
    backup,
    ui: { confirm, toast: vi.fn() },
    storage: {
      get: async (k: string) => store.get(k),
      set: async (k: string, v: unknown) => void store.set(k, v),
    },
    platform: {
      now: () => Date.parse('2026-12-02T09:00:00Z'),
      shareOrDownload: vi.fn(async () => opts.shared ?? 'shared'),
    },
  } as unknown as PluginContext;
  const reload = vi.fn();
  render(<BackupScreen params={{}} ctx={ctx} reload={reload} />);
  return { backup, confirm, ctx, reload };
}

async function pickFile(): Promise<void> {
  const input = screen.getByLabelText('Choose a backup file') as HTMLInputElement;
  expect(input.getAttribute('accept')).toBe('.json,application/json');
  fireEvent.change(input, { target: { files: [fixture] } });
  await screen.findByText('Replace all my data');
}

describe('BackupScreen', () => {
  afterEach(cleanup);

  it('opens the file picker from the "Choose a backup file" button', () => {
    setup();
    const input = screen.getByLabelText('Choose a backup file') as HTMLInputElement;
    const opened = vi.fn();
    input.addEventListener('click', opened);
    fireEvent.click(screen.getByRole('button', { name: 'Choose a backup file' }));
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('restores from a file after the preview and a confirm', async () => {
    const { backup, confirm, reload } = setup();
    await pickFile();
    expect(backup.previewRestore).toHaveBeenCalledWith(fixture);
    expect(screen.getByText(/10 workouts, 55 sets/)).toBeTruthy();
    expect(screen.getByText(/unfinished workout/)).toBeTruthy();
    expect(backup.restore).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Replace all my data'));
    await waitFor(() => expect(reload).toHaveBeenCalled());
    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ confirmLabel: 'Replace all my data', danger: true }),
    );
    expect(backup.restore).toHaveBeenCalledWith(fixture);
  });

  it('changes nothing when the confirm is declined', async () => {
    const { backup, confirm, reload } = setup({ confirm: false });
    await pickFile();
    fireEvent.click(screen.getByText('Replace all my data'));
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    expect(backup.restore).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it('warns when the file has fewer workouts than the phone', async () => {
    setup({ fileWorkouts: 2, phoneWorkouts: 5 });
    await pickFile();
    expect(
      screen.getByText(/This backup has 2 workouts and this phone has 5/).getAttribute('role'),
    ).toBe('alert');
  });

  it('says "1 workout" for a file with one', async () => {
    setup({ fileWorkouts: 1, phoneWorkouts: 5 });
    await pickFile();
    expect(screen.getByText(/This backup has 1 workout and this phone has 5/)).toBeTruthy();
  });

  it('has no such warning when the file has as many workouts or more', async () => {
    for (const fileWorkouts of [5, 6]) {
      setup({ fileWorkouts, phoneWorkouts: 5 });
      await pickFile();
      expect(screen.queryByText(/This backup has/)).toBeNull();
      cleanup();
    }
  });

  it('backs up from the preview and keeps the preview open', async () => {
    const { backup, ctx } = setup();
    await pickFile();
    fireEvent.click(screen.getByText('Back up this phone first'));
    await waitFor(() => expect(screen.getByText(/Last backup:/)).toBeTruthy());
    expect(backup.createBackupBlob).toHaveBeenCalledTimes(1);
    expect(ctx.platform.shareOrDownload).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Replace all my data')).toBeTruthy();
    expect(backup.restore).not.toHaveBeenCalled();
  });

  it('says an earlier undo copy will be replaced only when there is one', async () => {
    const ending = 'Your earlier undo copy will be replaced.';
    for (const canUndo of [true, false]) {
      const { confirm } = setup({ canUndo, confirm: false });
      if (canUndo) await screen.findByText('Undo last restore');
      await pickFile();
      fireEvent.click(screen.getByText('Replace all my data'));
      await waitFor(() => expect(confirm).toHaveBeenCalled());
      const [{ message }] = confirm.mock.calls[0] as unknown as [{ message: string }];
      expect(message.endsWith(ending)).toBe(canUndo);
      cleanup();
    }
  });

  it('shows the plain message when the file is refused', async () => {
    const { backup } = setup();
    vi.mocked(backup.previewRestore).mockRejectedValueOnce(
      new Error("This file isn't a Workout Logger backup."),
    );
    const input = screen.getByLabelText('Choose a backup file');
    fireEvent.change(input, { target: { files: [fixture] } });
    expect(await screen.findByText("This file isn't a Workout Logger backup.")).toBeTruthy();
    expect(screen.queryByText('Replace all my data')).toBeNull();
  });

  it('backs up with the share sheet and shows the date', async () => {
    const { backup, ctx } = setup();
    expect(screen.getByText('No backup yet.')).toBeTruthy();
    fireEvent.click(screen.getByText('Back up now (JSON)'));
    await waitFor(() => expect(screen.getByText(/Last backup:/)).toBeTruthy());
    expect(backup.createBackupBlob).toHaveBeenCalled();
    expect(ctx.platform.shareOrDownload).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'b.json' }),
    );
  });

  it('does not record a backup the user cancelled', async () => {
    const { ctx } = setup({ shared: 'cancelled' });
    fireEvent.click(screen.getByText('Back up now (JSON)'));
    await waitFor(() => expect(ctx.platform.shareOrDownload).toHaveBeenCalled());
    expect(screen.getByText('No backup yet.')).toBeTruthy();
  });

  it('offers undo only when there is something to undo, and confirms it', async () => {
    const none = setup();
    expect(screen.queryByText('Undo last restore')).toBeNull();
    expect(none.backup.canUndoRestore).toHaveBeenCalled();
    cleanup();

    const { backup, reload } = setup({ canUndo: true });
    fireEvent.click(await screen.findByText('Undo last restore'));
    await waitFor(() => expect(reload).toHaveBeenCalled());
    expect(backup.undoRestore).toHaveBeenCalled();
  });
});

describe('backup plugin', () => {
  it('is required, asks for the backup capability and is in the registry', () => {
    expect(backupPlugin.manifest.required).toBe(true);
    expect(backupPlugin.manifest.capabilities).toEqual(['backup']);
    expect(registry[0]).toEqual({ plugin: backupPlugin, builtIn: true });
  });

  it('registers its screen and the backup-json format', async () => {
    const registerScreen = vi.fn(() => () => undefined);
    const registerFormat = vi.fn(() => () => undefined);
    const registerSlot = vi.fn(() => () => undefined);
    const blob = new Blob(['{}']);
    const createBackupBlob = vi.fn(async () => ({ name: 'x.json', blob }));
    await backupPlugin.activate({
      ui: { registerScreen, registerSlot },
      exports: { registerFormat },
      backup: { createBackupBlob },
    } as unknown as PluginContext);
    expect(registerScreen).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Backup & export' }),
    );
    const def = (
      registerFormat.mock.calls[0] as unknown as [{ id: string; build: () => Promise<Blob> }]
    )[0];
    expect(def.id).toBe('backup-json');
    expect(await def.build()).toBe(blob);
    expect(registerSlot.mock.calls.map((c) => (c as unknown[])[0])).toEqual([
      'home.banner',
      'settings.section',
    ]);
  });
});
