import { beforeAll, describe, expect, it } from 'vitest';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
};

let M: typeof import('../src/state/model');
beforeAll(async () => {
  M = await import('../src/state/model');
  M.load();
});

describe('enveloppes de la démo', () => {
  it('retrouve les dotations de la maquette pour la direction', () => {
    const ids = M.TEAMS.map((t) => t.id);
    expect(M.env(ids, 'nr').dot).toBe(31);
    expect(M.env(ids, 'pp').dot).toBe(52500);
    expect(M.env(ids, 'pe').dot).toBe(17100);
    expect(M.env(ids, 'rc').dot).toBe(3800);
  });
  it('exclut les non statutaires de l’enveloppe NR', () => {
    expect(M.E.filter((e) => e.ns)).toHaveLength(3);
    M.TEAMS.forEach((t) => expect(M.headsSt(t.id)).toBeLessThanOrEqual(M.heads(t.id)));
  });
});
