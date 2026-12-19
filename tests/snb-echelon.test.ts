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
let G: typeof import('../src/domain/grille');
beforeAll(async () => {
  M = await import('../src/state/model');
  G = await import('../src/domain/grille');
  M.load();
});
const noop = () => {};

describe('SNB', () => {
  it('revalorise le fixe de fin d’année des statutaires, pas des non statutaires', () => {
    const c = M.camp();
    c.snb = 2;
    c.snbEffet = '2027-01-01';
    const st = M.E.find((e) => !e.ns && !M.liveMeasures(e.nni).length && !M.echPass(e.nni))!;
    const p = M.projection(st.nni);
    expect(p.fin).toBe(Math.round(st.fixe * 1.02));
    expect(p.an).toBe(p.fin);
    const ns = M.E.find((e) => e.ns)!;
    expect(M.projection(ns.nni).snb).toBe(0);
  });
  it('proratise une revalorisation en cours d’année', () => {
    const c = M.camp();
    c.snb = 2;
    c.snbEffet = '2027-07-01';
    const st = M.E.find((e) => !e.ns && !M.liveMeasures(e.nni).length && !M.echPass(e.nni))!;
    const p = M.projection(st.nni);
    expect(p.fin).toBe(Math.round(st.fixe * 1.02));
    expect(p.an).toBeGreaterThan(st.fixe);
    expect(p.an).toBeLessThan(p.fin);
    c.snb = 0;
  });
});

describe('passage d’échelon', () => {
  it('compte un passage prévu dans l’année avec le montant de la grille', () => {
    M.camp().snb = 0;
    const e = M.E.find((x) => !x.ns && x.ech < 12 && !M.liveMeasures(x.nni).length)!;
    e.echNext = '2027-07-01';
    const p = M.projection(e.nni);
    expect(p.pass).toEqual({ de: e.ech, a: e.ech + 1, date: '2027-07-01' });
    expect(p.ech).toBe(Math.round(G.sal(e.nr, e.ech + 1) - G.sal(e.nr, e.ech)));
    expect(p.fin).toBe(e.fixe + p.ech);
    e.echNext = '2028-02-01';
    expect(M.echPass(e.nni)).toBeNull();
  });
});

describe('type et priorité des mesures', () => {
  it('impose le 1er janvier à l’AI reconnaissance, pas à l’AI professionnalisation', () => {
    M.setUser('sf');
    const ns = M.E.find((e) => e.ns && e.team === 'auto')!;
    M.setVal(ns.nni, 'ai', 1000, noop);
    const m = M.gm(ns.nni, 'ai')!;
    expect(M.motOf(m)!.v).toBe('AI Reconnaissance');
    expect(m.date).toBe('2027-01-01');
    M.setDate(ns.nni, ['ai'], '2027-06-01', noop);
    expect(m.date).toBe('2027-01-01');
    M.setMot(ns.nni, 'ai', 'AI Professionnalisation', noop);
    M.setDate(ns.nni, ['ai'], '2027-06-01', noop);
    expect(m.date).toBe('2027-06-01');
  });
  it('bloque la transmission sans priorité, puis sort P2 de l’enveloppe', () => {
    M.setUser('sf');
    const e = M.E.find((x) => !x.ns && x.team === 'auto' && !M.gm(x.nni, 'nr'))!;
    const before = M.env(['auto'], 'nr').prop;
    M.setVal(e.nni, 'nr', 1, noop);
    expect(M.env(['auto'], 'nr').prop).toBe(before + 1);
    expect(M.toSend().some((m) => m.nni === e.nni && m.t === 'nr' && !m.pri)).toBe(true);
    let msg = '';
    M.submitTeam(e.team, (s) => (msg = s));
    expect(msg).toMatch(/Priorité à choisir/);
    expect(M.gm(e.nni, 'nr')!.st).toBe('brouillon');
    M.setPri(e.nni, 'nr', 'P2', noop);
    expect(M.env(['auto'], 'nr').prop).toBe(before);
    expect(M.newSit(e.nni).nr).toBe(e.nr);
    expect(M.mLib(M.gm(e.nni, 'nr')!)).toBe('NR individuel (au choix)');
  });
  it('NR mobilité et changement de GF : pas de date par défaut, saisie obligatoire', () => {
    M.setUser('sf');
    const es = M.E.filter((x) => !x.ns && x.team === 'auto' && !M.gm(x.nni, 'nr') && !M.gm(x.nni, 'gf'));
    const [a, b] = es;
    M.setVal(a.nni, 'nr', 1, noop);
    const nr = M.gm(a.nni, 'nr')!;
    expect(nr.date).toBe(M.camp().effet);
    M.setMot(a.nni, 'nr', 'NR mobilité', noop);
    expect(nr.date).toBe('');
    M.setDate(a.nni, ['nr'], '2027-05-17', noop);
    expect(nr.date).toBe('2027-05-01');
    M.setVal(b.nni, 'gf', true, noop);
    const gf = M.gm(b.nni, 'gf')!;
    expect(gf.date).toBe('');
    expect(M.projection(b.nni).an).toBe(M.projection(b.nni, true).an);
    for (const m of Object.values(M.S.m)) if (M.EMP[m.nni]?.team === 'auto' && M.needsPri(m.t) && m.val && !m.pri) m.pri = 'P1';
    let msg = '';
    M.submitTeam('auto', (s) => (msg = s));
    expect(msg).toMatch(/Date d’effet à saisir pour/);
    expect(msg).toContain(b.nom);
    expect(gf.st).toBe('brouillon');
    M.setDate(b.nni, ['gf'], '2027-04-15', noop);
    expect(gf.date).toBe('2027-04-01');
    M.submitTeam('auto', (s) => (msg = s));
    expect(gf.st).toBe('transmise');
  });
});

