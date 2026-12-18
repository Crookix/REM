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
let F: typeof import('../src/domain/format');
let msgs: string[] = [];
const note = (m: string) => void msgs.push(m);
const sp = (x: string | undefined) => (x ?? '').replace(/\s/g, ' ');
beforeAll(async () => {
  M = await import('../src/state/model');
  F = await import('../src/domain/format');
  M.load();
});
beforeEach(() => {
  M.resetDemo();
  // Marc Olivier, non statutaire, n'a pas de profil dans la démo : les RH lui donnent celui des cadres au forfait jours
  M.setUser('ig');
  M.setProfilEmp(['N70245'], 'p-fj');
  msgs = [];
});

describe('date du texte d’annonce (F-15)', () => {
  it('écrit le mois en toutes lettres et « 1er » pour le premier du mois', () => {
    expect(F.fLong('2027-01-01')).toBe('1er janvier 2027');
    expect(F.fLong('2027-03-15')).toBe('15 mars 2027');
    expect(F.fLong('')).toBe('');
  });
});

describe('montant arrondi à l’euro (F-17)', () => {
  it('dit que 12,5 a été arrondi à 13 €', () => {
    M.setUser('kb');
    expect(M.saisirMontant('N70245', 'pp', '12,5', note)).toBe(true);
    expect(M.vv('N70245', 'pp')).toBe(13);
    expect(sp(msgs.at(-1))).toMatch(/^Montant arrondi à l’euro : 13 €\. /);
  });

  it('ne dit rien pour un montant entier', () => {
    M.setUser('kb');
    expect(M.saisirMontant('N70245', 'pp', '1500', note)).toBe(true);
    expect(msgs.at(-1)).not.toMatch(/arrondi/);
  });
});
