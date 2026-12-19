import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Employee, Measure, MType } from '../src/domain/types';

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
let A: typeof import('../src/state/analyses');
beforeAll(async () => {
  M = await import('../src/state/model');
  A = await import('../src/state/analyses');
  M.load();
});

// salariés fictifs : mesures effacées, puis posées une à une
let st: Employee[];
beforeEach(() => {
  M.resetDemo();
  Object.keys(M.S.m).forEach((k) => delete M.S.m[k]);
  st = M.E.filter((e) => !e.ns);
});
const pose = (nni: string, t: MType, val: number | boolean, pri?: Measure['pri']) =>
  (M.S.m[nni + ':' + t] = { t, nni, val, date: '', st: 'brouillon', pri, log: [] });
/** Code DATA fictif : population de référence, statutaire, NR acquis sur 3 ans en position 10. */
const code = (nr3: number, ref = 'O') => `${ref}O21N1102${nr3}NNNNNNN`;

describe('analyses : collège et population de référence', () => {
  it('lit le collège de l’extraction, sinon le déduit du GF', () => {
    const e = st[0];
    e.college = 'Maîtrise';
    expect(A.collegeOf(e)).toBe('mai');
    e.college = '';
    e.gf = 13;
    expect(A.collegeOf(e)).toBe('cad');
    e.gf = 9;
    expect(A.collegeOf(e)).toBe('mai');
    e.gf = 5;
    expect(A.collegeOf(e)).toBe('exe');
    expect(A.collegeOf(M.E.find((x) => x.ns)!)).toBeNull();
  });
  it('suit la position 1 du code DATA, à défaut les statutaires', () => {
    const e = st[0];
    e.code = code(0, 'N');
    expect(A.dansReference(e)).toBe(false);
    e.code = '';
    expect(A.dansReference(e)).toBe(true);
  });
});

describe('analyses : NR (RG-158)', () => {
  it('projette la fréquence des NR sur 3 ans : position 10 + NR de la campagne sans priorité ou P1', () => {
    const [a, b, c] = st;
    const emps = [a, b, c];
    a.code = code(2);
    b.code = code(0);
    c.code = code(1);
    pose(a.nni, 'nr', 1, 'P1');
    pose(b.nni, 'gf', true);
    pose(c.nni, 'nr', 2, 'P2'); // P2 : hors campagne
    const f = A.freqNR3(emps);
    expect(f.total).toBe(3);
    expect(f.rows[3].n).toBe(1); // 2 + 1
    expect(f.rows[2].n).toBe(1); // GF = 2 NR
    expect(f.rows[1].n).toBe(1); // NR en P2 non compté
    expect(Math.round(f.rows[1].pct)).toBe(33);
    expect(f.sansCode).toBe(0);
  });
  it('plafonne à « 9 NR et plus » et compte les salariés sans code', () => {
    const e = st[0];
    e.code = code(8);
    pose(e.nni, 'nr', 3);
    st[1].code = '';
    const f = A.freqNR3([e, st[1]]);
    expect(f.rows[9].n).toBe(1);
    expect(f.sansCode).toBe(1);
  });
  it('calcule le taux de promotion : changements de GF ÷ effectif de référence, par collège', () => {
    const emps = st.slice(0, 4);
    emps.forEach((e, i) => ((e.college = i < 2 ? 'Exécution' : 'Cadre'), (e.code = code(0))));
    pose(emps[0].nni, 'gf', true, 'P1');
    pose(emps[2].nni, 'gf', true, 'P3'); // indicatif : non compté
    const p = A.promotion(emps);
    expect(p.find((r) => r.k === 'exe')).toMatchObject({ gf: 1, eff: 2, taux: 50 });
    expect(p.find((r) => r.k === 'cad')).toMatchObject({ gf: 0, eff: 2, taux: 0 });
    expect(p.find((r) => r.k === 'tous')).toMatchObject({ gf: 1, eff: 4, taux: 25 });
  });
  it('répartit les bénéficiaires par nombre de NR et par collège', () => {
    const emps = st.slice(0, 4);
    emps.forEach((e) => (e.college = 'Maîtrise'));
    pose(emps[0].nni, 'nr', 1);
    pose(emps[1].nni, 'nr', 2);
    pose(emps[1].nni, 'gf', true); // 2 NR + GF = 4 NR
    pose(emps[2].nni, 'nr', 6);
    const l = A.benefParNR(emps);
    expect(l.find((r) => r.k === 'mai')!.n).toEqual([1, 0, 0, 1, 1]);
    expect(l.find((r) => r.k === 'tous')!.total).toBe(3);
  });
});

