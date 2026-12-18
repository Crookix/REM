import { afterEach, describe, expect, it, vi } from 'vitest';

describe('isolation de la démonstration publique', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('ignore les deux stockages historiques, refuse les imports et les identités externes', async () => {
    vi.stubEnv('VITE_DEMO_PUBLIQUE', '1');
    vi.resetModules();
    const ancien = JSON.stringify({ v: 4, imp: { emps: [{ nni: 'A12345', nom: 'Donnée test externe' }] } });
    const anciensDroits = JSON.stringify({ habilitations: [{ nni: 'A12345', nom: 'Donnée test externe' }], historique: [] });
    const mem = new Map([['rem-demo-v1', ancien], ['rem-habilitations-demo', anciensDroits]]);
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v) });
    const M = await import('../src/state/model');
    const H = await import('../src/state/habilitations');
    const Session = await import('../src/state/session');
    const fetch = vi.fn();
    M.load();
    expect(M.E).toHaveLength(29);
    expect(M.S.imp).toBeUndefined();
    expect((await Session.ouvrirSession(fetch)).k).toBe('demo');
    expect(fetch).not.toHaveBeenCalled();
    M.setUser('ad');
    const neuf = await H.charger();
    expect(neuf.habilitations).toHaveLength(15);
    await expect(H.ajouter({ nni: 'A12345', nom: 'Donnée test externe', profil: 'rh', equipe: '' }, neuf)).rejects.toThrow(/fictif/);
    const sal = M.E[0];
    await H.ajouter({ nni: sal.nni, nom: 'Nom externe', profil: 'rh', equipe: '' }, neuf);
    expect((await H.charger()).habilitations.find(h => h.nni === sal.nni)?.nom).toBe(sal.nom);
    expect(mem.get('rem-public-demo-v1')).toContain('habLocal');
    M.load();
    expect((await H.charger()).habilitations).toHaveLength(16);
    expect(() => M.commitImport('test.xlsx', 'test', { emps: [], pb: [], found: 0 })).toThrow(/désactivé/);
    // Même un import déposé par erreur dans le nouvel espace n'est pas chargé.
    mem.set('rem-public-demo-v1', ancien);
    M.load();
    expect(M.S.imp).toBeUndefined();
    expect(M.E).toHaveLength(29);
    expect((await H.charger()).habilitations).toHaveLength(15);
    expect(mem.get('rem-demo-v1')).toBe(ancien);
    expect(mem.get('rem-habilitations-demo')).toBe(anciensDroits);
  });
});
