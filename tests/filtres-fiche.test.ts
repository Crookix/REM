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
  M.setUser('ig');
});

describe('alerte RH à traiter (F-08)', () => {
  it('ne retient que les mesures envoyées avec une alerte non levée, comme l’accueil RH', () => {
    const ms = M.scopeMeasures();
    const rh = ms.filter(M.alerteATraiter);
    expect(rh.length).toBeGreaterThan(0);
    expect(rh.every((m) => m.st !== 'brouillon' && m.st !== 'validee' && M.alertOpen(m))).toBe(true);
    const sal = new Set(rh.map((m) => m.nni));
    const anc = M.E.filter((e) => M.empAlerts(e.nni).length > 0);
    // les points d'ancienneté ne se confondent plus avec les alertes RH
    expect(anc.length).toBeGreaterThan(sal.size);
  });
});

describe('état du salarié (F-08, F-12)', () => {
  it('« Modifié après envoi » l’emporte sur « En validation » quand une mesure a changé depuis l’envoi', () => {
    const m = Object.values(M.S.m).find((x) => M.isMod(x));
    expect(m).toBeDefined();
    expect(M.stEmp(m!.nni).k).toBe('mod');
  });
});
