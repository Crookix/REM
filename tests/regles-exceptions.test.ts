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
    expect(M.regleOf('NR avt choix')).toMatchObject({ date: 'libre', saisie: false, env: true, code: 'AVC' });
    expect(M.regleOf('NR mobilité')).toMatchObject({ date: 'mois', saisie: true });
    expect(M.regleOf('GF ADP')).toMatchObject({ date: 'mois', saisie: true, code: 'REC' });
    expect(M.regleOf('AI Reconnaissance')).toMatchObject({ date: 'imposee', jour: '01-01' });
    expect(M.regleOf('jd')).toMatchObject({ env: true, code: 'JDD', jdd: 'hf' });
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
  it('ouvre les JDD à tous les salariés si la règle le dit', () => {
    const e = M.E.find((x) => !x.ns && M.forfait(x.nni))!;
    expect(M.jddOk(e.nni)).toBe(false);
    M.setUser('ig');
    M.setRegle('jd', { jdd: 'tous' }, noop);
    expect(M.jddOk(e.nni)).toBe(true);
    M.resetRegles(noop);
  });
  it('refuse les réglages à un profil autre que RH', () => {
    M.setUser('sf');
    M.setRegle('pp', { env: false }, noop);
    expect(M.camp().regles).toBeUndefined();
  });
});

describe('exceptions par salarié', () => {
  it('exige un motif et le profil RH', () => {
    const e = M.E.find((x) => !x.ns)!;
    M.setUser('sf');
    expect(M.addExc({ nni: e.nni, k: 'fj', v: false, motif: 'Temps partiel' }, noop)).toBe(false);
    M.setUser('ig');
    expect(M.addExc({ nni: e.nni, k: 'fj', v: false, motif: '  ' }, noop)).toBe(false);
    expect(M.excs(e.nni)).toHaveLength(0);
  });
  it('force le forfait jours, et la reprise d’une ancienne correction devient une exception', () => {
    M.setUser('ig');
    const e = M.E.find((x) => !x.ns && M.forfait(x.nni))!;
    expect(M.addExc({ nni: e.nni, k: 'fj', v: false, motif: 'Régime horaire' }, noop)).toBe(true);
    expect(M.jddOk(e.nni)).toBe(true);
    expect(M.excs().some((x) => x.nni === e.nni && x.k === 'fj')).toBe(true);
    M.setForfait(e.nni, null, noop);
    expect(M.jddOk(e.nni)).toBe(false);
  });
  it('force la date d’effet, même hors règle, et bloque le manager', () => {
    M.setUser('sf');
    const e = M.E.find((x) => !x.ns && x.team === 'auto' && !M.gm(x.nni, 'gf'))!;
    M.setVal(e.nni, 'gf', true, noop);
    expect(M.gm(e.nni, 'gf')!.date).toBe('');
    M.setUser('ig');
    M.addExc({ nni: e.nni, k: 'date', t: 'gf', v: '2027-04-15', motif: 'Accord de mobilité' }, noop);
    const m = M.gm(e.nni, 'gf')!;
    expect(m.date).toBe('2027-04-15');
    expect(M.dateBloquee(m)).toBe(true);
    expect(M.dateMois(m)).toBe(false);
    M.setUser('sf');
    M.setDate(e.nni, ['gf'], '2027-09-01', noop);
    expect(m.date).toBe('2027-04-15');
    expect(m.log.some((l) => l.a === 'Date d’effet forcée par les RH')).toBe(true);
  });
  it('force un montant de JDD et un surcoût de NR', () => {
    M.setUser('ig');
    const j = Object.values(M.S.m).find((m) => m.t === 'jd' && +m.val > 0)!;
    M.addExc({ nni: j.nni, k: 'montant', t: 'jd', v: 321, motif: 'Régularisation' }, noop);
    expect(M.jddEur(j.nni, +j.val)).toBe(321);
    expect(M.jddEur(j.nni, 0)).toBe(0);
    const n = Object.values(M.S.m).find((m) => m.t === 'nr' && +m.val > 0 && M.inCamp(m))!;
    M.addExc({ nni: n.nni, k: 'montant', t: 'nr', v: 999, motif: 'Coefficient particulier' }, noop);
    expect(M.deltaFull(n)).toBe(999);
  });
  it('sort une mesure de l’enveloppe pour un seul salarié et la trace dans l’export', () => {
    M.setUser('ig');
    const n = Object.values(M.S.m).find(
      (m) => m.t === 'nr' && +m.val > 0 && M.inCamp(m) && !M.excOf(m.nni, 'montant', 'nr'),
    )!;
    const team = M.EMP[n.nni].team;
    const avant = M.env([team], 'nr').prop;
    M.addExc({ nni: n.nni, k: 'env', t: 'nr', motif: 'Décision CODIR' }, noop);
    expect(M.env([team], 'nr').prop).toBe(avant - +n.val);
    const si = M.exportTxt('si');
    expect(si).toContain('# Exceptions RH');
    expect(si).toContain(`${n.nni};${M.EMP[n.nni].nom};Hors enveloppe;`);
    expect(M.exportTxt('csv')).toContain('Hors enveloppe : NR individuel');
  });
  it('remplace une exception du même genre sur la même mesure, et la retire', () => {
    M.setUser('ig');
    const e = M.E.find((x) => !x.ns && !M.excs(x.nni).length)!;
    M.addExc({ nni: e.nni, k: 'date', t: 'pp', v: '2027-05-01', motif: 'a' }, noop);
    M.addExc({ nni: e.nni, k: 'date', t: 'pp', v: '2027-06-01', motif: 'b' }, noop);
    expect(M.excs(e.nni)).toHaveLength(1);
    expect(M.excs(e.nni)[0].v).toBe('2027-06-01');
    M.removeExc(M.excs(e.nni)[0].id, noop);
    expect(M.excs(e.nni)).toHaveLength(0);
  });
});

describe('exceptions sur une campagne clôturée (recette A2)', () => {
  it('refuse ajout, remplacement, retrait, lot et forfait sans changer les données', () => {
    M.setUser('ig');
    const nni = 'H80901';
    const autre = 'H40218';
    const id = M.camp().id;
    const init = M.camp().statut;
    expect(M.addExc({ nni, k: 'exclu', motif: 'Absence' }, noop)).toBe(true);
    const x = M.excOf(nni, 'exclu')!;
    M.setCampStatus(id, 'cloturee');
    const avant = JSON.stringify(M.S);
    const note = (msg: string) => expect(msg).toContain('clôturée');
    expect(M.canEditExceptions()).toBe(false);
    expect(M.addExc({ nni, k: 'exclu', motif: 'Autre motif' }, note)).toBe(false);
    expect(M.addExc({ nni: autre, k: 'jdd', v: true, motif: 'Accord', perm: true }, note)).toBe(false);
    expect(M.addExcs([nni, autre], { k: 'jdd', v: true, motif: 'Accord' }).n).toBe(0);
    M.removeExc(x.id, note);
    M.setForfait(autre, null, note);
    M.setForfait(autre, false, note, 'Accord');
    expect(JSON.stringify(M.S)).toBe(avant);
    expect(M.exclu(nni)).toBe(true);
    M.setCampStatus(id, init);
    expect(M.canEditExceptions()).toBe(true);
    M.removeExc(x.id, noop);
    expect(M.exclu(nni)).toBe(false);
  });
});
