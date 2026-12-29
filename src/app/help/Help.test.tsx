import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { createCore } from '../../core';
import { createMemoryRepository } from '../../core/services/testRepo';
import { createExtensionPoints, PluginHostContext } from '../../plugin-host/extensionPoints';
import { version as appVersion } from '../../../package.json';
import { App } from '../App';
import { CoreContext } from '../coreContext';
import { HELP_SECTIONS } from './helpContent';

const TITLES = [
  'Install',
  'Log a workout',
  'Change a workout',
  'Cardio',
  'Routines',
  'Exercises',
  'Rest timer',
  'Backup and restore',
  'CSV export',
  'Data',
  'Update the app',
  'Security and privacy',
];

function mount(): void {
  const { repo } = createMemoryRepository();
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date('2026-12-01T10:00:00Z'),
  });
  render(
    <CoreContext.Provider value={core}>
      <PluginHostContext.Provider value={{ extensions: createExtensionPoints(), statuses: [] }}>
        <App />
      </PluginHostContext.Provider>
    </CoreContext.Provider>,
  );
}

describe('Help screen', () => {
  beforeEach(() => {
    window.location.hash = '#/more';
  });
  afterEach(cleanup);

  it('is the last row on More and opens Help', async () => {
    mount();
    await screen.findByRole('heading', { name: 'More' });
    const moreRows = [...document.querySelectorAll('a.more-list__row')];
    const last = moreRows[moreRows.length - 1];
    expect(last?.textContent).toContain('Help');
    expect(last?.getAttribute('href')).toBe('#/help');
    window.location.hash = '#/help';
    expect(await screen.findByRole('heading', { name: 'Help' })).toBeTruthy();
  });

  it('shows the twelve sections in order, all closed', async () => {
    window.location.hash = '#/help';
    mount();
    await screen.findByRole('heading', { name: 'Help' });
    const summaries = [...document.querySelectorAll('details.help-section > summary')];
    expect(summaries.map((s) => s.textContent)).toEqual(TITLES);
    for (const s of summaries) expect((s.parentElement as HTMLDetailsElement).open).toBe(false);
  });

  it('opens and closes a section when its heading is tapped', async () => {
    window.location.hash = '#/help';
    mount();
    const summary = await screen.findByText('Rest timer');
    const details = summary.parentElement as HTMLDetailsElement;
    fireEvent.click(summary);
    await waitFor(() => expect(details.open).toBe(true));
    fireEvent.click(summary);
    await waitFor(() => expect(details.open).toBe(false));
  });

  it('shows **word** as bold, with no literal ** left in any section', async () => {
    window.location.hash = '#/help';
    mount();
    await screen.findByRole('heading', { name: 'Help' });
    const bold = [...document.querySelectorAll('.help-section strong')];
    expect(bold.map((el) => el.textContent)).toContain('Use');
    for (const section of document.querySelectorAll('.help-section')) {
      expect(section.textContent).not.toContain('**');
    }
  });

  it('shows the version from package.json at the bottom', async () => {
    window.location.hash = '#/help';
    mount();
    expect(await screen.findByText(`Workout Logger version ${appVersion}`)).toBeTruthy();
  });

  it('has a back link to More that shows More again', async () => {
    window.location.hash = '#/help';
    mount();
    await screen.findByRole('heading', { name: 'Help' });
    const back = document.querySelector('a.back-link') as HTMLAnchorElement;
    expect(back.getAttribute('href')).toBe('#/more');
    window.location.hash = back.getAttribute('href') ?? '';
    expect(await screen.findByRole('heading', { name: 'More' })).toBeTruthy();
  });
});

describe('Help content', () => {
  it('has twelve sections with a title, at least one block and unique ids', () => {
    expect(HELP_SECTIONS).toHaveLength(12);
    for (const s of HELP_SECTIONS) {
      expect(s.title.trim()).not.toBe('');
      expect(s.blocks.length).toBeGreaterThan(0);
    }
    expect(new Set(HELP_SECTIONS.map((s) => s.id)).size).toBe(HELP_SECTIONS.length);
  });
});
