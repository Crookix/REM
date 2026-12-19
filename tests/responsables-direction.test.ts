import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { analyseFile, parseOrgSheet, parseSheet } from '../src/domain/importRH';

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
let H: typeof import('../src/state/habilitations');
beforeAll(async () => {
  M = await import('../src/state/model');
  H = await import('../src/state/habilitations');
  M.load();
});
const noop = () => {};
const inGrid = (nr: number) => nr >= 60 && nr <= 370;

/** Fichier RH fictif : deux directions, deux sous-directions, trois équipes, et des cadres sans équipe à manager. */
const SALARIES = [
  ['Nom-Prénom - NNI', 'GF', 'NR', 'Unité (Libellé)', 'DUM (Code)', 'DUM (Libellé)', 'SDUM (Code)', 'SDUM (Libellé)', 'FSDUM (Libellé)', 'Manager-NNI'],
  ['TEST Alice - T00001', 12, 250, 'UNITE TEST', 'D1', 'DIR NORD', 'S1', 'SDUM NORD', 'Équipe A', 'TEST Bruno - T00002'],
  ['TEST Bruno - T00002', 10, 220, 'UNITE TEST', 'D1', 'DIR NORD', 'S1', 'SDUM NORD', 'Équipe A', 'TEST Bruno - T00002'],
  ['TEST Chloé - T00003', 9, 200, 'UNITE TEST', 'D1', 'DIR NORD', 'S1', 'SDUM NORD', 'Équipe B', 'TEST Denis - T00004'],
  ['TEST Denis - T00004', 9, 200, 'UNITE TEST', 'D1', 'DIR NORD', 'S1', 'SDUM NORD', 'Équipe B', 'TEST Denis - T00004'],
  ['TEST Émile - T00005', 9, 200, 'UNITE TEST', 'D2', 'DIR SUD', 'S2', 'SDUM SUD', 'Équipe C', 'TEST Fanny - T00006'],
  ['TEST Fanny - T00006', 11, 240, 'UNITE TEST', 'D2', 'DIR SUD', 'S2', 'SDUM SUD', 'Équipe C', 'TEST Fanny - T00006'],
  ['TEST Gaël - T00007', 13, 260, 'UNITE TEST', 'D2', 'DIR SUD', 'S2', 'SDUM SUD', 'Équipe C', 'TEST Fanny - T00006'],
];
const importer = (org?: (string | null)[][]) => {
  const r = parseSheet(SALARIES, inGrid)!;
  const pb = M.commitImport('rh.xlsx', 'Feuil1', { emps: r.emps, pb: r.pb, found: r.found, resp: org ? parseOrgSheet(org)! : undefined });
  M.setUser('ad');
  return pb;
};
const team = (nom: string) => M.TEAMS.find((t) => t.nom === nom)!.id;
const nomDe = (id?: string) => M.USERS.find((u) => u.id === id)?.nom;

