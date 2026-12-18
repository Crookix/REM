import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { lireMajoration, lireParametres, ref0, trancheOf } from '../src/domain/referentiel';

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
const noop = () => {};
beforeAll(async () => {
  M = await import('../src/state/model');
  M.load();
});
beforeEach(() => {
  M.resetDemo();
  M.setUser('ig');
});

/** Onglet Data fictif, avec la disposition du fichier Paramètre : tableaux côte à côte, repérés par leurs en-têtes. */
function feuille() {
  const rows: (string | number | null)[][] = Array.from({ length: 40 }, () => Array(30).fill(null));
  const put = (r: number, c: number, ...v: (string | number | null)[]) => v.forEach((x, i) => (rows[r][c + i] = x));
  put(0, 0, 'Année', 'SNB 2027');
  put(1, 0, 2027, 560);
  put(3, 0, 'NR', 'Coeff_NR');
  put(4, 0, 30, 100);
  put(5, 0, 40, 105);
  put(6, 0, 50, 110);
  put(3, 3, 'Echelon', 'Coeff_Ech');
  put(4, 3, 4, 1.09);
  put(5, 3, 5, 1.12);
  put(0, 6, 'GF', 'NR mini', 'NR maxi');
  put(1, 6, 7, 60, 200);
  put(2, 6, 8, 80, 220);
  put(0, 10, 'Dispositif RVI', 'Taux règlementaire', 'Taux max', 'Rubrique de Paie');
  put(1, 10, 'RPC', 0.09, 0.15, 312);
  put(2, 10, 'PvPA', 0.01, 0.025, '34F');
  put(0, 15, 'Pas_NR_moyen');
  put(1, 15, 0.023);
  put(0, 17, 'Âge', 'Tranche d’âge', 'Code');
  put(1, 17, 0, 'Moins de 30 ans', 'A');
  put(2, 17, 30, '30 ans et plus', 'B');
  put(0, 21, 'Unité (code)', 'Unité (libellé)', 'CSP EM');
  put(1, 21, 'U1', 'Unité fictive', 'EM1');
  put(0, 25, 'Unité (code)', 'Unité (libellé)', 'CSP Cadre');
  put(1, 25, 'U1', 'Unité fictive', 'CA1');
  put(12, 0, 'Motifs');
  put(13, 0, 'Champ manquant');
  put(14, 0, 'Bas salaire');
  put(20, 0, 'Lien tuto A', 'https://exemple.invalid/tuto');
  return rows;
}

describe('lecture du fichier Paramètre', () => {
  it('repère les tableaux par leurs en-têtes et convertit les taux en %', () => {
    const l = lireParametres(feuille())!;
    expect(l).not.toBeNull();
    expect(l.ref.snb).toBe(560);
    expect(l.ref.annee).toBe(2027);
    expect(l.ref.coeffNR).toEqual({ 30: 100, 40: 105, 50: 110 });
    expect(l.ref.nrGF![8]).toEqual({ min: 80, max: 220 });
    expect(l.ref.disp!.RPC).toEqual({ taux: 9, max: 15, rub: '312' });
    expect(l.ref.disp!.PvPA.max).toBe(2.5);
    expect(l.ref.pasNR).toBe(2.3);
    expect(l.ref.ages!.map((a) => a.code)).toEqual(['A', 'B']);
    expect(l.ref.csp!.cadre.U1).toBe('CA1');
    expect(l.ref.motifs).toEqual(['Champ manquant', 'Bas salaire']);
    expect(l.ref.tutos).toHaveLength(1);
    expect(l.manquants).toContain('Plages M3E');
  });
  it('ne reconnaît rien dans une feuille sans tableau du fichier', () => {
    expect(lireParametres([['Nom', 'NNI'], ['A', 'B']])).toBeNull();
  });
  it('lit la majoration résidentielle en fraction ou en %', () => {
    expect(lireMajoration(0.25)).toBe(0.25);
    expect(lireMajoration(20)).toBe(0.2);
    expect(lireMajoration('x')).toBeNull();
  });
  it('range un âge dans sa tranche', () => {
    expect(trancheOf(ref0().ages, 19)!.code).toBe('A');
    expect(trancheOf(ref0().ages, 47)!.code).toBe('G');
    expect(trancheOf(ref0().ages, 70)!.code).toBe('K');
  });
});

