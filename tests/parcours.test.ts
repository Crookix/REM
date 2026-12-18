import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { lc } from '../src/domain/format';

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
const quiet = () => {};
beforeAll(async () => {
  M = await import('../src/state/model');
  M.load();
});
beforeEach(() => {
  M.resetDemo();
});

describe('examen des salariés', () => {
  it('compte un salarié comme examiné dès qu’une mesure est proposée ou qu’il est noté sans mesure', () => {
    M.setUser('kb');
    const e = M.E.find((x) => x.team === 'meca' && !M.liveMeasures(x.nni).length)!;
    expect(M.examined(e.nni)).toBe(false);
    expect(M.stEmp(e.nni).k).toBe('todo');
    M.setRev(e.nni, true, quiet);
    expect(M.examined(e.nni)).toBe(true);
    expect(M.stEmp(e.nni)).toMatchObject({ k: 'none', l: 'Sans mesure' });
    M.setRev(e.nni, false, quiet);
    expect(M.stEmp(e.nni).k).toBe('todo');
  });
  it('fait la somme de l’avancement d’une équipe', () => {
    const t = M.TEAMS[0].id;
    const p = M.progress([t]);
    const es = M.E.filter((e) => e.team === t);
    expect(p.n).toBe(es.length);
    expect(p.exam).toBe(es.filter((e) => M.examined(e.nni)).length);
    const live = es.flatMap((e) => M.liveMeasures(e.nni));
    expect(p.draft + p.sent + p.back + p.val).toBe(live.length);
  });
});

describe('circuit de validation', () => {
  it('valide toutes les mesures de l’équipe avec le dossier, à la validation finale', () => {
    M.setUser('kb');
    M.submitTeam('meca', quiet);
    expect(M.locked('meca')).toBe(true);
    const ms = () => Object.values(M.S.m).filter((m) => M.EMP[m.nni].team === 'meca' && m.t !== 'rs' && m.val);
    expect(ms().length).toBeGreaterThan(0);
    M.setUser('hm');
    M.reviewTeam('meca', null, quiet);
    M.setUser('cl');
    M.reviewTeam('meca', null, quiet);
    // avant la Directrice, rien n'est validé
    expect(ms().filter((m) => m.st === 'transmise').length).toBeGreaterThan(0);
    expect(M.stM(ms().find((m) => m.st === 'transmise')!).l).toBe('En validation');
    M.setUser('pa');
    M.reviewTeam('meca', null, quiet);
    expect(M.dossierValide('meca')).toBe(true);
    ms().forEach((m) => expect(m.st).toBe('validee'));
  });
  it('laisse la personne qui a le dossier en main ajuster une mesure avant de valider', () => {
    M.setUser('kb');
    M.submitTeam('meca', quiet);
    const m = Object.values(M.S.m).find((x) => M.EMP[x.nni].team === 'meca' && x.t === 'nr' && x.st === 'transmise')!;
    expect(M.canEdit(m.nni, 'nr')).toBe(false);
    M.setUser('hm');
    expect(M.canEdit(m.nni, 'nr')).toBe(true);
    M.setUser('cl');
    expect(M.canEdit(m.nni, 'nr')).toBe(false);
  });
  it('renvoie tout le dossier au manager avec un motif', () => {
    M.setUser('kb');
    M.submitTeam('meca', quiet);
    const ms = Object.values(M.S.m).filter((m) => M.EMP[m.nni].team === 'meca' && m.st === 'transmise' && m.t !== 'rs');
    expect(ms.length).toBeGreaterThan(0);
    M.setUser('hm');
    M.reviewTeam('meca', 'À revoir', quiet);
    expect(M.locked('meca')).toBe(false);
    ms.forEach((m) => expect(m.st).toBe('renvoyee'));
  });
  it('valide d’office la réserve CODIR attribuée par la Directrice', () => {
    M.setUser('pa');
    const e = M.E.find((x) => !x.ns && !M.gm(x.nni, 'rs'))!;
    expect(M.setVal(e.nni, 'rs', 1, quiet)).toBe(true);
    expect(M.gm(e.nni, 'rs')!.st).toBe('validee');
    expect(M.canEdit(e.nni, 'rs')).toBe(true);
  });
  it('ne montre la réserve CODIR qu’à la Directrice et aux RH', () => {
    M.setUser('pa');
    expect(M.canRes()).toBe(true);
    M.setUser('ig');
    expect(M.canRes()).toBe(true);
    M.setUser('cl');
    expect(M.isDum(M.user())).toBe(true);
    expect(M.canRes()).toBe(false);
    M.setUser('kb');
    expect(M.canRes()).toBe(false);
  });
});

describe('annonces', () => {
  it('note et retire une annonce, campagne par campagne', () => {
    const n = M.E[0].nni;
    expect(M.announced(n)).toBe('');
    M.setAnn(n, true, quiet);
    expect(M.announced(n)).not.toBe('');
    M.setAnn(n, false, quiet);
    expect(M.announced(n)).toBe('');
  });
});

describe('repères', () => {
  it('ne propose rien pour un non statutaire', () => {
    const e = M.E.find((x) => x.ns)!;
    expect(M.hints(e.nni)).toEqual([]);
  });
  it('signale un salarié sans NR depuis le seuil réglé', () => {
    const e = M.E.find((x) => !x.ns && (M.ancNR(x.nni) ?? 0) >= M.alerteCfg().sansNR)!;
    expect(M.hints(e.nni).some((h) => h.k === 'w' && h.t.startsWith('Sans NR'))).toBe(true);
  });
});

