import { Component, type ComponentChildren, type JSX } from 'preact';
import type { Id, PluginContext, SlotName } from '../plugin-api';
import { slotsFor, useExtensionList, usePluginHost } from './extensionPoints';

/** Hides whatever is inside it if that throws while drawing, so one plugin can't break a screen. */
export class PluginErrorBoundary extends Component<
  { ctx: PluginContext; children?: ComponentChildren },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: unknown): void {
    this.props.ctx.log.error('A component crashed and was hidden', error);
  }

  override render(): ComponentChildren {
    return this.state.failed ? null : this.props.children;
  }
}

export interface SlotComponentProps {
  name: SlotName;
  workoutId?: Id;
  workoutExerciseId?: Id;
  exerciseId?: Id;
}

/** Draws every component plugins registered for this slot, lowest `order` first. */
export function Slot({
  name,
  workoutId,
  workoutExerciseId,
  exerciseId,
}: SlotComponentProps): JSX.Element | null {
  const { extensions } = usePluginHost();
  useExtensionList(extensions.slots);
  const entries = slotsFor(extensions, name);
  if (entries.length === 0) return null;
  return (
    <>
      {entries.map((entry, i) => {
        const ctx = extensions.contexts.get(entry.pluginId);
        if (!ctx) return null;
        const Component = entry.def.component;
        return (
          <PluginErrorBoundary key={`${entry.pluginId}:${i}`} ctx={ctx}>
            <Component
              ctx={ctx}
              {...(workoutId !== undefined ? { workoutId } : {})}
              {...(workoutExerciseId !== undefined ? { workoutExerciseId } : {})}
              {...(exerciseId !== undefined ? { exerciseId } : {})}
            />
          </PluginErrorBoundary>
        );
      })}
    </>
  );
}
