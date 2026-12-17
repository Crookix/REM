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

const ids = () => M.TEAMS.filter(t => M.gOf(t.id) === 'COPM').map(t => t.id).sort();

describe('répartition des primes par le membre du CODIR', () => {
  it('répartit le total de sa direction sans le dépasser', () => {
    M.setUser('cl');
    const total = M.dirPrimeTotal('pe', 'COPM');
    const [a, ...rest] = ids();
    const v = Object.fromEntries([[a, total - 100 * rest.length], ...rest.map(id => [id, 100])]);
    expect(M.savePrimes('pe', 'COPM', v)).toBe(true);
    expect(M.dotOf(a, 'pe')).toBe(total - 100 * rest.length);
    expect(M.dirPrimeTotal('pe', 'COPM')).toBe(total);
    expect(M.savePrimes('pe', 'COPM', { ...v, [a]: total })).toBe(false);
  });

  it('refuse une direction qui n’est pas la sienne', () => {
    M.setUser('jl');
    expect(M.savePrimes('pe', 'COPM', Object.fromEntries(ids().map(id => [id, 0])))).toBe(false);
  });

  it('suit au prorata quand les RH changent le taux, et rend la main aux RH sur un montant d’équipe', () => {
    M.setUser('ig');
    const [a] = ids();
    const before = M.dotOf(a, 'pe');
    M.setEnvParam('pe', 'pct', (M.camp().cfg.pe.pct || 0) * 2);
    expect(M.dotOf(a, 'pe')).toBeGreaterThan(before * 1.9);
    M.setEnvMode('pe', 'eur');
    M.setEnvValue('pe', a, 1234);
    expect(M.dotOf(a, 'pe')).toBe(1234);
  });
});
