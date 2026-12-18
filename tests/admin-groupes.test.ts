import { describe, expect, it } from 'vitest';
import { ADMIN_GROUPS } from '../src/views/Admin';

describe('rubriques des paramètres', () => {
  it('range « Primes et profils » dans Organisation, plus dans Budget', () => {
    const g = (k: string) => ADMIN_GROUPS.find((x) => x.keys.includes(k as never))?.title;
    expect(g('profils')).toBe('Organisation');
    expect(ADMIN_GROUPS.find((x) => x.title === 'Budget')!.keys).toEqual(['env']);
    const all = ADMIN_GROUPS.flatMap((x) => x.keys);
    expect(new Set(all).size).toBe(all.length);
  });
});