describe('responsables choisis parmi tous les salariés', () => {
  beforeEach(() => importer());

  it('à l’import, les postes sans titulaire sont « à affecter »', () => {
    const pa = M.USERS.find((u) => u.id === 'pa')!;
    expect(M.aAffecter(pa)).toBe(true);
    expect(M.profilLibelle(pa)).toBe('Direction à affecter');
    const chef = M.USERS.find((u) => u.id === M.supervisorId(team('Équipe A')))!;
    expect(chef.nom).toBe('SDUM NORD');
    expect(M.profilLibelle(chef)).toBe('chef de service à affecter');
  });

  it('nomme Direction un salarié qui ne manage aucune équipe', () => {
    expect(M.setDirector(M.NNI + 'T00001', noop)).toBe(true);
    expect(M.directorId()).toBe('dir:T00001');
    expect(nomDe(M.directorId())).toBe('Test Alice');
    expect(M.reviewRoute(team('Équipe C')).at(-1)).toBe('dir:T00001');
    expect(M.profilLibelle(M.USERS.find((u) => u.id === 'dir:T00001')!)).toBe('Direction');
    // un autre directeur : l'ancien profil disparaît
    expect(M.setDirector(M.NNI + 'T00007', noop)).toBe(true);
    expect(M.USERS.some((u) => u.id === 'dir:T00001')).toBe(false);
  });

  it('nomme responsable d’une direction un salarié d’une autre direction', () => {
    expect(M.setDumOwner('DIR NORD', M.NNI + 'T00007', noop)).toBe(true);
    expect(M.dumOwnerName('DIR NORD')).toBe('Test Gaël');
    expect(M.dumOwner('DIR NORD')).toBe('dir:T00007');
    expect(M.profilLibelle(M.USERS.find((u) => u.id === 'dir:T00007')!)).toBe('Manager · DIR NORD');
    expect(M.orgDiagnostic().some((i) => i.label.startsWith('DIR NORD'))).toBe(false);
    // il ne peut pas être aussi à la Direction
    expect(M.setDirector(M.NNI + 'T00007', noop)).toBe(false);
  });

  it('nomme chef de service un salarié non manager, et le garde après actualisation', () => {
    const ids = [team('Équipe A'), team('Équipe B')];
    expect(M.setSupervisor(ids, M.NNI + 'T00001', noop)).toBe(true);
    ids.forEach((t) => expect(M.supervisorId(t)).toBe('mdm:T00001'));
    expect(M.reviewRoute(ids[0])[0]).toBe('mdm:T00001');
    expect(M.profilLibelle(M.USERS.find((u) => u.id === 'mdm:T00001')!)).toBe('Manager · SDUM NORD');
    M.hydrate();
    expect(nomDe(M.supervisorId(ids[0]))).toBe('Test Alice');
    // un NNI absent du fichier est refusé
    expect(M.setSupervisor(ids, M.NNI + 'Z99999', noop)).toBe(false);
  });

  it('refusé hors administration', () => {
    M.setUser('pa');
    expect(M.setDirector(M.NNI + 'T00001', noop)).toBe(false);
    expect(M.setDumOwner('DIR SUD', M.NNI + 'T00001', noop)).toBe(false);
  });

  it('Droits : le rôle Direction ou chef de service met l’organigramme à jour, et son retrait aussi', async () => {
    let e = await H.charger();
    await H.ajouter({ nni: 'T00007', nom: '', profil: 'direction', equipe: '' }, e);
    expect(M.directorId()).toBe('dir:T00007');
    e = await H.charger();
    await H.ajouter({ nni: 'T00005', nom: '', profil: 'manager', equipe: 'SDUM SUD' }, e);
    expect(M.supervisorId(team('Équipe C'))).toBe('mdm:T00005');
    e = await H.charger();
    await H.retirer(e.habilitations.find((h) => h.nni === 'T00007')!.id, e);
    expect(M.directorId()).not.toBe('dir:T00007');
    expect(M.USERS.some((u) => u.id === 'dir:T00007')).toBe(false);
  });
});

