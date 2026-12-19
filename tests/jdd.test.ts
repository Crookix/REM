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
let I: typeof import('../src/domain/importRH');
beforeAll(async () => {
  M = await import('../src/state/model');
  I = await import('../src/domain/importRH');
  M.load();
});
const noop = () => {};

describe('JDD des salariés hors forfait jours', () => {
  it('déduit le forfait jours de l’extraction, sinon du collège', () => {
    const e = M.E.find((x) => !x.ns)!;
    const keep = { fj: e.fj, college: e.college, code: e.code };
    e.fj = undefined;
    delete e.code;
    e.college = 'Cadre';
    expect(M.forfait(e.nni)).toBe(true);
    expect(M.jddOk(e.nni)).toBe(false);
    e.college = 'Maîtrise';
    expect(M.forfait(e.nni)).toBe(false);
    e.fj = true;
    expect(M.forfait(e.nni)).toBe(true);
    Object.assign(e, keep);
  });
  it('lit la colonne de forfait jours', () => {
    expect(I.xforfait('Oui')).toBe(true);
    expect(I.xforfait('Forfait jours')).toBe(true);
    expect(I.xforfait('Hors forfait')).toBe(false);
    expect(I.xforfait('Horaire 35 h')).toBe(false);
    expect(I.xforfait('Non')).toBe(false);
    expect(I.xforfait('')).toBe(null);
  });
  it('valorise un JDD au salaire mensuel ÷ 21,67 par défaut', () => {
    const e = M.E.find((x) => !x.ns)!;
    expect(M.jddEur(e.nni, 2)).toBe(Math.round(((e.fixe / 13) * 2) / 21.67));
    M.camp().jddDiv = 30;
    expect(M.jddEur(e.nni, 2)).toBe(Math.round(((e.fixe / 13) * 2) / 30));
    delete M.camp().jddDiv;
  });
  it('compte les JDD dans le tableau de bord et dans les primes du bilan', () => {
    const ids = M.TEAMS.map((t) => t.id);
    const d = M.dash(ids);
    const jd = Object.values(M.S.m).filter((m) => m.t === 'jd' && m.val);
    expect(jd.length).toBeGreaterThan(0);
    expect(d.jdd.jours).toBe(jd.reduce((a, m) => a + +m.val, 0));
    expect(d.jdd.eur).toBe(jd.reduce((a, m) => a + M.jddEur(m.nni, +m.val), 0));
    const pp = M.env(ids, 'pp');
    expect(pp.prop).toBe(
      Object.values(M.S.m)
        .filter((m) => m.t === 'pp' && M.inCamp(m))
        .reduce((a, m) => a + +m.val, 0),
    );
  });
  it('compte les JDD en euros dans l’enveloppe PVPA', () => {
    const ids = M.TEAMS.map((t) => t.id);
    const ms = Object.values(M.S.m).filter((m) => M.inCamp(m) && M.compte(m));
    const pv = ms.filter((m) => m.t === 'pe').reduce((a, m) => a + +m.val, 0);
    const jd = ms.filter((m) => m.t === 'jd' && m.val).reduce((a, m) => a + M.jddEur(m.nni, +m.val), 0);
    expect(jd).toBeGreaterThan(0);
    expect(M.env(ids, 'pe').prop).toBe(pv + jd);
    expect(M.dash(ids).pv.cons).toBe(pv + jd);
    const u = M.S.user;
    M.setUser('ig');
    M.setRegle('jd', { env: false }, noop);
    expect(M.env(ids, 'pe').prop).toBe(pv);
    M.resetRegles(noop);
    M.setUser(u);
  });
  it('refuse une saisie de JDD pour un salarié au forfait jours', () => {
    const e = M.E.find((x) => !x.ns && !M.gm(x.nni, 'jd'))!;
    M.S.fj = { [e.nni]: true };
    expect(M.canEdit(e.nni, 'jd')).toBe(false);
    expect(M.setVal(e.nni, 'jd', 2, noop)).toBe(false);
    delete M.S.fj[e.nni];
  });
  it('exporte les JDD validés dans le fichier EVIC, en euros', () => {
    // un JDD n'est validé qu'au bout du circuit : on fait valider le dossier de son équipe
    const team = M.EMP[Object.values(M.S.m).find((x) => x.t === 'jd' && x.st === 'brouillon')!.nni].team;
    M.setUser('kb');
    M.submitTeam(team, noop);
    for (const u of M.dossier(team)!.route) {
      M.setUser(u);
      M.reviewTeam(team, null, noop);
    }
    const m = Object.values(M.S.m).find((x) => x.t === 'jd' && x.st === 'validee')!;
    const txt = M.exportTxt('si');
    expect(txt).toContain(`${m.nni};`);
    expect(txt).toContain(`;9Z14;${M.jddEur(m.nni, +m.val)}`);
  });
});
