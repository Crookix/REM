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

describe('actions en lot', () => {
  it('valide d’un coup les mesures transmises sans alerte, jamais celles qui en ont une', () => {
    M.setUser('kb');
    M.submitTeam('meca', quiet);
    for (const u of ['hm', 'cl', 'pa']) {
      M.setUser(u);
      M.reviewTeam('meca', null, quiet);
    }
    const all = Object.values(M.S.m).filter((m) => M.EMP[m.nni] && m.st === 'transmise');
    const ok = all.filter(M.batchable),
      ko = all.filter((m) => !M.batchable(m));
    expect(ok.length).toBeGreaterThan(0);
    expect(ko.length).toBeGreaterThan(0);
    const keys = all.map((m) => m.nni + ':' + m.t);
    expect(M.validateMany(keys, quiet)).toBe(ok.length);
    ok.forEach((m) => expect(M.S.m[m.nni + ':' + m.t].st).toBe('validee'));
    ko.forEach((m) => expect(M.S.m[m.nni + ':' + m.t].st).toBe('transmise'));
  });
  it('marque conformes les mesures contrôlables par les RH', () => {
    const ok = Object.values(M.S.m).filter((m) => M.EMP[m.nni] && M.rhBatchable(m));
    expect(ok.length).toBeGreaterThan(0);
    M.rhOkMany(
      ok.map((m) => m.nni + ':' + m.t),
      quiet,
    );
    ok.forEach((m) => expect(M.S.m[m.nni + ':' + m.t].rhOk).toBeTruthy());
    expect(Object.values(M.S.m).filter((m) => M.EMP[m.nni] && M.rhBatchable(m))).toHaveLength(0);
  });
});

describe('circuit de validation', () => {
  it('ne renvoie au manager que la mesure refusée, puis la retransmet directement à la Directrice', () => {
    M.setUser('kb');
    M.submitTeam('meca', quiet);
    expect(M.locked('meca')).toBe(true);
    for (const u of ['hm', 'cl', 'pa']) {
      M.setUser(u);
      M.reviewTeam('meca', null, quiet);
    }
    const ms = Object.values(M.S.m).filter((m) => M.EMP[m.nni].team === 'meca' && m.st === 'transmise' && m.t !== 'rs');
    const [refusee, ...autres] = ms;
    const k = refusee.nni + ':' + refusee.t;
    M.sendBack(k, 'À revoir', quiet);
    expect(M.S.m[k].st).toBe('renvoyee');
    autres.forEach((m) => expect(m.st).toBe('transmise'));
    expect(M.locked('meca')).toBe(true);

    M.setUser('kb');
    expect(M.canEdit(refusee.nni, refusee.t)).toBe(true);
    expect(M.canEdit(autres[0].nni, autres[0].t)).toBe(false);
    expect(M.returnedAfterReview('meca')).toHaveLength(1);
    M.resendReturned('meca', quiet);
    expect(M.S.m[k].st).toBe('transmise');

    M.setUser('pa');
    expect(M.canDecide(M.S.m[k])).toBe(true);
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
    expect(M.phase()).toBe('arbitrage');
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
