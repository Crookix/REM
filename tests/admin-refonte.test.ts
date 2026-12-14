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

describe('exceptions salariés', () => {
  it('rend un salarié au forfait jours éligible aux JDD, pour la campagne ou de façon permanente', () => {
    const e = M.E.find((x) => !M.jddOk(x.nni))!;
    expect(M.addExc({ nni: e.nni, k: 'jdd', v: true, motif: 'Régime horaire' }, noop)).toBe(true);
    expect(M.jddOk(e.nni)).toBe(true);
    expect(M.excOf(e.nni, 'jdd')!.c).toBe(M.S.cur);
    expect(M.addExc({ nni: e.nni, k: 'jdd', v: false, motif: 'Correction', perm: true }, noop)).toBe(true);
    expect(M.jddOk(e.nni)).toBe(false);
    expect(M.excOf(e.nni, 'jdd')!.c).toBeUndefined();
    M.removeExc(M.excOf(e.nni, 'jdd')!.id, noop);
  });
  it('exclut un salarié sans mesure : plus de saisie, plus compté à examiner', () => {
    const e = M.E.find((x) => !x.ns && x.team === 'auto' && !M.liveMeasures(x.nni).length)!;
    const n0 = M.progress(['auto']).n;
    expect(M.addExc({ nni: e.nni, k: 'exclu', motif: 'Détachement' }, noop)).toBe(true);
    expect(M.exclu(e.nni)).toBe(true);
    expect(M.progress(['auto']).n).toBe(n0 - 1);
    M.setUser('sf');
    expect(M.canEdit(e.nni, 'nr')).toBe(false);
    M.setUser('ig');
    expect(M.empAlerts(e.nni)).toEqual([]);
    M.removeExc(M.excOf(e.nni, 'exclu')!.id, noop);
    expect(M.exclu(e.nni)).toBe(false);
  });
  it('refuse d’exclure un salarié qui a déjà une mesure', () => {
    const e = M.E.find((x) => M.liveMeasures(x.nni).length > 0)!;
    let msg = '';
    expect(M.addExc({ nni: e.nni, k: 'exclu', motif: 'Départ' }, (m) => (msg = m))).toBe(false);
    expect(msg).toContain('retirez-les');
  });
  it('pose une exception sur plusieurs salariés, annulable d’un coup', () => {
    const l = M.E.filter((x) => !M.excOf(x.nni, 'jdd')).slice(0, 3).map((x) => x.nni);
    const r = M.addExcs(l, { k: 'jdd', v: true, motif: 'Accord' });
    expect(r.n).toBe(3);
    expect(l.every((n) => M.excOf(n, 'jdd'))).toBe(true);
    M.restoreUndo();
    expect(l.some((n) => M.excOf(n, 'jdd'))).toBe(false);
  });
  it('réserve les exceptions aux RH', () => {
    M.setUser('sf');
    expect(M.addExc({ nni: M.E[0].nni, k: 'exclu', motif: 'x' }, noop)).toBe(false);
    M.setUser('ig');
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
    if (e.rvid) expect(M.tauxDefaut(e.nni, 'pp')).toBe(M.rviTaux(e.rvid));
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