describe('étape de la campagne', () => {
  afterAll(() => {
    vi.useRealTimers();
  });
  it('suit le calendrier de la campagne ouverte', () => {
    const c = M.camp();
    vi.useFakeTimers();
    vi.setSystemTime(new Date(c.ouv + 'T12:00:00'));
    expect(M.phase()).toBe('saisie');
    vi.setSystemTime(new Date(c.arb + 'T12:00:00'));
    expect(M.phase()).toBe('validation');
    vi.setSystemTime(new Date(c.clo + 'T12:00:00'));
    expect(M.phase()).toBe('annonces');
    vi.useRealTimers();
  });
});

describe('libellés en minuscule', () => {
  it('garde les sigles et passe les mots en minuscule', () => {
    expect(lc('Prime de performance')).toBe('prime de performance');
    expect(lc('NR individuel')).toBe('NR individuel');
    expect(lc('Enveloppe NR')).toBe('enveloppe NR');
  });
});

describe('données de démonstration', () => {
  it('ne transmet une mesure qu’avec le dossier de son équipe, et ne la valide qu’au bout du circuit', () => {
    const ms = Object.values(M.S.m).filter((m) => m.t !== 'rs');
    ms.filter((m) => m.st === 'transmise').forEach((m) => expect(M.pendingFor(M.EMP[m.nni].team)).toBeTruthy());
    ms.filter((m) => m.st === 'validee').forEach((m) => expect(M.dossierValide(M.EMP[m.nni].team)).toBe(true));
    ms.filter((m) => m.st === 'brouillon').forEach((m) => expect(M.locked(M.EMP[m.nni].team)).toBe(false));
  });
});

describe('rappels avant de valider un dossier', () => {
  it('signale un dépassement d’enveloppe', () => {
    M.setUser('kb');
    const d = M.env(['meca'], 'nr');
    expect(M.rappelsValidation('meca').some((x) => x.startsWith('Dépassement'))).toBe(d.prop > d.dot);
    const e = M.E.find((x) => x.team === 'meca' && !x.ns && !M.gm(x.nni, 'nr'))!;
    M.setVal(e.nni, 'nr', d.dot + 5, quiet);
    expect(M.rappelsValidation('meca').find((x) => x.startsWith('Dépassement'))).toContain('Enveloppe NR +');
  });
  it('rappelle le motif du renvoi et dit si rien n’a changé depuis', () => {
    M.setUser('kb');
    M.submitTeam('meca', quiet);
    M.setUser('hm');
    M.reviewTeam('meca', 'Revoir les primes', quiet);
    M.setUser('kb');
    const r = () => M.rappelsValidation('meca').find((x) => x.startsWith('Renvoyé'))!;
    expect(r()).toContain('« Revoir les primes »');
    expect(r()).toContain('Rien n’a changé');
    M.submitTeam('meca', quiet, true);
    M.setUser('hm');
    expect(r()).toContain('Rien n’a changé');
    M.reviewTeam('meca', 'Toujours à revoir', quiet);
    M.setUser('kb');
    const m = Object.values(M.S.m).find((x) => M.EMP[x.nni].team === 'meca' && x.t === 'pp')!;
    M.setVal(m.nni, 'pp', +m.val + 100, quiet);
    expect(r()).toContain('« Toujours à revoir »');
    expect(r()).toContain('modifiées depuis');
  });
});

describe('corrections après retour', () => {
  beforeEach(() => {
    M.setUser('kb');
    M.submitTeam('meca', quiet);
    M.setUser('hm');
    M.reviewTeam('meca', 'Vérifier la prime', quiet);
    M.setUser('kb');
  });
  const prime = () => Object.values(M.S.m).find(m => M.EMP[m.nni].team === 'meca' && m.t === 'pp' && m.val)!;

  it('exige un accord explicite et trace un renvoi inchangé', () => {
    M.submitTeam('meca', quiet);
    expect(M.locked('meca')).toBe(false);
    M.submitTeam('meca', quiet, true);
    expect(M.pendingFor('meca')).toBe('hm');
    expect(M.dossier('meca')?.history.at(-1)?.action).toContain('sans modification');
  });
  it('compare la prime à la valeur renvoyée et reconnaît une annulation', () => {
    const m = prime(), val = +m.val;
    M.setVal(m.nni, 'pp', val + 100, quiet);
    const changes = M.bilanRetour('meca')!.changes;
    expect(changes).toHaveLength(1);
    expect(changes[0]).toContain(M.EMP[m.nni].nom);
    expect(changes[0]).toContain(' → ');
    M.setVal(m.nni, 'pp', val, quiet);
    expect(M.bilanRetour('meca')!.changes).toEqual([]);
  });
  it('conserve le nom du salarié après retrait de sa prime', () => {
    const m = prime();
    M.setVal(m.nni, 'pp', 0, quiet);
    expect(M.bilanRetour('meca')!.names).toContain(M.EMP[m.nni].nom);
    expect(M.bilanRetour('meca')!.changes.join()).toContain('mesure retirée');
  });
  it('bloque une priorité manquante même après confirmation', () => {
    const m = Object.values(M.S.m).find(x => M.EMP[x.nni].team === 'meca' && x.t === 'nr' && x.val)!;
    delete m.pri;
    expect(M.blocagesTransmission('meca').join()).toContain('Priorité');
    M.submitTeam('meca', quiet, true);
    expect(M.locked('meca')).toBe(false);
  });
});