describe('une personne (un NNI), plusieurs périmètres', () => {
  beforeEach(() => importer());
  const codir = () => M.USERS.filter((u) => u.role === 'dir' && M.isDum(u) && !M.aAffecter(u));

  it('responsable de deux directions et manager d’une équipe : un seul profil, qui saisit pour son équipe', () => {
    expect(M.setDumOwner('DIR NORD', M.NNI + 'T00006', noop)).toBe(true);
    expect(M.setDumOwner('DIR SUD', M.NNI + 'T00006', noop)).toBe(true);
    expect(codir().map((u) => u.id)).toEqual(['dir:T00006']);
    expect(M.dumOwner('DIR NORD')).toBe('dir:T00006');
    expect(M.dumOwner('DIR SUD')).toBe('dir:T00006');
    expect(M.profilLibelle(codir()[0])).toBe('Manager · DIR NORD, DIR SUD');
    // son profil de manager de l'équipe C (même NNI) se range sous le même profil
    const mgr = M.USERS.find((u) => u.role === 'manager' && u.team === team('Équipe C'))!;
    expect(M.nniProfil(mgr)).toBe('T00006');
    expect(M.profilPrincipal(mgr).id).toBe('dir:T00006');
    // la choisir, c'est toujours son profil unique ; pas de rôle à choisir
    M.setUser(mgr.id);
    expect(M.user().id).toBe('dir:T00006');
    const k = M.user();
    expect(M.myTeams(k)).toEqual([team('Équipe C')]);
    expect(M.allowedTeams().sort()).toEqual([team('Équipe A'), team('Équipe B'), team('Équipe C')].sort());
    // sur son équipe, elle saisit comme un manager ; sur ses directions, elle valide
    expect(M.enSaisie(k, [team('Équipe C')])).toBe(true);
    expect(M.enSaisie(k, M.allowedTeams())).toBe(false);
    expect(M.canEdit('T00005', 'nr')).toBe(true);
    expect(M.canEdit('T00001', 'nr')).toBe(false);
    M.hydrate();
    expect(M.user().id).toBe('dir:T00006');
    expect(codir()).toHaveLength(1);
  });

  it('retirée d’une direction, elle garde l’autre', () => {
    M.setDumOwner('DIR NORD', M.NNI + 'T00006', noop);
    M.setDumOwner('DIR SUD', M.NNI + 'T00006', noop);
    expect(M.setDumOwner('DIR NORD', M.NNI + 'T00002', noop)).toBe(true);
    expect(M.dumOwnerName('DIR NORD')).toBe('Test Bruno');
    expect(M.dumOwnerName('DIR SUD')).toBe('Test Fanny');
    expect(M.profilLibelle(M.USERS.find((u) => u.id === 'dir:T00006')!)).toBe('Manager · DIR SUD');
  });

  it('l’onglet Organisation qui la nomme sur deux directions ne crée qu’un profil', () => {
    importer([
      ['Périmètre', 'NNI', 'Nom'],
      ['DIR NORD', 'T00006', null],
      ['D2', 'T00006', null],
    ]);
    expect(codir().map((u) => u.id)).toEqual(['dir:T00006']);
    expect(M.dumOwner('DIR NORD')).toBe(M.dumOwner('DIR SUD'));
  });

  it('anciennes données : un responsable nommé seulement par son nom rejoint son NNI', () => {
    const o = (M.S.org ??= {});
    o.dum = { 'DIR NORD': 'dum:DIR NORD', 'DIR SUD': 'dum:DIR SUD' };
    o.dumNom = { 'DIR NORD': 'Test Fanny', 'DIR SUD': 'Test Fanny' };
    M.save();
    M.hydrate();
    expect(M.dumOwner('DIR NORD')).toBe('dir:T00006');
    expect(M.dumOwner('DIR SUD')).toBe('dir:T00006');
  });

  it('manager lu sans NNI et manager de deux équipes : retrouvée par le seul salarié qui porte son nom', () => {
    const rows = SALARIES.map((r, i) => (i === 0 ? r : [...r.slice(0, 9), String(r[9]).replace(/ - T\d+$/, '')]));
    // Fanny manage aussi l'équipe A
    rows[1] = [...rows[1].slice(0, 9), 'TEST Fanny'];
    rows[2] = [...rows[2].slice(0, 9), 'TEST Fanny'];
    const r = parseSheet(rows, inGrid)!;
    M.commitImport('rh.xlsx', 'Feuil1', { emps: r.emps, pb: r.pb, found: r.found });
    M.setUser('ad');
    const mgrs = M.USERS.filter((u) => u.role === 'manager' && u.nom === 'Test Fanny');
    expect(mgrs).toHaveLength(2);
    expect(new Set(mgrs.map((u) => M.profilPrincipal(u).id)).size).toBe(1);
    M.setUser(mgrs[1].id);
    expect(M.myTeams(M.user()).sort()).toEqual([team('Équipe A'), team('Équipe C')].sort());
    // devenue CODIR de deux directions : toujours un seul profil
    M.setUser('ad');
    expect(M.setDumOwner('DIR NORD', M.NNI + 'T00006', noop)).toBe(true);
    expect(M.setDumOwner('DIR SUD', M.NNI + 'T00006', noop)).toBe(true);
    expect(new Set(mgrs.map((u) => M.profilPrincipal(u).id))).toEqual(new Set(['dir:T00006']));
  });

  it('NNI du manager collé au nom (« NOM Prénom T00006AB ») : la Direction qui manage deux équipes n’a qu’un profil', () => {
    const rows = SALARIES.map((r, i) => (i === 0 ? r : [...r.slice(0, 9), 'TEST Fanny T00006AB']));
    rows[1] = [...rows[1].slice(0, 9), 'TEST Bruno T00002AC'];
    rows[2] = [...rows[2].slice(0, 9), 'TEST Bruno T00002AC'];
    const r = parseSheet(rows, inGrid)!;
    M.commitImport('rh.xlsx', 'Feuil1', { emps: r.emps, pb: r.pb, found: r.found });
    M.setUser('ad');
    expect(M.TEAM[team('Équipe B')].mgrNni).toBe('T00006');
    expect(M.setDirector(M.NNI + 'T00006', noop)).toBe(true);
    const fanny = M.USERS.filter((u) => M.nniProfil(u) === 'T00006');
    expect(fanny.map((u) => u.role).sort()).toEqual(['dir', 'manager', 'manager']);
    fanny.forEach((u) => expect(M.profilPrincipal(u).id).toBe('dir:T00006'));
    M.setUser(fanny.find((u) => u.role === 'manager')!.id);
    expect(M.user().id).toBe('dir:T00006');
    expect(M.myTeams(M.user()).sort()).toEqual([team('Équipe B'), team('Équipe C')].sort());
    expect(M.enSaisie(M.user(), [team('Équipe B'), team('Équipe C')])).toBe(true);
  });

  it('Droits (démo) : son NNI pour tous ses périmètres, une habilitation par direction', async () => {
    M.setDumOwner('DIR NORD', M.NNI + 'T00006', noop);
    M.setDumOwner('DIR SUD', M.NNI + 'T00006', noop);
    H.reinitialiserDemo();
    const e = await H.charger();
    const siennes = e.habilitations.filter((h) => h.nni === 'T00006');
    expect(siennes.filter((h) => h.role === 'dir').map((h) => h.equipe).sort()).toEqual(['DIR NORD', 'DIR SUD']);
    expect(siennes.some((h) => h.role === 'manager')).toBe(true);
  });
});

