import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { lvl } from '../src/domain/grille';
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
let B: typeof import('../src/state/bordereaux');
beforeAll(async () => {
  M = await import('../src/state/model');
  B = await import('../src/state/bordereaux');
  M.load();
});

// salariés et mesures fictifs
let st: Employee[];
beforeEach(() => {
  M.resetDemo();
  M.setUser('ig');
  Object.keys(M.S.m).forEach((k) => delete M.S.m[k]);
  st = M.E.filter((e) => !e.ns).slice(0, 6);
  st.forEach((e) => ((e.code = 'OO21N1102' + '0NNNNNNN'), (e.dcsp = '2027-03-12'), (e.unite = 'Unité fictive'), (e.uniteCode = '9999X')));
});
const pose = (nni: string, t: MType, val: number | boolean, extra: Partial<Measure> = {}) =>
  (M.S.m[nni + ':' + t] = { t, nni, val, date: `${M.Y()}-01-01`, st: 'validee', log: [], ...extra });
const feuille = (b: ReturnType<typeof B.bordereaux>, nom: string) => b.feuilles.find((f) => f.nom === nom);

describe('bordereaux des CSP (RG-159)', () => {
  it('classe les salariés : cadre ICH (code DATA), cadre (GF 12 et plus ou atteint par le GF), exécution-maîtrise', () => {
    const [a, b, c] = st;
    a.gf = 9;
    expect(B.popCsp(a)).toBe('em');
    a.gf = 11;
    pose(a.nni, 'gf', true, { mot: 'GF ADP' });
    expect(B.popCsp(a)).toBe('cadre');
    b.gf = 14;
    expect(B.popCsp(b)).toBe('cadre');
    c.code = 'OO21N1102' + '0NONNNNN'; // position 12
    expect(B.popCsp(c)).toBe('ich');
  });
  it('produit BRD AC et RD AC pour les NR au choix validés de la session, au 1er janvier', () => {
    const [a, b, c] = st;
    a.gf = 8;
    pose(a.nni, 'nr', 2, { mot: 'NR avt choix' });
    b.gf = 8;
    pose(b.nni, 'nr', 1, { mot: 'NR mobilité' }); // mobilité : hors bordereau
    c.gf = 8;
    pose(c.nni, 'nr', 1, { mot: 'NR avt choix', st: 'transmise' }); // pas validé
    const bo = B.bordereaux('2027-03-12', st);
    const brd = feuille(bo, 'BRD AC Exécution-maîtrise')!;
    expect(brd.rows).toHaveLength(1);
    expect(brd.rows[0].slice(0, 2)).toEqual([a.nni, a.nom]);
    expect(brd.rows[0][6]).toBe(lvl(a.nr, 2));
    expect(brd.rows[0][8]).toBe(`01/01/${M.Y()}`);
    expect(brd.entete[0]).toBe('COMMISSION SECONDAIRE DU PERSONNEL');
    expect(feuille(bo, 'RD AC Exécution-maîtrise')!.rows[0][3]).toBe(2);
    expect(B.bordereaux('2027-06-01', st).feuilles.find((f) => f.nom.startsWith('BRD AC'))).toBeUndefined();
    expect(B.nonValidees(st)).toBe(1);
  });
  it('produit BRD REC et RD REC pour un reclassement ADP, cadres ICH avec les cadres', () => {
    const [a, b] = st;
    a.gf = 13;
    a.code = 'OO21N1102' + '0NONNNNN';
    pose(a.nni, 'gf', true, { mot: 'GF ADP', date: `${M.Y()}-04-01` });
    b.gf = 9;
    pose(b.nni, 'gf', true, { mot: 'GF ADP', date: `${M.Y()}-05-01` });
    const bo = B.bordereaux('2027-03-12', st);
    const rc = feuille(bo, 'BRD REC Cadres')!;
    expect(rc.rows).toHaveLength(1);
    expect(rc.rows[0]).toEqual(expect.arrayContaining([a.nni, 13, 14, 'Reclassement ADP', `01/04/${M.Y()}`]));
    expect(feuille(bo, 'BRD REC Exécution-maîtrise')!.rows[0][0]).toBe(b.nni);
    expect(feuille(bo, 'RD REC Cadres')!.rows[0][3]).toBe(1);
  });
  it('liste les longues maladies O1 ou O3 avec la fin théorique à 3 ans et l’attribution de NR', () => {
    const [a] = st;
    a.code = 'OO21O1102' + '0NNNNNNN';
    a.lmal = '2025-09-15';
    a.dnr = '2023-01-01';
    a.gf = 6;
    pose(a.nni, 'nr', 1, { mot: 'NR avt choix' });
    const lm = feuille(B.bordereaux('', st), 'BRD LM Exécution-maîtrise')!;
    expect(lm.rows[0]).toEqual([a.nni, a.nom, expect.any(String), 6, a.nr, '01/01/2023', '15/09/2025', '15/09/2028', 'Oui']);
  });
  it('reprend le nom, la date et la forclusion des CSP', () => {
    expect(B.setCsp('cadre', 'nom', 'CSP Cadres fictive')).toBe(true);
    B.setCsp('cadre', 'date', '2027-03-12');
    B.setCsp('cadre', 'forclusion', '2027-02-20');
    expect(B.enteteSession('ich')).toEqual(['CSP Cadres fictive du 12/03/2027', 'Accélérée - Forclusion du 20/02/2027']);
    expect(B.setCsp('em', 'forclusion', '2027-02-20')).toBe(false);
  });
});

