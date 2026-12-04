import { describe, expect, it } from 'vitest';
import { toNavTab } from './nav';

function tab(icon: string) {
  return toNavTab({ pluginId: 'p', def: { id: 't', label: 'T', screenId: 's', order: 20, icon } });
}

describe('toNavTab icons', () => {
  it('keeps calendar and history', () => {
    expect(tab('calendar').icon).toBe('calendar');
    expect(tab('history').icon).toBe('history');
  });
  it('falls back to more for an unknown name', () => {
    expect(tab('nope').icon).toBe('more');
  });
});
