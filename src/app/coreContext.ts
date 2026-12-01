import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Core } from '../core';

export const CoreContext = createContext<Core | null>(null);

/** The running core (services, events, repository). Only works inside the provider set up in main.tsx. */
export function useCore(): Core {
  const core = useContext(CoreContext);
  if (!core) throw new Error('useCore() was called outside the core provider');
  return core;
}