describe('analyses : RVI et JDD par plage M3E (RG-158)', () => {
  const prep = () => {
    const d = M.dispRVI(st[0].nni);
    const l = st.filter((e) => M.dispRVI(e.nni) === d && M.primeOk(e.nni, 'pp')).slice(0, 4);
    l.forEach((e, i) => ((e.m3e = i < 3 ? 'C' : 'E'), (e.sexe = i % 2 ? 'Masculin' : 'Féminin')));
    return { d, l };
  };
  it('classe les taux attribués par tranche de 1 % et par plage', () => {
    const { d, l } = prep();
    const eur = (e: Employee, t: number) => Math.round((M.primeBase(e.nni, 'pp') * t) / 100);
    pose(l[0].nni, 'pp', eur(l[0], 3.5));
    pose(l[1].nni, 'pp', eur(l[1], 3.9));
    pose(l[2].nni, 'pp', eur(l[2], 7.2));
    pose(l[3].nni, 'pp', eur(l[3], 16));
    const t = A.tranchesRvi(l, d);
    expect(t.total).toBe(4);
    expect(t.ben).toMatchObject({ C: 3, E: 1 });
    const r = (lib: string) => t.rows.find((x) => x.l === lib)!;
    expect(r('3 à 4 %').n).toBe(2);
    expect(Math.round(r('3 à 4 %').pct.C!)).toBe(67);
    expect(r('7 à 8 %').n).toBe(1);
    expect(r('Plus de 15 %').pct.E).toBe(100);
  });
  it('donne les boîtes à moustaches des montants par plage et au total', () => {
    const { d, l } = prep();
    [1000, 2000, 3000].forEach((v, i) => pose(l[i].nni, 'pp', v));
    pose(l[3].nni, 'pp', 0); // RVI à zéro : pas bénéficiaire
    const b = A.boitesRvi(l, d);
    expect(b.find((x) => x.k === 'C')).toMatchObject({ n: 3, min: 1000, q1: 1500, med: 2000, q3: 2500, max: 3000, moy: 2000 });
    expect(b.find((x) => x.k === 'E')!.n).toBe(0);
    expect(b.find((x) => x.k === '*')!.n).toBe(3);
  });
  it('détaille les taux par plage et par sexe, avec l’écart-type', () => {
    const { d, l } = prep();
    const eur = (e: Employee, t: number) => Math.round((M.primeBase(e.nni, 'pp') * t) / 100);
    pose(l[0].nni, 'pp', eur(l[0], 4));
    pose(l[2].nni, 'pp', eur(l[2], 6));
    const s = A.rviPlageSexe(l, d);
    const f = s.find((x) => x.plage === 'C' && x.sexe === 'Féminin')!;
    expect(f).toMatchObject({ elig: 2, ben: 2 });
    expect(f.min!).toBeCloseTo(4, 1);
    expect(f.max!).toBeCloseTo(6, 1);
    expect(f.autre!).toBeCloseTo(Math.SQRT2, 1);
    expect(s.find((x) => x.plage === 'Toutes plages' && x.sexe === 'Total')).toMatchObject({ elig: 4, ben: 2 });
  });
  it('répartit les JDD par plage et par sexe : jours et coûts', () => {
    const l = st.filter((e) => M.jddOk(e.nni)).slice(0, 3);
    expect(l.length).toBeGreaterThan(1);
    l.forEach((e) => ((e.m3e = 'B'), (e.sexe = 'Féminin')));
    pose(l[0].nni, 'jd', 2);
    pose(l[1].nni, 'jd', 4);
    const s = A.jddPlageSexe(l),
      r = s.find((x) => x.plage === 'B' && x.sexe === 'Féminin')!;
    const cout = M.jddEur(l[0].nni, 2) + M.jddEur(l[1].nni, 4);
    expect(r).toMatchObject({ elig: l.length, ben: 2, min: 2, moy: 3, max: 4, autre: cout, autre2: Math.round(cout / l.length) });
  });
});
