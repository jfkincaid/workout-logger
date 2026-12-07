import { afterEach, describe, expect, it, vi } from 'vitest';
import { backTarget, goBack } from './back';
import type { NavTab } from './nav';
import { CORE_TABS } from './nav';
import { resetAppHistory } from './router';

const calendar: NavTab = {
  id: 'calendar:tab',
  label: 'Calendar',
  path: '/p/calendar/month',
  order: 5,
  icon: 'calendar',
};
const bar = [...CORE_TABS, calendar];

describe('backTarget', () => {
  it('is null on the core tab roots', () => {
    expect(backTarget({ name: 'log' }, bar)).toBeNull();
    expect(backTarget({ name: 'routines' }, bar)).toBeNull();
    expect(backTarget({ name: 'more' }, bar)).toBeNull();
  });

  it("follows each core screen's own rule", () => {
    expect(backTarget({ name: 'workout', id: 'w' }, bar)).toEqual({
      fallback: '/log',
      useHistory: true,
    });
    expect(backTarget({ name: 'exercise', id: 'e' }, bar)).toEqual({
      fallback: '/library',
      useHistory: true,
    });
    expect(backTarget({ name: 'routine', id: 'r' }, bar)).toEqual({
      fallback: '/routines',
      useHistory: false,
    });
    expect(backTarget({ name: 'library' }, bar)).toEqual({ fallback: '/more', useHistory: false });
    expect(backTarget({ name: 'settings' }, bar)).toEqual({ fallback: '/more', useHistory: false });
    expect(backTarget({ name: 'help' }, bar)).toEqual({ fallback: '/more', useHistory: false });
  });

  it('is null on a plugin screen that is a bar tab, but not when it has a rest path', () => {
    const root = { name: 'plugin', pluginId: 'calendar', screenId: 'month', rest: '' } as const;
    expect(backTarget(root, bar)).toBeNull();
    expect(backTarget({ ...root, rest: '2026-12' }, bar)).toEqual({
      fallback: '/p/calendar/month',
      useHistory: true,
    });
  });

  it("sends a plugin screen back to its plugin's tab, or to More", () => {
    const other = { name: 'plugin', pluginId: 'calendar', screenId: 'day', rest: '' } as const;
    expect(backTarget(other, bar)).toEqual({ fallback: '/p/calendar/month', useHistory: true });
    const noTab = { name: 'plugin', pluginId: 'backup', screenId: 'main', rest: '' } as const;
    expect(backTarget(noTab, bar)).toEqual({ fallback: '/more', useHistory: true });
    // The plugin's tab is in overflow, so it is not in the bar.
    expect(backTarget(other, CORE_TABS)).toEqual({ fallback: '/more', useHistory: true });
  });
});

describe('goBack', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetAppHistory();
  });

  it('goes to the fallback when there is no earlier screen or history is not used', async () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    resetAppHistory();
    goBack({ fallback: '/log', useHistory: true });
    expect(window.location.hash).toBe('#/log');
    goBack({ fallback: '/more', useHistory: false });
    expect(window.location.hash).toBe('#/more');
    expect(back).not.toHaveBeenCalled();
  });

  it('goes to the previous screen when the app has history', async () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    window.location.hash = '#/routines';
    await vi.waitFor(() => expect(window.location.hash).toBe('#/routines'));
    await new Promise((r) => setTimeout(r, 10));
    goBack({ fallback: '/log', useHistory: true });
    expect(back).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe('#/routines');
    back.mockClear();
    goBack({ fallback: '/more', useHistory: false });
    expect(back).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('#/more');
  });
});
