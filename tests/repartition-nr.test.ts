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

const copm = () => M.nrGroup('COPM');
const vals = (o: Record<string, number>) => o;

describe('répartition des NR par direction', () => {
  it('propose un prorata indicatif des statutaires qui tombe juste', () => {
    const ids = copm().members;
    const p = M.prorataNR(ids, 100);
    expect(Object.values(p).reduce((a, b) => a + b, 0)).toBe(100);
    const heads = ids.reduce((a, id) => a + M.headsSt(id), 0);
    ids.forEach(id => expect(Math.abs(p[id] - 100 * M.headsSt(id) / heads)).toBeLessThan(1));
  });

  it('laisse les RH fixer la dotation et répartir eux-mêmes', () => {
    M.setUser('ig');
    const ids = copm().members;
    const p = M.prorataNR(ids, 100);
    expect(M.saveNR('COPM', p, 'cl', 100)).toBe(true);
    expect(copm().grant).toMatchObject({ owner: 'cl', limit: 100 });
    ids.forEach(id => expect(M.dotOf(id, 'nr')).toBe(p[id]));
  });

  it('refuse une répartition au-delà de la dotation', () => {
    M.setUser('ig');
    const ids = copm().members;
    const over = vals(Object.fromEntries(ids.map(id => [id, 50])));
    expect(M.saveNR('COPM', over, 'cl', 100)).toBe(false);
  });

  it('laisse le membre du CODIR répartir sa direction, sans toucher à la dotation', () => {
    M.setUser('cl');
    const ids = copm().members;
    const v = vals(Object.fromEntries(ids.map((id, i) => [id, i === 0 ? 40 : 10])));
    expect(M.saveNR('COPM', v, 'jl', 999)).toBe(true);
    expect(copm().grant).toMatchObject({ owner: 'cl', limit: 100 });
    expect(M.dotOf(ids[0], 'nr')).toBe(40);
    M.setUser('jl');
    expect(M.saveNR('COPM', v)).toBe(false);
  });
});
