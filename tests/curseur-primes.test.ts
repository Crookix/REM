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
  M.setUser('ig');
});

describe('curseur des primes (lot 6)', () => {
  it('va de 0 au seuil « à vérifier » des RH (ou au taux maximum), arrondi au pas de 50 €, avec le montant de l’an dernier comme repère', () => {
    const n = 'H40218';
    const b = M.curseurPrime(n, 'pp')!;
    const base = M.primeBase(n, 'pp');
    expect(b.max % M.PAS_CURSEUR).toBe(0);
    // jusqu'au seuil des RH, sans dépasser le taux maximum du dispositif du profil (RG-135)
    const pct = Math.min(M.seuilCfg().pp, M.tauxMax(n, 'pp')?.max ?? Infinity);
    expect(b.max).toBeLessThanOrEqual((base * pct) / 100);
    expect(b.max).toBeGreaterThan((base * pct) / 100 - M.PAS_CURSEUR);
    expect(b.a1).toBe(M.primeA1(n, 'pp')!.eur);
  });
  it('n’a pas de repère sans prime l’an dernier', () => {
    const e = M.E.find((x) => !M.primeA1(x.nni, 'pe') && M.primeBase(x.nni, 'pe') > 0)!;
    expect(M.curseurPrime(e.nni, 'pe')!.a1).toBeNull();
  });
});