describe('onglet « Organisation » du fichier RH', () => {
  const ORG = [
    ['Responsables de l’unité'],
    ['Périmètre', 'NNI', 'Nom'],
    ['Unité', 'T00001', null],
    ['D2', 'T00007', null],
    ['DIR NORD', 'T00002', null],
    ['SDUM SUD', 'X00042', 'FICTIF Hélène'],
    ['Inconnu', 'T00003', null],
    ['SDUM NORD', 'Z99999', null],
  ];

  it('lit les lignes après l’en-tête et ignore un onglet sans ces colonnes', () => {
    const r = parseOrgSheet(ORG)!;
    expect(r).toHaveLength(6);
    expect(r[0]).toEqual({ ligne: 3, perim: 'Unité', nni: 'T00001', nom: '' });
    expect(parseOrgSheet([['NNI', 'GF']])).toBeNull();
  });

  it('nomme la Direction, les responsables de direction et les chefs de service dès l’import', () => {
    const pb = importer(ORG);
    expect(M.directorId()).toBe('dir:T00001');
    expect(M.dumOwnerName('DIR SUD')).toBe('Test Gaël');
    expect(M.dumOwnerName('DIR NORD')).toBe('Test Bruno');
    expect(nomDe(M.supervisorId(team('Équipe C')))).toBe('Fictif Hélène');
    expect(M.orgDiagnostic().filter((i) => i.kind !== 'sup')).toEqual([]);
    expect(pb).toHaveLength(2);
    expect(pb[0]).toContain('ligne 7');
    expect(pb[1]).toContain('Z99999');
    // toutes les campagnes ont la même Direction
    M.S.camps.forEach((c) => expect(c.director).toBe('dir:T00001'));
  });

  it('analyseFile joint l’onglet Organisation à l’onglet des salariés', async () => {
    const out = await analyseFile(new ArrayBuffer(1), inGrid, async () => [
      { name: 'Feuil1', rows: SALARIES },
      { name: 'Organisation', rows: ORG },
    ]);
    expect(out.ok && out.result.resp?.length).toBe(6);
  });
});

