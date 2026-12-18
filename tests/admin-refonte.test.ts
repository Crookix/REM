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
const noop = () => {};

describe('mesures salariales', () => {
  it('fixe la date proposée par type de mesure', () => {
    M.setRegle('pe', M.modePatch('defaut'), noop);
    M.setRegle('pe', { jour: '04-01' }, noop);
    expect(M.regleDate('pe')).toBe('2027-04-01');
    expect(M.dateDefaut(M.E[0].nni, 'pe')).toBe('2027-04-01');
    M.setRegle('pe', M.modePatch('saisieMois'), noop);
    expect(M.dateMode(M.regleOf('pe'))).toBe('saisieMois');
    expect(M.dateDefaut(M.E[0].nni, 'pe')).toBe('');
    M.resetRegles(noop);
    expect(M.dateMode(M.regleOf('NR mobilité'))).toBe('saisieMois');
    expect(M.dateMode(M.regleOf('AI Reconnaissance'))).toBe('imposee');
  });
  it('trace chaque changement dans l’historique de la campagne', () => {
    const n = M.journal().length;
    M.setRegle('GF ADP', { env: false }, noop);
    expect(M.journal().length).toBe(n + 1);
    expect(M.journal()[0].txt).toContain('Changement de GF (ADP)');
    expect(M.journal()[0].txt).toContain('hors enveloppe');
    M.resetRegles(noop);
  });
});

describe('profils de primes (spec 004)', () => {
  it('rattache chaque salarié au premier profil dont la règle correspond', () => {
    const cadre = M.E.find((x) => !x.ns && M.forfait(x.nni))!,
      em = M.E.find((x) => !x.ns && !M.forfait(x.nni))!,
      ns = M.E.find((x) => x.ns)!;
    expect(M.profilOf(cadre.nni)!.nom).toBe('Cadre au forfait jours');
    expect(M.primesOf(cadre.nni)).toEqual(['RPC', 'PvPA']);
    expect(M.profilOf(em.nni)!.nom).toBe('Exécution-maîtrise');
    expect(M.profilOf(ns.nni)).toBeNull();
    expect(M.motifsRH(ns.nni)).toContain('Sans profil de primes');
  });
  it('limite les primes du manager à celles du profil, dans le modèle', () => {
    const cadre = M.E.find((x) => !x.ns && M.forfait(x.nni) && !M.gm(x.nni, 'jd'))!;
    M.setUser(M.USERS.find((u) => u.role === 'manager' && u.team === cadre.team)!.id);
    expect(M.primeOk(cadre.nni, 'jd')).toBe(false);
    expect(M.canEdit(cadre.nni, 'jd')).toBe(false);
    expect(M.setVal(cadre.nni, 'jd', 2, noop)).toBe(false);
    expect(M.primeOk(cadre.nni, 'pe')).toBe(true);
    M.setUser('ig');
  });
  it('donne PVPA et JDD quand les deux sont cochés', () => {
    const em = M.E.find((x) => !x.ns && !M.forfait(x.nni))!;
    expect(M.primeOk(em.nni, 'pe')).toBe(true);
    expect(M.primeOk(em.nni, 'jd')).toBe(true);
    expect(M.primeLib(em.nni, 'pp')).toBe('RPEM');
  });
  it('laisse les RH corriger le profil d’un salarié, et créer profils et primes', () => {
    const ns = M.E.find((x) => x.ns)!;
    expect(M.setProfilEmp([ns.nni], 'p-em')).toBe(true);
    expect(M.profilOf(ns.nni)!.id).toBe('p-em');
    expect(M.profilCorrige(ns.nni)).toBe(true);
    expect(M.setProfilEmp([ns.nni], null)).toBe(true);
    expect(M.profilOf(ns.nni)).toBeNull();
    const id = M.addProfil('Non statutaires')!;
    M.setRegleProfil(id, 'statut', 'ns');
    expect(M.addPrime('Prime projet', 'pvpa', 1, 3, '99X')).toBe(true);
    M.togglePrime(id, 'Prime projet', true);
    expect(M.profilOf(ns.nni)!.id).toBe(id);
    expect(M.primeLib(ns.nni, 'pe')).toBe('Prime projet');
    expect(M.tauxMax(ns.nni, 'pe')!.max).toBe(3);
    M.restoreUndo();
    expect(M.primeOk(ns.nni, 'pe')).toBe(false);
  });
  it('réaffecte par lot les salariés d’un profil à un autre profil, puis les rend à la règle', () => {
    const fj = M.E.filter((x) => M.profilOf(x.nni)?.id === 'p-fj').slice(0, 3).map((x) => x.nni);
    expect(fj.length).toBeGreaterThan(1);
    expect(M.setProfilEmp(fj, 'p-em')).toBe(true);
    expect(fj.every((n) => M.profilOf(n)!.id === 'p-em' && M.profilCorrige(n))).toBe(true);
    expect(M.setProfilEmp(fj, null)).toBe(true);
    expect(fj.every((n) => M.profilOf(n)!.id === 'p-fj' && !M.profilCorrige(n))).toBe(true);
  });
  it('réserve les profils aux RH et à l’administrateur', () => {
    for (const u of ['sf', 'vu', 'cl']) {
      M.setUser(u);
      expect(M.addProfil('X')).toBeNull();
      expect(M.addPrime('Y', 'rvi', 1, 2, '')).toBe(false);
      expect(M.setProfilEmp([M.E[0].nni], '')).toBe(false);
    }
    M.setUser('ig');
  });
  it('n’a plus d’exception ni d’exclusion, et efface les anciennes au chargement', () => {
    expect('addExc' in M).toBe(false);
    expect('exclu' in M).toBe(false);
    expect(M.S.exc).toBeUndefined();
  });
});

