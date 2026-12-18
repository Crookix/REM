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
    expect(M.env(ids.filter(id => id !== 'vas'), 'nr').dot).toBe(31);
    expect(M.env(ids, 'nr').dot).toBe(33);
    // RVI : somme des primes (RPC, RPEM…) à leur taux, réglées par les RH (RG-149)
    expect(M.env(ids, 'pp').dot).toBe(M.rviParts(ids).reduce((a, p) => a + p.dot, 0));
    expect(M.env(ids, 'pp').dot).toBe(43435);
    expect(M.env(ids.filter(id => id !== 'vas'), 'pe').dot).toBe(17000);
    expect(M.env(ids, 'pe').dot).toBe(18400);
    expect(M.env(ids, 'rc').dot).toBe(3800);
  });
  it('exclut les non statutaires de l’enveloppe NR', () => {
    expect(M.E.filter((e) => e.ns)).toHaveLength(3);
    M.TEAMS.forEach((t) => expect(M.headsSt(t.id)).toBeLessThanOrEqual(M.heads(t.id)));
  });
});

describe('enveloppe globale', () => {
  it('vaut 3 % de la masse salariale par défaut et compte les mesures en année pleine', () => {
    const ids = M.TEAMS.map((t) => t.id);
    const masse = ids.reduce((a, t) => a + M.masse(t), 0);
    const gl = M.env(ids, 'gl');
    expect(Math.abs(gl.dot - masse * 0.03)).toBeLessThanOrEqual(ids.length * 50);
    const attendu = Object.values(M.S.m)
      .filter((m) => ['nr', 'gf', 'ai'].includes(m.t) && m.val)
      .reduce((a, m) => a + M.deltaFull(m), 0);
    expect(gl.prop).toBe(attendu);
  });
});