describe('onglet des managers du fichier RH (rôle déduit de l’emploi)', () => {
  const EXTRACTION = [
    ['Nom-Prénom - NNI', 'GF', 'NR', 'Unité (Libellé)', 'DUM (Libellé)', 'SDUM (Libellé)', 'FSDUM (Libellé)', 'Manager-NNI'],
    ['FICTIF Jean-Baptiste - F00001', 12, 250, 'UNITE TEST', 'CENTRE TEST', 'CTRE PROGRAMMATION OPTIMISAT', 'EQUIPE ALPHA', 'FICTIF Jean-Baptiste - F00001'],
    ['FICTIF Basile - F00002', 9, 200, 'UNITE TEST', 'CENTRE TEST', 'CTRE PROGRAMMATION OPTIMISAT', 'EQUIPE BETA', 'FICTIF Jean-Baptiste - F00001'],
    ['FICTIF Carla - F00003', 9, 200, 'UNITE TEST', 'CENTRE TEST', 'CTRE OPTIMISATION PROGR HYDRAU', 'EQUIPE GAMMA', 'FICTIF Carla - F00003'],
    ['FICTIF Dora - F00004', 13, 260, 'UNITE TEST', 'CENTRE TEST', 'D-ETAT MAJOR-EQPES TRANSVERSES', null, 'FICTIF Dora - F00004'],
  ];
  const MANAGERS = [
    ['NNI', 'Nom', 'Prénom', 'DUM (code)', 'DUM (libellé)', 'SDUM (code)', 'SDUM (libellé)', 'FSDUM (libellé)', 'Emploi (libellé)'],
    ['F00010', 'FICTIF', 'ELSA', '1', 'DIRECTION', '11', 'D-DIR ETAT MAJOR', null, 'DIRECTRICE DE L’UNITE'],
    ['F00004', 'FICTIF', 'DORA', '2', 'CENTRE TEST', '21', 'D-ETAT MAJOR-EQPES TRANSVERSES', null, 'DIRECTEUR DU CENTRE'],
    ['F00011', 'FICTIF', 'FRED', '2', 'CENTRE TEST', '21', 'D-ETAT MAJOR-EQPES TRANSVERSES', null, 'DIRECTEUR ADJOINT DU CENTRE'],
    ['F00012', 'FICTIF', 'GUY', '2', 'CENTRE TEST', '22', 'U-CENTRE PROGRAM OPTIMISATION', null, 'CHEF DE SERVICE'],
    ['F00003', 'FICTIF', 'CARLA', '2', 'CENTRE TEST', '23', 'CTRE OPTIMISATION PROGR HYDRAU', null, 'CHEF DE SERVICE'],
    ['F00002', 'FICTIF', 'BASILE', '2', 'CENTRE TEST', '24', 'CTRE PROGRAMMATION OPTIMISAT', 'EQUIPE BETA', 'RESPONSABLE D’EQUIPE'],
    ['F00013', 'FICTIF', 'HUGO', '2', 'CENTRE TEST', '24', 'CTRE PROGRAMMATION OPTIMISAT', null, 'CHARGE DE MISSION'],
  ];

  it('garde les prénoms composés', async () => {
    const { pretty } = await import('../src/domain/importRH');
    expect(pretty('FICTIF JEAN-BAPTISTE')).toBe('Fictif Jean-Baptiste');
    expect(pretty('FICTIF - Léa')).toBe('Léa Fictif');
  });

  it('rapproche le rattachement « U-… » d’un chef de service de son service', () => {
    const r = parseSheet(EXTRACTION, inGrid)!;
    M.commitImport('rh.xlsx', 'Feuil1', { emps: r.emps, pb: r.pb, found: r.found });
    expect(M.sectionDe('CENTRE TEST', 'U-CENTRE PROGRAM OPTIMISATION')).toBe('CTRE PROGRAMMATION OPTIMISAT');
    expect(M.sectionDe('CENTRE TEST', 'CTRE OPTIMISATION PROGR HYDRAU')).toBe('CTRE OPTIMISATION PROGR HYDRAU');
    expect(M.sectionDe('CENTRE TEST', 'U-SANS RAPPORT')).toBeUndefined();
  });

  it('nomme Direction, responsable de direction, chefs de service et managers d’équipe', async () => {
    const out = await analyseFile(new ArrayBuffer(1), inGrid, async () => [
      { name: 'Feuil1', rows: EXTRACTION },
      { name: 'manager', rows: MANAGERS },
    ]);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.result.mgrs).toHaveLength(7);
    const pb = M.commitImport('rh.xlsx', 'Feuil1', out.result);
    M.setUser('ad');
    expect(nomDe(M.directorId())).toBe('Fictif Elsa');
    expect(M.dumOwnerName('CENTRE TEST')).toBe('Fictif Dora');
    expect(nomDe(M.supervisorId(team('EQUIPE ALPHA')))).toBe('Fictif Guy');
    expect(nomDe(M.supervisorId(team('EQUIPE GAMMA')))).toBe('Fictif Carla');
    expect(M.TEAM[team('EQUIPE BETA')].mgr).toBe('Fictif Basile');
    expect(M.TEAM[team('EQUIPE ALPHA')].mgr).toBe('Fictif Jean-Baptiste');
    // l'adjoint est ignoré sans bruit ; le chargé de mission est signalé
    expect(pb).toHaveLength(1);
    expect(pb[0]).toContain('CHARGE DE MISSION');
    // le manager d'équipe survit à l'actualisation
    M.hydrate();
    expect(M.TEAM[team('EQUIPE BETA')].mgr).toBe('Fictif Basile');
  });
});