describe('réserve CODIR et NR stratégiques', () => {
  it('reste invisible pour les managers', () => {
    M.setUser('sf');
    expect(M.canRes()).toBe(false);
    expect(M.env(['auto'], 'rs')).toEqual({ dot: 0, prop: 0, val: 0 });
    expect(M.scopeMeasures().some((m) => m.t === 'rs')).toBe(false);
    expect(M.measuresOf('H36254').some((m) => m.t === 'rs')).toBe(false);
    expect(M.newSit('H36254').nr).toBe(M.EMP['H36254'].nr);
    expect(M.canEdit('H36254', 'rs')).toBe(false);
  });
  it('se voit et s’attribue par les RH, hors enveloppe NR des équipes', () => {
    M.setUser('ig');
    expect(M.canRes()).toBe(true);
    const ids = M.TEAMS.map((t) => t.id);
    const r0 = M.env(ids, 'rs'),
      nr0 = M.env(ids, 'nr').prop;
    expect(r0.dot).toBe(4);
    expect(r0.prop).toBe(2);
    const e = M.E.find((x) => !x.ns && !M.gm(x.nni, 'rs') && x.team === 'expl')!;
    M.setVal(e.nni, 'rs', 1, noop);
    expect(M.gm(e.nni, 'rs')!.st).toBe('validee');
    expect(M.env(ids, 'rs').prop).toBe(3);
    expect(M.env(ids, 'nr').prop).toBe(nr0);
    expect(M.newSit(e.nni).nr).toBe(G.lvl(e.nr, 1 + (+M.vc(e.nni, 'nr') || 0) + (M.vc(e.nni, 'gf') ? 2 : 0)));
  });
});

