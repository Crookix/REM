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
});
const noop = () => {};

describe('règles par type de mesure', () => {
  it('reprend par défaut les règles historiques', () => {
    expect(M.camp().regles).toBeUndefined();
    expect(M.regleOf('NR avt choix')).toMatchObject({ date: 'libre', saisie: false, env: true, code: 'N03' });
    expect(M.regleOf('NR mobilité')).toMatchObject({ date: 'mois', saisie: true });
    expect(M.regleOf('GF ADP')).toMatchObject({ date: 'mois', saisie: true, code: 'G22' });
    expect(M.regleOf('AI Reconnaissance')).toMatchObject({ date: 'imposee', jour: '01-01' });
    expect(M.regleOf('jd')).toMatchObject({ env: true, code: '9Z14' });
  });
  it('applique une date imposée réglée par les RH, aux nouvelles mesures comme aux mesures en cours', () => {
    M.setUser('sf');
    const e = M.E.find((x) => !x.ns && x.team === 'auto' && !M.gm(x.nni, 'nr'))!;
    M.setVal(e.nni, 'nr', 1, noop);
    expect(M.gm(e.nni, 'nr')!.date).toBe(M.camp().effet);
    M.setUser('ig');
    M.setRegle('NR avt choix', { date: 'imposee', jour: '07-01' }, noop);
    expect(M.gm(e.nni, 'nr')!.date).toBe('2027-07-01');
    M.setUser('sf');
    M.setDate(e.nni, ['nr'], '2027-03-15', noop);
    expect(M.gm(e.nni, 'nr')!.date).toBe('2027-07-01');
    M.setUser('ig');
    M.setRegle('NR avt choix', { date: 'libre' }, noop);
    M.setRegle('NR avt choix', { jour: undefined }, noop);
    expect(M.camp().regles?.['NR avt choix']).toBeUndefined();
  });
  it('rend la date obligatoire sans défaut, ou toujours au 1er du mois', () => {
    M.setUser('ig');
    M.setRegle('pe', { saisie: true }, noop);
    M.setUser('sf');
    const e = M.E.find((x) => !x.ns && x.team === 'auto' && !M.gm(x.nni, 'pe'))!;
    M.setVal(e.nni, 'pe', 500, noop);
    expect(M.gm(e.nni, 'pe')!.date).toBe('');
    M.setUser('ig');
    M.setRegle('pe', { saisie: false, date: 'mois' }, noop);
    M.setUser('sf');
    M.setDate(e.nni, ['pe'], '2027-05-17', noop);
    expect(M.gm(e.nni, 'pe')!.date).toBe('2027-05-01');
    M.setUser('ig');
    M.resetRegles(noop);
    expect(M.camp().regles).toBeUndefined();
  });
  it('sort un type de mesure de son enveloppe et change le code d’export', () => {
    M.setUser('ig');
    const ids = M.TEAMS.map((t) => t.id);
    const avant = M.env(ids, 'pe').prop;
    expect(avant).toBeGreaterThan(0);
    M.setRegle('pe', { env: false, code: '34X' }, noop);
    M.setRegle('jd', { env: false }, noop);
    expect(M.env(ids, 'pe').prop).toBe(0);
    const v = Object.values(M.S.m).find((m) => m.t === 'pe' && m.st === 'validee' && M.inCamp(m));
    if (v) expect(M.exportTxt('si')).toContain(';34X;');
    M.resetRegles(noop);
    expect(M.env(ids, 'pe').prop).toBe(avant);
  });
  it('refuse les réglages à un profil autre que RH', () => {
    M.setUser('sf');
    M.setRegle('pp', { env: false }, noop);
    expect(M.camp().regles).toBeUndefined();
  });
});

describe('profils sur une campagne clôturée (recette A2)', () => {
  it('refuse création, rattachement et primes sans changer les données', () => {
    M.setUser('ig');
    const id = M.camp().id;
    const init = M.camp().statut;
    M.setCampStatus(id, 'cloturee');
    const avant = JSON.stringify(M.S);
    expect(M.canProf()).toBe(false);
    expect(M.addProfil('Profil tardif')).toBeNull();
    expect(M.setProfilEmp(['H40218'], '')).toBe(false);
    expect(M.togglePrime('p-fj', 'JDD', true)).toBe(false);
    expect(M.addPrime('Prime tardive', 'rvi', 1, 2, '')).toBe(false);
    expect(JSON.stringify(M.S)).toBe(avant);
    M.setCampStatus(id, init);
    expect(M.canProf()).toBe(true);
  });
});
