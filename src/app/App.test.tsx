import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/preact';
import { App } from './App';

describe('App', () => {
  it('shows the app name', () => {
    render(<App />);
    expect(screen.getByText('Workout Logger')).toBeTruthy();
  });
});
