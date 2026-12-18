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

/** Fichier RH fictif : un salarié par NNI, rangé dans l'équipe donnée (FSDUM). */
const fichier = (nnis: string[], eq: Record<string, string> = {}) => {
  const r = parseSheet(
    [['Nom-Prénom - NNI', 'GF', 'NR', 'FSDUM (Libellé)', 'DUM', 'Masse salariale annuelle réelle'], ...nnis.map((n, i) => [`TEST Salarié${i} - ${n}`, 9, 200, eq[n] || 'Équipe A', 'DIRTEST', 40000])],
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

  it("réimport : les enveloppes suivent leur équipe et se recalculent avec ses salariés", () => {
    M.commitImport('rh.xlsx', 'Feuil1', fichier(['A00001', 'A00002', 'B00001'], { B00001: 'Équipe B' }));
    const id = (nom: string) => M.TEAMS.find((t) => t.nom === nom)!.id;
    const c = M.camp();
    c.cfg.pp = { mode: 'u', v: { [id('Équipe A')]: 5000, [id('Équipe B')]: 3000 } };
    c.cfg.pe = { mode: 'pct', pct: 10, v: {} };
    c.nrGroups = [{ group: 'DIRTEST', owner: 'dum:DIRTEST', limit: 4, members: [id('Équipe A'), id('Équipe B')] }];
    const peA = M.dotOf(id('Équipe A'), 'pe');
    // l'équipe A arrive en tête de fichier sous un autre id, perd A00002 ; l'équipe B disparaît
    const res = fichier(['C00001', 'A00001'], { C00001: 'Équipe C' });
    const b = M.bilanImport(res);
    expect(b.enveloppesPerdues).toEqual(['Équipe B']);
    expect(M.libBilanImport(b).join(' ')).toContain("Cette équipe n'est plus dans le fichier");
    M.commitImport('rh2.xlsx', 'Feuil1', res);
    expect(id('Équipe A')).not.toBe('t1');
    expect(M.dotOf(id('Équipe A'), 'pp')).toBe(5000);
    expect(M.dotOf(id('Équipe C'), 'pp')).toBe(0);
    expect(M.dotOf(id('Équipe A'), 'pe')).toBeLessThan(peA);
    expect(Object.keys(M.camp().cfg.pp.v)).toEqual([id('Équipe A')]);
    expect(M.camp().nrGroups).toEqual([{ group: 'DIRTEST', owner: 'dum:DIRTEST', limit: 4, members: [id('Équipe A')] }]);
  });
});

describe('import RH : profils de primes (spec 004)', () => {
  it('retire les profils fictifs au premier import et garde au réimport les corrections RH des salariés retrouvés', () => {
    expect(M.profils().length).toBeGreaterThan(0);
    M.setUser('ig');
    M.commitImport('rh.xlsx', 'Feuil1', fichier(['A00001', 'A00002']));
    expect(M.profils()).toEqual([]);
    M.setUser('ad');
    const id = M.addProfil('Tous les statutaires')!;
    M.setRegleProfil(id, 'statut', 'st');
    M.togglePrime(id, 'RPC', true);
    expect(M.setProfilEmp(['A00001', 'A00002'], '')).toBe(true);
    M.commitImport('rh.xlsx', 'Feuil1', fichier(['A00001', 'A00003']));
    expect(M.profils().map((p) => p.nom)).toEqual(['Tous les statutaires']);
    expect(M.profilOf('A00001')).toBeNull();
    expect(M.S.profEmp).toEqual({ A00001: '' });
    expect(M.profilOf('A00003')!.id).toBe(id);
  });
  it('garde une prime déjà saisie hors du profil, la signale aux RH et ne permet que de la retirer', () => {
    const cadre = M.E.find((x) => !x.ns && M.forfait(x.nni) && !M.gm(x.nni, 'jd'))!;
    M.S.m[cadre.nni + ':jd'] = { t: 'jd', nni: cadre.nni, val: 2, date: M.camp().effetPrime, st: 'brouillon', log: [] };
    expect(M.motifsRH(cadre.nni).some((x) => x.startsWith('Prime hors profil'))).toBe(true);
    M.setUser(M.USERS.find((u) => u.role === 'manager' && u.team === cadre.team)!.id);
    const msgs: string[] = [];
    expect(M.setVal(cadre.nni, 'jd', 3, (m) => msgs.push(m))).toBe(false);
    expect(msgs[0]).toContain('hors du profil');
    expect(M.setVal(cadre.nni, 'jd', 0, () => {})).toBe(true);
  });
});
