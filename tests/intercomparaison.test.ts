import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { lireParametres } from '../src/domain/referentiel';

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

// valeurs fictives
const TABLE = [
  ['Code', 'Nb', 'D1', 'Q1', 'Med', 'Q3', 'D9'],
  ['CZ', 120, 30000, 33000, 36000, 40000, 45000],
  ['CF', 40, 32000, 35000, 38000, 41000, 46000],
  ['CG', 8, 33000, 36000, 39000, 42000, 47000],
  ['OZ', 30, 50000, 55000, 60000, 66000, 72000],
];
const ICH = [
  ['Libellé Emploi', 'Macro-emploi ICH MOA', 'CODE'],
  ['Ingénieur chercheur', 'ICH, Chargé de Mission et Chef de Projet', 'O'],
];

describe('intercomparaison : lecture du fichier Paramètre', () => {
  it('lit la table Intercomparaison et les macro-emplois ICH, repérés par leurs en-têtes', () => {
    const l = lireParametres([[], ['x', ...TABLE[0]], ...TABLE.slice(1).map((r) => ['', ...r]), [], ...ICH])!;
    expect(l).not.toBeNull();
    expect(l.ref.interco!.CF).toEqual({ n: 40, d1: 32000, q1: 35000, med: 38000, q3: 41000, d9: 46000 });
    expect(Object.keys(l.ref.interco!)).toHaveLength(4);
    expect(l.ref.ich).toEqual({ 'INGENIEUR CHERCHEUR': 'O' });
    expect(l.lus).toContain('Intercomparaison');
  });
});

describe('intercomparaison : clé, échantillon et position (RG-157)', () => {
  const prep = (age: number) => {
    const e = M.E.find((x) => !x.ns)!;
    e.m3e = 'C';
    e.age = age;
    return e;
  };
  it('compose la clé plage M3E + tranche d’âge, Z sans l’âge', () => {
    const e = prep(42);
    expect(M.intercoCle(e.nni)).toBe('CF');
    expect(M.intercoCle(e.nni, false)).toBe('CZ');
    e.m3e = '';
    e.ns = true;
    expect(M.intercoCle(e.nni, false)).toBe('JZ');
  });
  it('prend les déciles du référentiel importé et masque un échantillon de moins de 10', () => {
    const e = prep(42);
    M.camp().ref = { ...M.refC(), interco: lireParametres(TABLE)!.ref.interco };
    const ic = M.interco(e.nni)!;
    expect(ic).toMatchObject({ cle: 'CF', source: 'ref', masque: false, lib: 'plage C, 40 à 44 ans' });
    expect(ic.stat.med).toBe(38000);
    e.age = 47;
    expect(M.interco(e.nni)!.masque).toBe(true);
    expect(M.interco(e.nni, false)!.stat.n).toBe(120);
  });
  it('un cadre ICH du code DATA est comparé à son macro-emploi', () => {
    const e = prep(42);
    M.camp().ref = { ...M.refC(), interco: lireParametres(TABLE)!.ref.interco, ich: { 'INGENIEUR CHERCHEUR': 'O' } };
    e.poste = 'Ingénieur Chercheur';
    expect(M.intercoCle(e.nni, false)).toBe('CZ');
    e.code = 'OO81N11020NONNNNN';
    expect(M.intercoCle(e.nni, false)).toBe('OZ');
    expect(M.interco(e.nni, false)!.lib).toBe('macro-emploi ICH O, tout âge');
  });
  it('sans table importée, une table fictive en démonstration, puis l’échantillon de l’unité après un import RH', () => {
    const e = prep(42);
    expect(M.interco(e.nni, false)!.source).toBe('demo');
    expect(M.interco(e.nni, false)!.masque).toBe(false);
    M.S.imp = { file: 'test.xlsx' } as unknown as typeof M.S.imp;
    const ic = M.interco(e.nni, false)!;
    expect(ic.source).toBe('unite');
    const n = M.E.filter((x) => M.intercoCle(x.nni, false) === 'CZ').length;
    expect(ic.stat.n).toBe(n);
    if (!ic.masque) expect(ic.stat.d1).toBeLessThanOrEqual(ic.stat.med);
  });
  it('situe un salaire dans l’échantillon', () => {
    const st = { n: 40, d1: 32000, q1: 35000, med: 38000, q3: 41000, d9: 46000 };
    expect(M.positionInterco(30000, st)).toBe('sous le 1er décile');
    expect(M.positionInterco(36000, st)).toBe('entre le 1er quartile et la médiane');
    expect(M.positionInterco(38000, st)).toBe('au niveau de la médiane');
    expect(M.positionInterco(50000, st)).toBe('au-dessus du 9e décile');
  });
});
