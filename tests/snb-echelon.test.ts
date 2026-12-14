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
let G: typeof import('../src/domain/grille');
beforeAll(async () => {
  M = await import('../src/state/model');
  G = await import('../src/domain/grille');
  M.load();
});
const noop = () => {};

describe('SNB', () => {
  it('revalorise le fixe de fin d’année des statutaires, pas des non statutaires', () => {
    const c = M.camp();
    c.snb = 2;
    c.snbEffet = '2027-01-01';
    const st = M.E.find((e) => !e.ns && !M.liveMeasures(e.nni).length && !M.echPass(e.nni))!;
    const p = M.projection(st.nni);
    expect(p.fin).toBe(Math.round(st.fixe * 1.02));
    expect(p.an).toBe(p.fin);
    const ns = M.E.find((e) => e.ns)!;
    expect(M.projection(ns.nni).snb).toBe(0);
  });
  it('proratise une revalorisation en cours d’année', () => {
    const c = M.camp();
    c.snb = 2;
    c.snbEffet = '2027-07-01';
    const st = M.E.find((e) => !e.ns && !M.liveMeasures(e.nni).length && !M.echPass(e.nni))!;
    const p = M.projection(st.nni);
    expect(p.fin).toBe(Math.round(st.fixe * 1.02));
    expect(p.an).toBeGreaterThan(st.fixe);
    expect(p.an).toBeLessThan(p.fin);
    c.snb = 0;
  });
});

describe('passage d’échelon', () => {
  it('compte un passage prévu dans l’année avec le montant de la grille', () => {
    M.camp().snb = 0;
    const e = M.E.find((x) => !x.ns && x.ech < 12 && !M.liveMeasures(x.nni).length)!;
    e.echNext = '2027-07-01';
    const p = M.projection(e.nni);
    expect(p.pass).toEqual({ de: e.ech, a: e.ech + 1, date: '2027-07-01' });
    expect(p.ech).toBe(Math.round(G.sal(e.nr, e.ech + 1) - G.sal(e.nr, e.ech)));
    expect(p.fin).toBe(e.fixe + p.ech);
    e.echNext = '2028-02-01';
    expect(M.echPass(e.nni)).toBeNull();
  });
});

describe('type et priorité des mesures', () => {
  it('impose le 1er janvier à l’AI reconnaissance, pas à l’AI professionnalisation', () => {
    M.setUser('sf');
    const ns = M.E.find((e) => e.ns && e.team === 'auto')!;
    M.setVal(ns.nni, 'ai', 1000, noop);
    const m = M.gm(ns.nni, 'ai')!;
    expect(M.motOf(m)!.v).toBe('AI Reconnaissance');
    expect(m.date).toBe('2027-01-01');
    M.setDate(ns.nni, ['ai'], '2027-06-01', noop);
    expect(m.date).toBe('2027-01-01');
    M.setMot(ns.nni, 'ai', 'AI Professionnalisation', noop);
    M.setDate(ns.nni, ['ai'], '2027-06-01', noop);
    expect(m.date).toBe('2027-06-01');
  });
  it('bloque la transmission sans priorité, puis sort P2 de l’enveloppe', () => {
    M.setUser('sf');
    const e = M.E.find((x) => !x.ns && x.team === 'auto' && !M.gm(x.nni, 'nr'))!;
    const before = M.env(['auto'], 'nr').prop;
    M.setVal(e.nni, 'nr', 1, noop);
    expect(M.env(['auto'], 'nr').prop).toBe(before + 1);
    expect(M.missingPri().some((m) => m.nni === e.nni)).toBe(true);
    let msg = '';
    M.transmit((s) => (msg = s));
    expect(msg).toMatch(/Priorité à choisir/);
    expect(M.gm(e.nni, 'nr')!.st).toBe('brouillon');
    M.setPri(e.nni, 'nr', 'P2', noop);
    expect(M.env(['auto'], 'nr').prop).toBe(before);
    expect(M.newSit(e.nni).nr).toBe(e.nr);
    expect(M.mLib(M.gm(e.nni, 'nr')!)).toBe('NR individuel (au choix)');
  });
});
