import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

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
let msgs: string[] = [];
const note = (m: string) => void msgs.push(m);
/** Espaces insécables du format français ramenés à des espaces simples. */
const sp = (x: string | undefined) => (x ?? '').replace(/\s/g, ' ');
beforeAll(async () => {
  M = await import('../src/state/model');
  M.load();
});
beforeEach(() => {
  M.resetDemo();
  // Marc Olivier, non statutaire, n'a pas de profil dans la démo : les RH lui donnent celui des cadres au forfait jours
  M.setUser('ig');
  M.setProfilEmp(['N70245'], 'p-fj');
  // ces tests portent sur les seuils des RH : le taux maximum du RPC (RG-135) est relevé pour ne pas interférer
  M.setDisp('RPC', 'max', 100);
  msgs = [];
});

/** Marc Olivier : non statutaire de l'équipe de Karim Benali, fixe 61 500 €, sans mesure dans la démo. */
const marc = () => M.E.find((e) => e.nni === 'N70245')!;

describe('seuils sur les montants', () => {
  it('a des seuils par défaut et les laisse régler aux RH, pas au manager', () => {
    expect(M.seuilCfg()).toEqual({ ai: 10, pp: 15, pe: 15, plafond: 50 });
    M.setUser('kb');
    M.setSeuil('pp', 20);
    expect(M.seuilCfg().pp).toBe(15);
    M.setUser('ig');
    M.setSeuil('pp', 20);
    expect(M.seuilCfg().pp).toBe(20);
    M.setSeuil('pp', 0);
    expect(M.seuilCfg().pp).toBe(0);
  });

  it('classe un montant : correct, à vérifier ou refusé', () => {
    const n = marc().nni;
    expect(M.verifMontant(n, 'pp', 2000).niveau).toBe('ok');
    const v = M.verifMontant(n, 'pp', 12300);
    expect(v.niveau).toBe('verifier');
    expect(Math.round(v.pct)).toBe(20);
    expect(sp(M.libVerif(n, 'pp', v))).toBe('20 % du fixe : vérifiez le montant');
    expect(M.verifMontant(n, 'ai', 7000).niveau).toBe('verifier');
    expect(M.verifMontant(n, 'pp', 999999).niveau).toBe('refuse');
  });

  it('ne signale aucun montant de la démo', () => {
    M.TEAMS.forEach((t) => expect(M.montantsAVerifier(t.id)).toEqual([]));
  });
});

describe('saisie d’un montant', () => {
  it('refuse un montant au-delà du plafond et garde la valeur précédente', () => {
    M.setUser('kb');
    const n = marc().nni;
    expect(M.saisirMontant(n, 'pp', '2000', note)).toBe(true);
    expect(M.saisirMontant(n, 'pp', '999999', note)).toBe(false);
    expect(M.vv(n, 'pp')).toBe(2000);
    expect(sp(msgs.at(-1))).toBe('Montant refusé : 1 626 % du fixe, au-delà du plafond de 50 % fixé par les RH.');
    expect(M.saisirMontant(n, 'ai', '1e9', note)).toBe(false);
    expect(M.vv(n, 'ai')).toBe(0);
  });

  it('refuse un montant négatif ou du texte avec un message', () => {
    M.setUser('kb');
    const n = marc().nni;
    expect(M.saisirMontant(n, 'ai', '-500', note)).toBe(false);
    expect(msgs.at(-1)).toBe('Montant positif, en euros.');
    expect(M.saisirMontant(n, 'ai', 'abc', note)).toBe(false);
    expect(M.saisirMontant(n, 'pp', '-3', note, true)).toBe(false);
    expect(msgs.at(-1)).toBe('Taux positif, en pourcentage.');
    expect(M.vv(n, 'ai')).toBe(0);
  });

  it('enregistre un montant à vérifier et le rappelle avant la transmission', () => {
    M.setUser('kb');
    const n = marc().nni;
    expect(M.saisirMontant(n, 'pp', '12300', note)).toBe(true);
    expect(M.vv(n, 'pp')).toBe(12300);
    expect(M.montantsAVerifier('meca')).toEqual([{ nni: n, t: 'pp', pct: expect.closeTo(20, 1) }]);
  });

  it('accepte les espaces, la virgule et le signe € ou %', () => {
    M.setUser('kb');
    const n = marc().nni;
    expect(M.saisirMontant(n, 'pp', '1 500 €', note)).toBe(true);
    expect(M.vv(n, 'pp')).toBe(1500);
    expect(M.saisirMontant(n, 'pp', '3,25 %', note, true)).toBe(true);
    expect(M.vv(n, 'pp')).toBe(1999);
  });

  it('ne contrôle pas un montant quand le fixe est inconnu', () => {
    const e = marc(),
      fixe = e.fixe;
    e.fixe = 0;
    try {
      expect(M.verifMontant(e.nni, 'ai', 5000).niveau).toBe('ok');
    } finally {
      e.fixe = fixe;
    }
  });

  it('accepte un taux en % et un champ vidé retire la mesure', () => {
    M.setUser('kb');
    const n = marc().nni;
    expect(M.saisirMontant(n, 'pp', '3,25', note, true)).toBe(true);
    expect(M.vv(n, 'pp')).toBe(1999);
    M.saisirMontant(n, 'pp', '', note);
    expect(M.vv(n, 'pp')).toBe(0);
  });
});