describe('droits sur le référentiel', () => {
  it('RH et administrateur modifient, manager et lecteur non', () => {
    expect(M.setPasNR(2.5)).toBe(true);
    expect(M.refC().pasNR).toBe(2.5);
    M.setUser('kb');
    expect(M.setPasNR(9)).toBe(false);
    M.setUser('vu');
    expect(M.setRefSnb(1)).toBe(false);
    M.setUser('cl');
    expect(M.setDisp('RPC', 'taux', 20)).toBe(false);
    expect(M.refC().pasNR).toBe(2.5);
  });
  it('recalcule le barème quand le SNB change', () => {
    const e = M.EMP['H40218'],
      avant = M.salCalc(e);
    M.setRefSnb(M.refC().snb * 1.1);
    expect(M.salCalc(e)).toBeGreaterThan(avant * 1.09);
  });
  it('importe le fichier : remplace les taux, garde les salariés et les mesures', () => {
    const n = M.E.length,
      ms = Object.keys(M.S.m).length;
    const l = lireParametres(feuille())!;
    expect(M.bilanParametres(l.ref).some((x) => x.includes('SNB'))).toBe(true);
    expect(M.commitParametres('Paramètre.xlsx', l.ref)).toBe(true);
    expect(M.rviTaux('RPC')).toBe(9);
    expect(M.refC().src!.file).toBe('Paramètre.xlsx');
    expect(M.E.length).toBe(n);
    expect(Object.keys(M.S.m).length).toBe(ms);
    M.setUser('kb');
    expect(M.commitParametres('x.xlsx', l.ref)).toBe(false);
  });
});

describe('contrôles bloquants', () => {
  it('refuse un NR au-delà du NR maxi du GF', () => {
    const e = M.EMP['H40218']; // GF 9, NR 230 ; NR maxi du GF 9 : 240
    M.setUser('kb');
    expect(M.horsBornes(e.nni, 'nr', 3)).toMatch(/NR maxi du GF 9/);
    expect(M.setVal(e.nni, 'nr', 3, noop)).toBe(false);
    expect(M.horsBornes(e.nni, 'nr', 1)).toBeNull();
  });
  it('refuse une prime au-delà du taux maximum de la PVPA', () => {
    const n = 'H45190',
      b = M.primeBase(n, 'pe');
    expect(M.verifMontant(n, 'pe', Math.round(b * 0.03))).toMatchObject({ niveau: 'refuse', dispositif: 'PVPA' });
    expect(M.verifMontant(n, 'pe', Math.round(b * 0.02)).niveau).not.toBe('refuse');
  });
});

describe('repères RH', () => {
  it('signale les bas salaires sous le plafond, aux RH seulement', () => {
    const e = M.EMP['H45190'];
    expect(M.basSalaire(e.nni)).toBe(false);
    M.setBasSalaire(M.salCalc(e) + 1);
    expect(M.basSalaire(e.nni)).toBe(true);
    expect(M.motifsRH(e.nni)).toContain('Bas salaire');
    expect(M.voitMotifs()).toBe(true);
    M.setUser('kb');
    expect(M.voitMotifs()).toBe(false);
  });
  it('compte tous les salariés du périmètre dans les tranches d’âge', () => {
    const rows = M.parTranche();
    expect(rows.reduce((a, r) => a + r.n, 0)).toBe(M.scopeEmps().length);
  });
  it('découpe l’export de paie par CSP quand la table des unités existe', () => {
    const e = M.EMP['H40218'];
    M.E.forEach((x) => (x.uniteCode = 'U1'));
    expect(M.cspOf(e.nni)).toBeNull();
    M.setCsp('em', 'U1', 'EM1');
    M.setCsp('cadre', 'U1', 'CA1');
    expect(M.cspOf(e.nni)).toMatch(/^(EM1|CA1)$/);
    expect(M.exportTxt('si')).toMatch(/## (EM1|CA1)/);
  });
});
