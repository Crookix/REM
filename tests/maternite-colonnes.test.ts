import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { parseSheet } from '../src/domain/importRH';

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

describe('colonnes de l’extraction lues à l’import (B11)', () => {
  it('lit Commentaire 2, taux modulé et individuel de RVI, période DSN et date de CSP', () => {
    const r = parseSheet(
      [
        ['Nom-Prénom - NNI', 'GF', 'NR', 'Commentaire 2', 'Taux Modulé de RVI A-1', 'Taux individuel', 'Date de début DSN', 'Date de fin DSN', 'Date de CSP'],
        ['TEST Ada - T00001', 12, 200, '  Retour de détachement ', 0.08, 0.075, 46023, 46326, '15/03/2027'],
        ['TEST Bob - T00002', 12, 200, '', '', '', '', '', ''],
      ],
      (nr) => nr >= 60 && nr <= 370,
    )!;
    expect(r.emps[0]).toMatchObject({ com2: 'Retour de détachement', rvitm: 0.08, txind: 0.075, dsnDeb: '2026-01-01', dsnFin: '2026-10-31', dcsp: '2027-03-15' });
    expect(r.emps[1]).toMatchObject({ com2: '', rvitm: null, txind: null, dsnDeb: null, dcsp: null });
  });
});

describe('congé maternité : taux en baisse (B2, RG-155)', () => {
  const MAT = 'OO41N110201NNNNNN';
  const prep = () => {
    const e = M.EMP['H40218'];
    M.setUser(M.USERS.find((u) => u.role === 'manager' && u.team === e.team)!.id);
    delete M.S.m[e.nni + ':pp'];
    e.msrvi = 40000;
    e.rvit = 0.06;
    e.rvitm = 0.08;
    return e;
  };
  it('avertit quand la RVI proposée est sous le taux modulé de l’an dernier, sans bloquer', () => {
    const e = prep();
    e.code = MAT;
    const b = M.primeBase(e.nni, 'pp'),
      cinq = Math.round(b * 0.05);
    expect(M.baisseMaternite(e.nni, 'pp', cinq)).toMatchObject({ a1: 8 });
    expect(M.baisseMaternite(e.nni, 'pp', Math.round(b * 0.085))).toBeNull();
    const msgs: string[] = [];
    expect(M.saisirMontant(e.nni, 'pp', String(cinq), (m) => msgs.push(m))).toBe(true);
    expect(M.vv(e.nni, 'pp')).toBe(cinq);
    expect(msgs[0]).toContain('Congé maternité : 5\u00a0%');
    expect(msgs[0]).toContain('sous le taux de l’an dernier (8\u00a0%)');
    expect(M.motifsRH(e.nni).some((x) => x.startsWith('Congé maternité : 5\u00a0%'))).toBe(true);
    expect(M.montantsAVerifier(e.team).find((c) => c.nni === e.nni)).toMatchObject({ t: 'pp', maternite: true });
  });
  it('se replie sur le taux réel quand le taux modulé manque', () => {
    const e = prep();
    e.code = MAT;
    e.rvitm = null;
    const b = M.primeBase(e.nni, 'pp');
    expect(M.baisseMaternite(e.nni, 'pp', Math.round(b * 0.05))).toMatchObject({ a1: 6 });
    expect(M.baisseMaternite(e.nni, 'pp', Math.round(b * 0.07))).toBeNull();
  });
  it('ne signale rien hors congé maternité', () => {
    const e = prep();
    e.code = 'OO41N110200NNNNNN';
    expect(M.baisseMaternite(e.nni, 'pp', Math.round(M.primeBase(e.nni, 'pp') * 0.05))).toBeNull();
    e.code = MAT;
    expect(M.baisseMaternite(e.nni, 'pp', 0)).toBeNull();
  });
});

describe('dotation RVI au taux individuel (RG-156)', () => {
  it('prend le taux individuel de chaque salarié, à défaut le taux du dispositif', () => {
    const e = M.EMP['H40218'],
      d = M.dispRVI(e.nni)!;
    expect(d).toBeTruthy();
    const avant = M.dotRviDisp(e.team, d),
      b = M.primeBase(e.nni, 'pp');
    expect(M.tauxRviDot(e.nni, d)).toBe(M.rviTaux(d));
    e.txind = (M.rviTaux(d) + 2) / 100;
    expect(M.tauxRviDot(e.nni, d)).toBeCloseTo(M.rviTaux(d) + 2, 6);
    expect(M.dotRviDisp(e.team, d) - avant).toBeCloseTo((b * 2) / 100, -1);
    e.txind = 0;
    expect(M.tauxRviDot(e.nni, d)).toBe(0);
    e.txind = null;
    expect(M.dotRviDisp(e.team, d)).toBe(avant);
  });
});