describe('faits générateurs numérotés (RG-160)', () => {
  it('ACR : N03 au choix, G22 pour le GF ADP ; ACRNS pour les non statutaires ; numéro dans le nom du fichier', () => {
    const [a, b] = st;
    pose(a.nni, 'nr', 1, { mot: 'NR avt choix' });
    pose(b.nni, 'gf', true, { mot: 'GF ADP', date: `${M.Y()}-04-01` });
    const [acr, ns] = B.fgAriel('2027-03-12', st);
    expect(acr.fichier).toBe('ACR_01_9999X');
    expect(ns.fichier).toBe('ACRNS_01_9999X');
    expect(acr.rows.find((r) => r[0] === a.nni)![1]).toBe('N03');
    expect(acr.rows.find((r) => r[0] === b.nni)).toEqual([b.nni, 'G22', b.gf, b.nr, b.gf + 1, expect.any(Number), `${M.Y()}-04-01`]);
    expect(B.numeroterFG('ariel', [acr.fichier])).toBe(true);
    expect(B.fgAriel('2027-03-12', st)[0].fichier).toBe('ACR_02_9999X');
    expect(M.journal()[0].txt).toContain('ACR_01_9999X');
  });
  it('EVIC sur la période DSN, JDD en heures (7 h par jour, 15 jours au plus), salariés bloqués exclus', () => {
    const [a, b, c] = st;
    a.dsnDeb = `${M.Y() - 1}-01-01`;
    a.dsnFin = `${M.Y() - 1}-12-31`;
    pose(a.nni, 'pp', 1200);
    pose(b.nni, 'jd', 20);
    c.code = 'OO21N1102' + '0NNNNONN'; // position 15 : parti
    pose(c.nni, 'pp', 900);
    const [evic, jdd] = B.fgEvicJdd(st);
    expect(evic.fichier).toBe('EVIC_01_9999X');
    const la = evic.rows.find((r) => r[0] === a.nni)!;
    expect(la.slice(1, 4)).toEqual([`${M.Y() - 1}-01-01`, `${M.Y() - 1}-12-31`, `${M.Y() - 1}-12-31`]);
    expect(la[5]).toBe(1200);
    expect(evic.rows.find((r) => r[0] === c.nni)).toBeUndefined();
    expect(jdd.rows).toEqual([[b.nni, `04/01/${M.Y()}`, `04/01/${M.Y()}`, '9Z14', 105, `RECO ${M.Y()}- Attribution JDD A-1`]]);
  });
  it('les éditions sont réservées aux RH', () => {
    M.setUser(M.USERS.find((u) => u.role === 'manager')!.id);
    expect(B.numeroterFG('jdd', [])).toBe(false);
    expect(B.setCsp('em', 'nom', 'x')).toBe(false);
  });
});
