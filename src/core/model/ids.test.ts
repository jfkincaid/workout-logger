import { describe, expect, it } from 'vitest';
import { DATA_SCHEMA_VERSION, TABLE_NAMES } from './schema';
import { newId } from './ids';

describe('newId', () => {
  it('returns unique UUIDs', () => {
    const a = newId();
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(newId()).not.toBe(a);
  });
});

describe('schema', () => {
  it('starts at version 4 with distinct table names', () => {
    expect(DATA_SCHEMA_VERSION).toBe(4);
    const names = Object.values(TABLE_NAMES);
    expect(new Set(names).size).toBe(names.length);
  });
});
