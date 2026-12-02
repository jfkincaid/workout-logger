import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import type { BackupApi, PluginContext } from '../../plugin-api';
import { BackupNudge, nudgeMessage } from './BackupNudge';
import { StorageStatus } from './StorageStatus';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-10T09:00:00Z'); // the fake clock

function setup(
  opts: {
    finished?: boolean;
    lastBackupDaysAgo?: number;
    nudgeDays?: number;
    persisted?: boolean;
  } = {},
) {
  const store = new Map<string, unknown>();
  if (opts.lastBackupDaysAgo !== undefined) {
    store.set('lastBackupAt', new Date(NOW - opts.lastBackupDaysAgo * DAY).toISOString());
  }
  let now = NOW;
  const backup: BackupApi = {
    createBackupBlob: vi.fn(async () => ({ name: 'b.json', blob: new Blob(['{}']) })),
    previewRestore: vi.fn(),
    restore: vi.fn(),
    canUndoRestore: vi.fn(),
    undoRestore: vi.fn(),
  };
  const ctx = {
    pluginId: 'backup',
    backup,
    ui: { toast: vi.fn() },
    log: { warn: vi.fn(), error: vi.fn() },
    history: { listWorkouts: async () => (opts.finished === false ? [] : [{}]) },
    settings: { core: async () => ({ backupNudgeDays: opts.nudgeDays ?? 7 }) },
    storage: {
      get: async (k: string) => store.get(k),
      set: async (k: string, v: unknown) => void store.set(k, v),
    },
    platform: {
      now: () => now,
      isPersisted: async () => opts.persisted ?? false,
      shareOrDownload: vi.fn(async () => 'shared'),
    },
  } as unknown as PluginContext;
  const view = () => render(<BackupNudge ctx={ctx} />);
  return { ctx, store, view, advance: (ms: number) => void (now += ms), backup };
}

describe('nudgeMessage', () => {
  const base = { hasFinishedWorkout: true, nudgeDays: 7, now: NOW };
  it('says nothing before the first finished workout', () => {
    expect(
      nudgeMessage({ ...base, hasFinishedWorkout: false, lastBackupAt: undefined }),
    ).toBeNull();
  });
  it('is off when the days setting is 0', () => {
    expect(nudgeMessage({ ...base, nudgeDays: 0, lastBackupAt: undefined })).toBeNull();
  });
});

describe('BackupNudge', () => {
  afterEach(cleanup);

  it("shows 'You haven't backed up yet' when there is no backup", async () => {
    setup().view();
    expect(await screen.findByText("You haven't backed up yet")).toBeTruthy();
  });

  it('shows nothing when no workout is finished', async () => {
    const { view, ctx } = setup({ finished: false });
    const { container } = view();
    await waitFor(() => expect(ctx.settings.core).toBeDefined());
    await new Promise((r) => setTimeout(r, 10));
    expect(container.textContent).toBe('');
  });

  it('shows nothing 3 days after a backup', async () => {
    const { view } = setup({ lastBackupDaysAgo: 3 });
    const { container } = view();
    await new Promise((r) => setTimeout(r, 10));
    expect(container.textContent).toBe('');
  });

  it('shows the age 8 days after a backup', async () => {
    setup({ lastBackupDaysAgo: 8 }).view();
    expect(await screen.findByText('Last backup was 8 days ago')).toBeTruthy();
  });

  it('Later hides it for 24 hours, then it comes back', async () => {
    const { view, advance } = setup();
    view();
    fireEvent.click(await screen.findByText('Later'));
    await waitFor(() => expect(screen.queryByText("You haven't backed up yet")).toBeNull());
    cleanup();
    advance(23 * 60 * 60 * 1000);
    const { container } = view();
    await new Promise((r) => setTimeout(r, 10));
    expect(container.textContent).toBe('');
    cleanup();
    advance(2 * 60 * 60 * 1000);
    view();
    expect(await screen.findByText("You haven't backed up yet")).toBeTruthy();
  });

  it('Back up now makes a backup, remembers it and hides the banner', async () => {
    const { view, backup, store } = setup();
    view();
    fireEvent.click(await screen.findByText('Back up now'));
    await waitFor(() => expect(screen.queryByText("You haven't backed up yet")).toBeNull());
    expect(backup.createBackupBlob).toHaveBeenCalledTimes(1);
    expect(store.get('lastBackupAt')).toBe(new Date(NOW).toISOString());
  });
});

describe('StorageStatus', () => {
  afterEach(cleanup);
  it('says protected when the browser promised to keep the data', async () => {
    render(<StorageStatus ctx={setup({ persisted: true }).ctx} />);
    expect(await screen.findByText('Protected from automatic clearing')).toBeTruthy();
  });
  it('warns when it is not protected', async () => {
    render(<StorageStatus ctx={setup({ persisted: false }).ctx} />);
    expect(await screen.findByText('May be cleared by iOS; back up regularly')).toBeTruthy();
  });
});
