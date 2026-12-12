import type { Disposer, PluginContext } from '../../plugin-api';

/** Saved in plugin storage so a running rest survives a reload. */
export interface RestState {
  endsAt: number;
  durationSeconds: number;
  workoutId: string;
}

export type RestView =
  | { kind: 'idle' }
  | { kind: 'running'; workoutId: string; remainingMs: number }
  | { kind: 'over'; workoutId: string }
  | { kind: 'ended'; workoutId: string; agoMs: number };

export const STATE_KEY = 'state';
export const TICK_MS = 250;
export const ADJUST_SECONDS = 15;
/** How long "Rest over" flashes after the chime. */
export const OVER_MS = 5000;
/** How long "Rest ended 0:42 ago" stays after coming back to the app. */
export const ENDED_MS = 10000;
/** A tick this far past the end of a rest is a late timer, not an on-time one. */
export const LATE_TICK_MS = 1000;

type Notice =
  | { kind: 'over'; workoutId: string; until: number }
  | { kind: 'ended'; workoutId: string; endedAt: number; until: number };

function isRestState(value: unknown): value is RestState {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.endsAt === 'number' &&
    typeof v.durationSeconds === 'number' &&
    typeof v.workoutId === 'string'
  );
}

/** Seconds to rest after a set. Warm-ups can use a shorter rest or none (the "warmupRest" setting). */
export function restForSet(
  kind: 'warmup' | 'working',
  restSeconds: number,
  warmupRest: string | undefined,
): number {
  if (kind !== 'warmup') return restSeconds;
  if (warmupRest === 'off') return 0;
  if (warmupRest === '30' || warmupRest === '45' || warmupRest === '60') return Number(warmupRest);
  return restSeconds;
}

/** "0:42" or "12:05". */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Holds the rest timer. Time is always `endsAt - now`, so it stays right after a lock or reload. */
export class RestTimer {
  private state: RestState | null = null;
  private notice: Notice | null = null;
  /** True once the app was hidden during the current rest. */
  private wasAway = false;
  private readonly listeners = new Set<() => void>();
  private interval: ReturnType<typeof setInterval> | null = null;
  private readonly disposers: Disposer[] = [];

  constructor(private readonly ctx: PluginContext) {}

  /** Reads saved state and wires the events. */
  async start(): Promise<void> {
    const { events } = this.ctx;
    this.disposers.push(
      events.on('set.logged', ({ set, restSeconds }) =>
        this.onSetLogged(set.workoutId, set.kind, restSeconds),
      ),
      events.on('workout.finished', () => this.clear()),
      events.on('workout.paused', () => this.clear()),
      events.on('workout.discarded', () => this.clear()),
      events.on('data.restored', () => this.clear()),
      events.on('app.hidden', () => {
        if (this.state) this.wasAway = true;
      }),
      events.on('app.visible', () => this.onVisible()),
    );
    const saved = await this.ctx.storage.get<unknown>(STATE_KEY);
    if (isRestState(saved)) {
      this.state = saved;
      await this.onVisible();
    }
    this.refresh();
  }

  stop(): void {
    for (const d of this.disposers.splice(0)) d();
    this.stopInterval();
    this.listeners.clear();
  }

  subscribe(listener: () => void): Disposer {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  view(): RestView {
    const now = this.ctx.platform.now();
    if (this.state) {
      return {
        kind: 'running',
        workoutId: this.state.workoutId,
        remainingMs: Math.max(0, this.state.endsAt - now),
      };
    }
    const n = this.notice;
    if (n && now < n.until) {
      return n.kind === 'over'
        ? { kind: 'over', workoutId: n.workoutId }
        : { kind: 'ended', workoutId: n.workoutId, agoMs: Math.max(0, now - n.endedAt) };
    }
    return { kind: 'idle' };
  }

  async adjust(deltaSeconds: number): Promise<void> {
    if (!this.state) return;
    const endsAt = this.state.endsAt + deltaSeconds * 1000;
    if (endsAt <= this.ctx.platform.now()) {
      await this.clear();
      return;
    }
    const durationSeconds = Math.max(1, this.state.durationSeconds + deltaSeconds);
    await this.setState({ ...this.state, endsAt, durationSeconds });
  }

  async skip(): Promise<void> {
    await this.clear();
  }

  async clear(): Promise<void> {
    this.notice = null;
    await this.setState(null);
  }

  private async onSetLogged(
    workoutId: string,
    kind: 'warmup' | 'working',
    setRestSeconds: number,
  ): Promise<void> {
    const auto = await this.ctx.settings.get<boolean>('autoStart');
    if (auto === false) return;
    const warmupRest = await this.ctx.settings.get<string>('warmupRest');
    const restSeconds = restForSet(kind, setRestSeconds, warmupRest);
    if (restSeconds <= 0) return;
    this.notice = null;
    this.wasAway = false;
    await this.setState({
      endsAt: this.ctx.platform.now() + restSeconds * 1000,
      durationSeconds: restSeconds,
      workoutId,
    });
  }

  /** Back on screen: a rest that finished while away becomes "Rest ended ... ago". */
  private async onVisible(): Promise<void> {
    const now = this.ctx.platform.now();
    if (this.state && now >= this.state.endsAt) {
      this.notice = {
        kind: 'ended',
        workoutId: this.state.workoutId,
        endedAt: this.state.endsAt,
        until: now + ENDED_MS,
      };
      await this.setState(null);
    } else {
      this.wasAway = false;
      this.refresh();
    }
  }

  private async setState(next: RestState | null): Promise<void> {
    this.state = next;
    this.refresh();
    if (next) await this.ctx.storage.set(STATE_KEY, next);
    else await this.ctx.storage.delete(STATE_KEY);
  }

  private tick(): void {
    const { platform } = this.ctx;
    const now = platform.now();
    if (this.state && now >= this.state.endsAt && platform.isVisible()) {
      // iOS runs late timers before it reports that the app is back, so a tick
      // far past the end, or one after the app was away, means the rest ended
      // while we were gone: show "Rest ended ... ago", no chime.
      if (this.wasAway || now - this.state.endsAt > LATE_TICK_MS) void this.onVisible();
      else void this.finish(this.state.workoutId, now);
      return;
    }
    this.refresh();
  }

  /** Zero reached while the app is on screen: chime, haptic, flash. */
  private async finish(workoutId: string, now: number): Promise<void> {
    this.notice = { kind: 'over', workoutId, until: now + OVER_MS };
    await this.setState(null);
    try {
      const chime = await this.ctx.settings.get<boolean>('chime');
      if (chime !== false) await this.ctx.platform.playChime();
      this.ctx.platform.haptic('success');
    } catch (err) {
      this.ctx.log.warn('Rest timer alert failed', err);
    }
  }

  private refresh(): void {
    const active = this.state !== null || this.notice !== null;
    if (active && this.interval === null) {
      this.interval = setInterval(() => this.tick(), TICK_MS);
    } else if (!active) {
      this.stopInterval();
    }
    if (this.notice && this.ctx.platform.now() >= this.notice.until) this.notice = null;
    for (const l of [...this.listeners]) l();
  }

  private stopInterval(): void {
    if (this.interval !== null) clearInterval(this.interval);
    this.interval = null;
  }
}
