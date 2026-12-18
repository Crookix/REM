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

describe('RVI détaillée par dispositif (RG-148)', () => {
  it('sépare la RPC et la RPEM : dotation au taux du dispositif, proposé des salariés du dispositif', () => {
    const ids = M.TEAMS.map((t) => t.id);
    const parts = M.rviParts(ids);
    const ks = parts.map((p) => p.d);
    expect(ks).toContain('RPC');
    expect(ks).toContain('RPEM');
    for (const p of parts.filter((x) => x.d))
      expect(p.dot).toBe(Math.round((p.masse * M.rviTaux(p.d)) / 100));
    // une RVI saisie pour un salarié RPEM compte dans la RPEM, pas dans la RPC
    M.setUser('ig');
    const e = M.E.find((x) => M.dispRVI(x.nni) === 'RPEM' && !M.gm(x.nni, 'pp')?.val)!;
    const avant = M.rviParts(ids),
      rpc0 = avant.find((p) => p.d === 'RPC')!.prop,
      rpem0 = avant.find((p) => p.d === 'RPEM')!.prop;
    M.S.m[e.nni + ':pp'] = { ...(M.S.m[e.nni + ':pp'] || {}), nni: e.nni, t: 'pp', val: 700, st: 'proposee', log: [] } as never;
    const apres = M.rviParts(ids);
    expect(apres.find((p) => p.d === 'RPEM')!.prop).toBe(rpem0 + 700);
    expect(apres.find((p) => p.d === 'RPC')!.prop).toBe(rpc0);
    // les parts réunies font le proposé de l'enveloppe RVI
    expect(apres.reduce((a, p) => a + p.prop, 0)).toBe(M.env(ids, 'pp').prop);
    delete M.S.m[e.nni + ':pp'];
  });
  it('fait de la RVI la somme des primes, sans répartition propre (RG-149)', () => {
    const ids = M.TEAMS.map((t) => t.id);
    expect(M.REP_KEYS).not.toContain('pp');
    for (const t of ids)
      expect(M.dotOf(t, 'pp')).toBe(M.rviParts([t]).reduce((a, p) => a + p.dot, 0));
    // changer le taux d'une prime change la RVI
    const avant = M.env(ids, 'pp').dot;
    M.setUser('ig');
    const c = M.camp();
    c.rvi = { ...(c.rvi || {}), RPC: M.rviTaux('RPC') + 1 };
    expect(M.env(ids, 'pp').dot).toBeGreaterThan(avant);
    delete c.rvi!.RPC;
  });
  it('nomme la mesure de RVI par le dispositif du salarié', () => {
    const e = M.E.find((x) => M.dispRVI(x.nni) === 'RPC')!;
    expect(M.libMesure(e.nni, 'pp')).toBe('RPC');
    expect(M.libMesure(e.nni, 'nr')).toBe(M.TYPES.nr.lib);
  });
});
