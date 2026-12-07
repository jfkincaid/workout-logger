import { describe, expect, it } from 'vitest';
import { hasAppHistory, parseHash, resetAppHistory, routePath } from './router';

describe('hasAppHistory', () => {
  it('is false at start-up and true once the route has changed', async () => {
    resetAppHistory();
    expect(hasAppHistory()).toBe(false);
    window.location.hash = '#/more';
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(hasAppHistory()).toBe(true);
    resetAppHistory();
    expect(hasAppHistory()).toBe(false);
    window.location.hash = '';
  });
});

describe('parseHash', () => {
  it('parses fixed routes', () => {
    expect(parseHash('#/log')).toEqual({ name: 'log' });
    expect(parseHash('#/routines')).toEqual({ name: 'routines' });
    expect(parseHash('#/library')).toEqual({ name: 'library' });
    expect(parseHash('#/settings')).toEqual({ name: 'settings' });
    expect(parseHash('#/help')).toEqual({ name: 'help' });
    expect(parseHash('#/more')).toEqual({ name: 'more' });
  });

  it('parses routes with params', () => {
    expect(parseHash('#/routines/r1')).toEqual({ name: 'routine', id: 'r1' });
    expect(parseHash('#/workout/w%202')).toEqual({ name: 'workout', id: 'w 2' });
    expect(parseHash('#/library/e9')).toEqual({ name: 'exercise', id: 'e9' });
  });

  it('parses plugin routes with a trailing path', () => {
    expect(parseHash('#/p/history/list')).toEqual({
      name: 'plugin',
      pluginId: 'history',
      screenId: 'list',
      rest: '',
    });
    expect(parseHash('#/p/history/detail/2024/05')).toEqual({
      name: 'plugin',
      pluginId: 'history',
      screenId: 'detail',
      rest: '2024/05',
    });
  });

  it('falls back to the log screen for unknown routes', () => {
    expect(parseHash('')).toEqual({ name: 'log' });
    expect(parseHash('#/')).toEqual({ name: 'log' });
    expect(parseHash('#/nope')).toEqual({ name: 'log' });
    expect(parseHash('#/help/x')).toEqual({ name: 'log' });
    expect(parseHash('#/workout')).toEqual({ name: 'log' });
    expect(parseHash('#/routines/a/b')).toEqual({ name: 'log' });
    expect(parseHash('#/p/history')).toEqual({ name: 'log' });
  });

  it('maps routes to the tab they belong under', () => {
    expect(routePath(parseHash('#/routines/r1'))).toBe('/routines');
    expect(routePath(parseHash('#/settings'))).toBe('/more');
    expect(routePath(parseHash('#/help'))).toBe('/more');
    expect(routePath(parseHash('#/workout/w1'))).toBe('/log');
  });
});