describe('taux pré-remplis des primes', () => {
  it('pré-remplit au taux par défaut, le manager ajuste, les non ajustées se retirent', () => {
    M.setTauxDef('pe', 2);
    const l = M.aPreremplir('pe');
    expect(l.length).toBeGreaterThan(0);
    const e = l.find((x) => x.team === 'auto')!;
    expect(M.preremplir('pe', noop)).toBe(l.length);
    const m = M.gm(e.nni, 'pe')!;
    expect(m.def).toBe(true);
    expect(m.val).toBe(Math.round(M.primeBase(e.nni, 'pe') * 0.02));
    M.setUser('sf');
    M.setVal(e.nni, 'pe', +m.val + 100, noop);
    expect(M.gm(e.nni, 'pe')!.def).toBeUndefined();
    M.setUser('ig');
    const n = M.preremplies('pe').length;
    expect(M.retirerPreremplies('pe', noop)).toBe(n);
    expect(M.gm(e.nni, 'pe')).toBeDefined();
    expect(M.preremplies('pe').length).toBe(0);
  });
  it('prend le taux du dispositif de RVI quand c’est demandé', () => {
    M.setTauxDef('pp', 5);
    const e = M.E[0];
    expect(M.tauxDefaut(e.nni, 'pp')).toBe(5);
    M.setTauxDef('ppDisp', true);
    // le dispositif est celui du profil du salarié
    expect(M.tauxDefaut(e.nni, 'pp')).toBe(M.rviTaux(M.dispRVI(e.nni)));
    M.setTauxDef('pp', 0);
    M.setTauxDef('ppDisp', false);
  });
});

describe('alertes', () => {
  it('signale durée sans NR et temps dans le GF selon les seuils, et se désactive à 0', () => {
    const e = M.E.find((x) => !x.ns && (M.ancGF(x.nni) ?? 0) >= 3)!;
    M.setAlerte('tempsGF', 3);
    expect(M.empAlerts(e.nni).some((t) => t.includes(`en GF ${e.gf}`))).toBe(true);
    M.setAlerte('tempsGF', 0);
    M.setAlerte('sansNR', 0);
    expect(M.empAlerts(e.nni)).toEqual([]);
    M.setAlerte('sansNR', 4);
    M.setAlerte('tempsGF', 6);
  });
  it('ne lève plus les anciens contrôles de taux et de délai', () => {
    const m = Object.values(M.S.m).find((x) => x.t === 'pp' && +x.val > 0);
    if (m) expect(M.alerts(m).some((a) => a.includes('repère'))).toBe(false);
  });
});

describe('campagne', () => {
  it('ajoute, modifie et retire une date du calendrier', () => {
    expect(M.addJalon('Réunion CODIR', '2027-01-30', noop)).toBe(true);
    const j = M.jalons().find((x) => x.lib === 'Réunion CODIR')!;
    M.setJalon(j.id, { date: '2027-02-02' });
    expect(M.jalons().find((x) => x.id === j.id)!.date).toBe('2027-02-02');
    M.removeJalon(j.id);
    expect(M.jalons().some((x) => x.id === j.id)).toBe(false);
    expect(M.addJalon('', '2027-01-30', noop)).toBe(false);
  });
  it('prend le N+1 dans l’organisation, plus dans la campagne', () => {
    const t = M.TEAMS[0].id;
    M.camp().supervisors = { [t]: 'zz' };
    expect(M.supervisorId(t)).not.toBe('zz');
    delete M.camp().supervisors;
  });
});
