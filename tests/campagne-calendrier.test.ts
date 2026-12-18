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
const base = { ouv: '2026-12-02', trans: '2027-01-21', arb: '2027-02-11', clo: '2027-03-31' };

describe('dates du calendrier (F-03)', () => {
  it('refuse une date qui casse l’ordre, avec un message qui nomme les bornes', () => {
    const c = { ...M.camp(), ...base };
    expect(M.checkCampDate('trans', '2026-11-01', c)).toBe(
      'Date non enregistrée : la limite de transmission doit tomber après l’ouverture de la saisie (2 déc. 2026) et avant la validation finale (11 févr. 2027).',
    );
    expect(M.checkCampDate('ouv', '2027-02-01', c)).toContain('l’ouverture de la saisie doit tomber avant la limite de transmission');
    expect(M.checkCampDate('arb', '2027-04-01', c)).toContain('au plus tard le jour de la clôture (31 mars 2027)');
    expect(M.checkCampDate('clo', '2027-02-10', c)).toContain('le jour de la validation finale (11 févr. 2027) ou après');
  });
  it('accepte une date dans l’ordre, et la clôture le jour de la validation finale', () => {
    const c = { ...M.camp(), ...base };
    expect(M.checkCampDate('trans', '2027-01-25', c)).toBeNull();
    expect(M.checkCampDate('clo', '2027-02-11', c)).toBeNull();
    expect(M.checkCampDate('trans', '2027-1', c)).toContain('date complète');
  });
  it('signale le changement d’étape d’une campagne ouverte, pas d’une campagne en préparation', () => {
    const c = { ...M.camp(), ...base, trans: '2999-01-01', arb: '2999-02-01', clo: '2999-03-01', statut: 'ouverte' as const };
    expect(M.phase(c)).toBe('saisie');
    expect(M.campDatePhase('trans', '2000-01-01', c)).toBe('validation');
    expect(M.campDatePhase('trans', '2998-06-01', c)).toBeNull();
    expect(M.campDatePhase('trans', '2000-01-01', { ...c, statut: 'preparation' })).toBeNull();
  });
});

describe('création et suppression de campagne (F-11)', () => {
  it('crée la campagne en préparation sans changer la campagne affichée', () => {
    const cur = M.S.cur;
    const an = Math.max(...M.S.camps.map((c) => c.annee)) + 1;
    const x = { nom: '', an, ouv: `${an - 1}-12-01`, trans: `${an}-01-21`, arb: `${an}-02-11`, clo: `${an}-03-31`, copy: true };
    expect(M.checkNewCamp(x)).toBeNull();
    let msg = '';
    expect(M.createCamp(x, (m) => (msg = m))).toBeNull();
    expect(M.S.cur).toBe(cur);
    expect(msg).toBe(`Campagne ${an} créée, en préparation. Cliquez sur « Afficher » dans la liste pour la paramétrer.`);
    const c = M.S.camps.find((y) => y.annee === an)!;
    expect(c.statut).toBe('preparation');
    expect(M.checkNewCamp(x)).toContain('existe déjà');
  });
  it('supprime une campagne en préparation, annulable, et revient à la plus récente si elle était affichée', () => {
    const an = Math.max(...M.S.camps.map((c) => c.annee));
    const c = M.S.camps.find((y) => y.annee === an)!;
    const cur = M.S.cur;
    M.switchCamp(c.id);
    expect(M.deleteCamp(c.id, noop)).toBe(true);
    expect(M.S.camps.some((y) => y.id === c.id)).toBe(false);
    expect(M.S.cur).toBe(cur);
    expect(M.canUndo()).toBe(true);
    M.restoreUndo();
    expect(M.S.camps.some((y) => y.id === c.id)).toBe(true);
    M.switchCamp(cur);
  });
  it('refuse de supprimer une campagne ouverte', () => {
    const c = M.S.camps.find((y) => y.statut === 'ouverte')!;
    expect(M.deleteCamp(c.id, noop)).toBe(false);
  });
});

describe('journal de la campagne créée', () => {
  it('trace la création dans l’historique de la nouvelle campagne, pas de celle affichée', () => {
    const an = Math.max(...M.S.camps.map((c) => c.annee)) + 1;
    const n = M.journal().length;
    M.createCamp({ nom: '', an, ouv: `${an - 1}-12-01`, trans: `${an}-01-21`, arb: `${an}-02-11`, clo: `${an}-03-31`, copy: false }, noop);
    expect(M.journal().length).toBe(n);
    const c = M.S.camps.find((y) => y.annee === an)!;
    expect((M.S.jp || []).some((x) => x.c === c.id && x.txt.startsWith('Campagne créée'))).toBe(true);
    M.deleteCamp(c.id, noop);
    expect((M.S.jp || []).some((x) => x.c === c.id)).toBe(false);
  });
});

describe('clôture manuelle réservée aux RH (PV-31)', () => {
  it('accepte une date indicative vide et ignore toute ancienne action de clôture', () => {
    M.setUser('ig');
    const an = Math.max(...M.S.camps.map(c => c.annee)) + 1;
    const x = { nom: '', an, ouv: `${an - 1}-12-01`, trans: `${an}-01-21`, arb: `${an}-02-11`, clo: '', copy: false };
    expect(M.checkNewCamp(x)).toBeNull();
    const cur = M.S.cur;
    M.createCamp(x, noop);
    const created = M.S.camps.find(c => c.annee === an)!;
    expect(created.clo).toBe('');
    M.switchCamp(cur);
    M.deleteCamp(created.id, noop);
    expect(M.checkCampDate('clo', '')).toBeNull();
    const c = { ...M.camp(), ...base, statut: 'ouverte' as const, clo: '2000-01-01',
      jalons: [], saisieDir: undefined, etapes: { clo: { action: 'fermer' as const } } };
    expect(M.campDatePhase('clo', '', c)).toBeNull();
    expect(M.phase(c)).not.toBe('cloturee');
    expect(M.jalonActif(c, '2999-01-01')).toBeNull();
    expect(M.setEtape('clo', { action: 'fermer' })).toBe(false);
  });
  it('la Direction, le manager et l’administrateur ne peuvent pas clôturer', () => {
    const c = M.camp();
    c.statut = 'ouverte';
    for (const role of ['pa', 'kb', 'ad']) {
      M.setUser(role);
      expect(M.canCloseCamp()).toBe(false);
      expect(M.setCampStatus(c.id, 'cloturee')).toBe(false);
      expect(c.statut).toBe('ouverte');
    }
    M.setUser('ig');
  });
  it('les RH clôturent avant la date indicative, sans valider les dossiers en cours', () => {
    M.setUser('ig');
    const c = M.camp();
    c.statut = 'ouverte';
    c.clo = '2099-12-31';
    const reviews = JSON.stringify(c.reviews);
    expect(M.clotureRestante(c).dossiers.length).toBeGreaterThan(0);
    expect(M.setCampStatus(c.id, 'cloturee')).toBe(true);
    expect(M.phase(c)).toBe('cloturee');
    expect(JSON.stringify(c.reviews)).toBe(reviews);
    expect(M.journal()[0].txt).toContain('clôturée');
    expect(M.setCampStatus(c.id, 'ouverte')).toBe(true);
    c.clo = base.clo;
  });
});
