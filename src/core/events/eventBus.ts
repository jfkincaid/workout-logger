import type { Disposer, EventHandler } from './types';

export type HandlerErrorReporter = (error: unknown, eventName: string) => void;

export interface EventBusOptions {
  /** Called when a handler throws or rejects. Other handlers still run. */
  onHandlerError?: HandlerErrorReporter;
}

/** A small typed publish/subscribe bus. `Events` maps event names to payloads. */
export class EventBus<Events extends object> {
  private readonly handlers = new Map<keyof Events, Set<EventHandler<never>>>();
  private readonly onHandlerError: HandlerErrorReporter;

  constructor(options: EventBusOptions = {}) {
    this.onHandlerError = options.onHandlerError ?? (() => undefined);
  }

  /** Subscribe. Returns a function that removes this subscription. */
  on<E extends keyof Events>(name: E, handler: EventHandler<Events[E]>): Disposer {
    let set = this.handlers.get(name);
    if (!set) {
      set = new Set();
      this.handlers.set(name, set);
    }
    // Wrap so the same function subscribed twice gives two independent subscriptions.
    const entry = ((payload: Events[E]) => handler(payload)) as unknown as EventHandler<never>;
    set.add(entry);
    return () => {
      set.delete(entry);
    };
  }

  /**
   * Call every handler for `name` with `payload`. A handler that throws or
   * rejects is reported through `onHandlerError`; the rest still run.
   * Resolves once every handler has finished.
   */
  async emit<E extends keyof Events>(name: E, payload: Events[E]): Promise<void> {
    const set = this.handlers.get(name);
    if (!set) return;
    const pending: Promise<void>[] = [];
    for (const entry of [...set]) {
      try {
        const result = (entry as EventHandler<Events[E]>)(payload);
        if (result) {
          pending.push(result.catch((error: unknown) => this.report(error, name)));
        }
      } catch (error) {
        this.report(error, name);
      }
    }
    await Promise.all(pending);
  }

  private report(error: unknown, name: keyof Events): void {
    try {
      this.onHandlerError(error, String(name));
    } catch {
      // The reporter itself must never break the bus.
    }
  }
}
