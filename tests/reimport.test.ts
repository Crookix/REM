import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { parseSheet } from '../src/domain/importRH';
import type { Measure, MStatus } from '../src/domain/types';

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
beforeEach(() => M.resetDemo());

/** Fichier RH fictif : un salarié par NNI. */
const fichier = (nnis: string[]) => {
  const r = parseSheet(
    [['Nom-Prénom - NNI', 'GF', 'NR'], ...nnis.map((n, i) => [`TEST Salarié${i} - ${n}`, 9, 200])],
    (nr) => nr >= 60 && nr <= 370,
  )!;
  return { emps: r.emps, pb: r.pb, found: r.found };
};
const mesure = (nni: string, st: MStatus, val = 1000): Measure => ({ t: 'pp', nni, val, date: '', st, log: [], sent: st === 'transmise' ? val : undefined });

describe("import RH : bilan et mesures gardées", () => {
  it('premier import : remplace la démonstration et le dit', () => {
    const res = fichier(['A00001', 'A00002']);
    const b = M.bilanImport(res);
    expect(b.reimport).toBe(false);
    expect(b.salaries).toBe(2);
    expect(b.gardees).toBe(0);
    expect(b.perdues).toBeGreaterThan(0);
    expect(M.libBilanImport(b).join(' ')).toContain('données de démonstration');
    M.commitImport('rh.xlsx', 'Feuil1', res);
    expect(Object.keys(M.S.m)).toHaveLength(0);
  });

  it('réimport : garde les mesures des salariés retrouvés et supprime celles des absents', () => {
    M.commitImport('rh.xlsx', 'Feuil1', fichier(['A00001', 'A00002', 'A00003']));
    M.S.m['A00001:pp'] = mesure('A00001', 'brouillon');
    M.S.m['A00002:pp'] = mesure('A00002', 'transmise');
    M.S.m['A00003:pp'] = mesure('A00003', 'validee');
    M.S.com.A00003 = 'à revoir';
    M.S.camps.forEach((c) => (c.plafond = 22));

    const res = fichier(['A00001', 'A00002', 'A00004']);
    const b = M.bilanImport(res);
    expect(b).toMatchObject({ reimport: true, salaries: 3, gardees: 2, aRetransmettre: 1, perdues: 1 });
    expect(b.sortants).toHaveLength(1);
    const txt = M.libBilanImport(b).join(' ');
    expect(txt).toContain('2 mesures gardées');
    expect(txt).toContain('repasse en brouillon');
    expect(txt).toContain('1 mesure supprimée');

    M.commitImport('rh2.xlsx', 'Feuil1', res);
    expect(Object.keys(M.S.m).sort()).toEqual(['A00001:pp', 'A00002:pp']);
    const m2 = M.S.m['A00002:pp'];
    expect(m2.st).toBe('brouillon');
    expect(m2.sent).toBeUndefined();
    expect(m2.log.at(-1)?.j).toContain('Réimport');
    expect(M.S.com.A00003).toBeUndefined();
    expect(M.S.camps.every((c) => c.plafond === 22)).toBe(true);
    expect(M.E.map((e) => e.nni).sort()).toEqual(['A00001', 'A00002', 'A00004']);
  });

  it('réimport : une mesure validée le reste', () => {
    M.commitImport('rh.xlsx', 'Feuil1', fichier(['A00001']));
    M.S.m['A00001:pp'] = mesure('A00001', 'validee');
    M.commitImport('rh2.xlsx', 'Feuil1', fichier(['A00001']));
    expect(M.S.m['A00001:pp'].st).toBe('validee');
  });
});
