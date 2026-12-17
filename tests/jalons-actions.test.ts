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
const PASSE = '2000-01-01',
  FUTUR = '2999-01-01';

/** Un salarié statutaire de l'équipe du manager kb, sans mesure. */
const salarie = () => M.E.find((e) => e.team === 'meca' && !e.ns && !M.gm(e.nni, 'nr'))!;

describe('jalons avec action (saisie ouverte ou fermée)', () => {
  it('un jalon « Fermer la saisie » passé ferme la saisie de toutes les directions ; un futur ne change rien', () => {
    M.setUser('ig');
    const c = { ...M.camp(), statut: 'ouverte' as const, saisieDir: undefined };
    expect(M.saisieFermee('meca', { ...c, jalons: [{ id: 'a', lib: 'Fin de saisie', date: FUTUR, action: 'fermer' }] })).toBe(false);
    const ferme = { ...c, jalons: [{ id: 'a', lib: 'Fin de saisie', date: PASSE, action: 'fermer' as const }] };
    expect(M.saisieFermee('meca', ferme)).toBe(true);
    expect(M.nbDirFermees(ferme)).toBe(M.grps().length);
    expect(M.saisieDir(M.gOf('meca'), ferme).jalon?.lib).toBe('Fin de saisie');
  });
  it('le dernier jalon atteint l’emporte : « Rouvrir » après « Fermer » rouvre', () => {
    const c = {
      ...M.camp(),
      statut: 'ouverte' as const,
      saisieDir: undefined,
      jalons: [
        { id: 'a', lib: 'Fin de saisie', date: '2000-01-01', action: 'fermer' as const },
        { id: 'b', lib: 'Réouverture', date: '2000-02-01', action: 'ouvrir' as const },
        { id: 'c', lib: 'CODIR', date: '2000-03-01' },
      ],
    };
    expect(M.saisieFermee('meca', c)).toBe(false);
    expect(M.jalonActif(c)?.id).toBe('b');
  });
  it('rien n’est fermé hors campagne ouverte', () => {
    const c = { ...M.camp(), statut: 'preparation' as const, jalons: [{ id: 'a', lib: 'x', date: PASSE, action: 'fermer' as const }] };
    expect(M.saisieFermee('meca', c)).toBe(false);
  });
  it('le réglage des RH pour une direction prime sur les jalons, et « selon le calendrier » le retire', () => {
    M.setUser('ig');
    const c = M.camp();
    c.statut = 'ouverte';
    c.jalons = [{ id: 'f', lib: 'Fin de saisie', date: PASSE, action: 'fermer' }];
    const g = M.gOf('meca');
    expect(M.saisieFermee('meca')).toBe(true);
    expect(M.setSaisieDir(g, 'ouverte')).toBe(true);
    expect(M.saisieFermee('meca')).toBe(false);
    expect(M.saisieDir(g).force).toBe('ouverte');
    M.setSaisieDir(g, '');
    expect(M.saisieFermee('meca')).toBe(true);
    expect(c.saisieDir).toBeUndefined();
    c.jalons = [];
    M.setSaisieDir(g, 'fermee');
    expect(M.saisieFermee('meca')).toBe(true);
    M.setSaisieDir(g, '');
  });
  it('seuls les RH règlent la saisie d’une direction', () => {
    M.setUser('kb');
    expect(M.setSaisieDir(M.gOf('meca'), 'fermee')).toBe(false);
  });
  it('saisie fermée : le manager ne peut plus proposer ni examiner, mais peut encore valider sa saisie', () => {
    M.setUser('ig');
    const c = M.camp();
    c.statut = 'ouverte';
    c.jalons = [];
    const e = salarie();
    M.setUser('kb');
    expect(M.canEdit(e.nni, 'nr')).toBe(true);
    M.setUser('ig');
    M.addJalon('Fin de saisie', PASSE, noop, 'fermer');
    expect(c.jalons!.at(-1)!.action).toBe('fermer');
    M.setUser('kb');
    expect(M.canEdit(e.nni, 'nr')).toBe(false);
    expect(M.saisieBloquee('meca')).toBe(true);
    M.setRev(e.nni, 'none', noop);
    expect(M.isRev(e.nni)).toBe(false);
    // le jalon sans action ne ferme rien
    M.setUser('ig');
    M.setJalon(c.jalons!.at(-1)!.id, { action: '' });
    M.setUser('kb');
    expect(M.canEdit(e.nni, 'nr')).toBe(true);
    M.setUser('ig');
    c.jalons = [];
  });
  it('un dossier renvoyé au manager reste corrigeable même saisie fermée', () => {
    M.setUser('ig');
    const c = M.camp();
    c.statut = 'ouverte';
    c.jalons = [{ id: 'f', lib: 'Fin de saisie', date: PASSE, action: 'fermer' }];
    c.reviews = { ...(c.reviews || {}), meca: { route: ['x'], step: 0, reason: 'À revoir', history: [] } };
    M.setUser('kb');
    expect(M.saisieBloquee('meca')).toBe(false);
    expect(M.canEdit(salarie().nni, 'nr')).toBe(true);
    delete c.reviews!.meca;
    c.jalons = [];
    M.setUser('ig');
  });
});

describe('les quatre dates du calendrier, avec un nom et une action', () => {
  it('une date fixe porte une action, et les jalons ajoutés passent après à date égale', () => {
    const c = {
      ...M.camp(),
      statut: 'ouverte' as const,
      saisieDir: undefined,
      ouv: '2000-01-01',
      trans: '2000-02-01',
      jalons: [],
      etapes: { trans: { action: 'fermer' as const } },
    };
    expect(M.saisieFermee('meca', c)).toBe(true);
    expect(M.jalonActif(c)?.id).toBe('trans');
    const r = { ...c, jalons: [{ id: 'r', lib: 'Réouverture', date: '2000-02-01', action: 'ouvrir' as const }] };
    expect(M.saisieFermee('meca', r)).toBe(false);
    expect(M.saisieFermee('meca', { ...c, trans: FUTUR })).toBe(false);
  });
  it('les RH renomment une date et changent son action ; le nom par défaut efface le nom donné', () => {
    M.setUser('ig');
    const c = M.camp();
    expect(M.setEtape('trans', { lib: 'Fin de saisie', action: 'fermer' })).toBe(true);
    expect(M.etapeLib('trans')).toBe('Fin de saisie');
    expect(c.etapes?.trans?.action).toBe('fermer');
    M.setEtape('trans', { lib: 'Limite de transmission', action: '' });
    expect(M.etapeLib('trans')).toBe('Limite de transmission');
    expect(c.etapes).toBeUndefined();
    M.setUser('kb');
    expect(M.setEtape('trans', { action: 'fermer' })).toBe(false);
    M.setUser('ig');
  });
});
