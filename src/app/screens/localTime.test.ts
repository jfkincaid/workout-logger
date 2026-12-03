import { describe, expect, it } from 'vitest';
import { fromLocalInput, toLocalInput } from './localTime';

describe('localTime', () => {
  it('shows a moment in the workout time zone', () => {
    expect(toLocalInput('2026-11-30T14:00:00.000Z', 'America/New_York')).toBe('2026-11-30T09:00');
    expect(toLocalInput('2026-07-01T04:30:00.000Z', 'America/New_York')).toBe('2026-07-01T00:30');
  });

  it('turns it back, in winter and summer time', () => {
    expect(fromLocalInput('2026-11-30T09:00', 'America/New_York')).toBe('2026-11-30T14:00:00.000Z');
    expect(fromLocalInput('2026-07-01T00:30', 'America/New_York')).toBe('2026-07-01T04:30:00.000Z');
    expect(fromLocalInput('2026-11-30T09:00', 'UTC')).toBe('2026-11-30T09:00:00.000Z');
  });

  it('returns null for an empty or odd value', () => {
    expect(fromLocalInput('', 'UTC')).toBeNull();
    expect(fromLocalInput('tomorrow', 'UTC')).toBeNull();
  });
});