describe('tableau de bord de l’accueil', () => {
  it('calcule les indicateurs d’un périmètre', () => {
    M.setUser('pa');
    const d = M.dash(['auto']);
    expect(d.st.dotNR).toBe(M.env(['auto'], 'nr').dot);
    expect(d.st.consNR).toBe(M.env(['auto'], 'nr').prop);
    expect(d.eg.f + d.eg.h).toBe(M.E.filter((e) => e.team === 'auto').length);
    expect(d.rvi.map((r) => r.k)).toEqual([...new Set(M.E.filter((e) => e.team === 'auto').map((e) => M.dispRVI(e.nni)).filter(Boolean))].sort());
    expect(d.masse.hausse).toBe(M.env(['auto'], 'gl').prop);
  });
  it('découpe la RVI par dispositif : celui de l’extraction quand il n’y a pas de profil', () => {
    const pr = M.S.profils;
    M.S.profils = [];
    const es = M.E.filter((e) => e.team === 'meca');
    const codes = es.map((e) => e.code);
    es.forEach((e, i) => {
      e.rvid = i % 2 ? 'RPEM' : 'RPC';
      delete e.code;
    });
    const d = M.dash(['meca']);
    expect(d.rvi.map((r) => r.k)).toEqual(['RPC', 'RPEM']);
    const rpc = d.rvi[0];
    expect(rpc.dot).toBe(Math.round((rpc.masse * 8) / 100));
    es.forEach((e, i) => {
      delete e.rvid;
      e.code = codes[i];
    });
    M.S.profils = pr;
  });
});

describe('changement de plage', () => {
  it('alerte quand le nouveau GF sort de la plage, et laisse choisir entre deux plages', () => {
    M.setUser('kb');
    const e = M.EMP['H40218']; // GF 9 : plage G (7 à 9) dans la démo
    e.m3e = 'G';
    e.nr = 200; // reste sous le NR maxi du GF 10 (240) après le changement de GF
    M.setVal(e.nni, 'gf', true, noop);
    expect(M.plagesCibles(e.nni).map((p) => p.m3e)).toEqual(['F', 'E']);
    expect(M.plageChg(e.nni)).toMatchObject({ de: { m3e: 'G' }, a: { m3e: 'F' } });
    expect(M.alerts(M.gm(e.nni, 'gf')!).some((a) => a.includes('à valider par les RH'))).toBe(true);
    M.setPlageCible(e.nni, 'E', noop);
    expect(M.plageCible(e.nni)!.m3e).toBe('E');
    M.gm(e.nni, 'gf')!.rhOk = true;
    expect(M.alerts(M.gm(e.nni, 'gf')!).some((a) => a.includes('plage'))).toBe(false);
  });
  it('n’alerte pas quand le nouveau GF reste dans la plage', () => {
    const e = M.EMP['H51377']; // GF 7
    e.m3e = 'G';
    M.setUser('kb');
    M.setVal(e.nni, 'gf', true, noop);
    expect(M.plageChg(e.nni)).toBeNull();
  });
});

describe('primes de l’an dernier', () => {
  it('lit la RVI A-1 de l’extraction (taux en fraction) ou l’historique de la démo', () => {
    expect(M.primeA1('H40218', 'pp')!.eur).toBe(1900);
    const e = M.EMP['H51377'];
    e.rvim = 3000;
    e.rvit = 0.06;
    expect(M.primeA1(e.nni, 'pp')).toEqual({ eur: 3000, pct: 6 });
    delete e.rvim;
    delete e.rvit;
    expect(M.primeA1('H39624', 'pe')).toBeNull();
  });
});

describe('assiette des primes', () => {
  it('calcule le taux de RVI sur la masse salariale RVI projetée, celui de PVPA sur la masse PVPA, sinon sur le fixe', () => {
    const e = M.EMP['H51377'];
    expect(M.rate(e.nni, e.fixe / 10, 'pp')).toBeCloseTo(10);
    e.msrvi = 50000;
    e.mspv = 47500;
    // masses de l'extraction sur 10 mois, projetées sur 12
    expect(M.primeBase(e.nni, 'pp')).toBe(60000);
    expect(M.rate(e.nni, 6000, 'pp')).toBeCloseTo(10);
    expect(M.rate(e.nni, 5700, 'pe')).toBeCloseTo(10);
    M.setCampField('moisMasse', '12', Number);
    expect(M.primeBase(e.nni, 'pp')).toBe(50000);
    M.setCampField('moisMasse', '10', Number);
    expect(M.baseLib(e.nni, 'pp')).toBe('de la masse RVI');
    expect(M.rate(e.nni, e.fixe / 20)).toBeCloseTo(5);
    delete e.msrvi;
    delete e.mspv;
  });
});
