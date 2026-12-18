/* Écran Droits en démonstration : habilitations gardées dans le navigateur, mêmes règles qu'au serveur. */
import { parseSheet } from "../src/domain/importRH";
import { beforeEach, describe, expect, it } from 'vitest';
import { ajouter, charger, habLibelle, modifier, perimetreConnu, perimetres, perimetresGroupes, reinitialiserDemo, retirer } from '../src/state/habilitations';
import { allowedTeams, canAdm, canEdit, commitImport, E, fixedPath, grps, hierarchy, load, orgDiagnostic, resetDemo, restoreUndo, S, selectedPath, setUser, TEAM, TEAMS } from '../src/state/model';
import { perimetreFixe } from '../src/components/ScopePicker';

const memoire = new Map<string, string>();
globalThis.localStorage ??= {
  getItem: (k: string) => memoire.get(k) ?? null,
  setItem: (k: string, v: string) => void memoire.set(k, v),
  removeItem: (k: string) => void memoire.delete(k),
  clear: () => memoire.clear(),
  key: () => null,
  length: 0,
} as Storage;

describe('habilitations (démo)', () => {
  beforeEach(() => {
    load();
    resetDemo();
    reinitialiserDemo();
    setUser('ad');
  });

  it('part des profils de démo, avec la Direction, le CODIR et sans coordination', async () => {
    const e = await charger();
    expect(e.modifiable).toBe(true);
    const libs = new Set(e.habilitations.map(habLibelle));
    expect([...libs].sort()).toEqual(['Administrateur', 'Direction', 'Manager', 'RH', 'Saisie sur un périmètre', 'Vue sur un périmètre']);
    expect(e.habilitations.every(perimetreConnu)).toBe(true);
    expect(e.habilitations.some((h) => (h.role as string) === 'coord')).toBe(false);
  });

  it('ajoute un deuxième rôle à une personne, le modifie puis le retire', async () => {
    let e = await charger();
    const rh = e.habilitations.find((h) => h.role === 'rh')!;
    await ajouter({ nni: rh.nni.toLowerCase(), nom: '', profil: 'manager', equipe: TEAMS[0].nom }, e);
    e = await charger();
    const deux = e.habilitations.filter((h) => h.nni === rh.nni);
    expect(deux.map(habLibelle).sort()).toEqual(['Manager', 'RH']);
    await expect(ajouter({ nni: rh.nni, nom: '', profil: 'manager', equipe: TEAMS[0].nom }, e)).rejects.toThrow(/déjà ce rôle/);
    const m = deux.find((h) => h.role === 'manager')!;
    await modifier(m.id, { nni: rh.nni, nom: 'Inès G.', profil: 'codir', equipe: grps()[0] }, e);
    e = await charger();
    expect(e.habilitations.find((h) => h.id === m.id)).toMatchObject({ role: 'dir', equipe: grps()[0], nom: 'Inès G.' });
    expect(e.historique[0].detail).toMatch(/Manager.*→ Manager/);
    await retirer(m.id, e);
    expect((await charger()).habilitations.filter((h) => h.nni === rh.nni)).toHaveLength(1);
  });

  it('exige un périmètre et garde au moins un administrateur', async () => {
    const e = await charger();
    await expect(ajouter({ nni: 'X1', nom: 'X', profil: 'mdm', equipe: '' }, e)).rejects.toThrow(/périmètre/);
    await expect(ajouter({ nni: 'x y', nom: 'X', profil: 'rh', equipe: '' }, e)).rejects.toThrow(/NNI/);
    await expect(ajouter({ nni: 'X1', nom: 'X', profil: 'lecteur', equipe: '' }, e)).rejects.toThrow(/périmètre/);
    const admins = e.habilitations.filter((h) => h.role === 'admin');
    expect(admins).toHaveLength(1);
    await expect(retirer(admins[0].id, e)).rejects.toThrow(/dernier administrateur/);
  });

  it('dit « NNI obligatoire » et reprend le nom du fichier RH, sinon l’exige (F-18)', async () => {
    let e = await charger();
    await expect(ajouter({ nni: '  ', nom: 'X', profil: 'rh', equipe: '' }, e)).rejects.toThrow(/^NNI obligatoire\.$/);
    await expect(ajouter({ nni: 'X1', nom: '', profil: 'rh', equipe: '' }, e)).rejects.toThrow('Nom obligatoire : ce NNI n’est pas dans le fichier RH.');
    const sal = E[0];
    await ajouter({ nni: sal.nni, nom: '', profil: 'rh', equipe: '' }, e);
    e = await charger();
    expect(e.habilitations.find((h) => h.nni === sal.nni)?.nom).toBe(sal.nom);
  });

  it('réinitialise les habilitations et le journal avec les salariés, sans lire l’ancienne clé', async () => {
    localStorage.setItem('rem-habilitations-demo', JSON.stringify({ habilitations: [{ nni: 'LEGACY', nom: 'Ancien test' }], historique: [] }));
    const e = await charger();
    await ajouter({ nni: E[0].nni, nom: '', profil: 'rh', equipe: '' }, e);
    expect(S.habLocal?.habilitations).toHaveLength(16);
    load();
    expect((await charger()).historique).toHaveLength(1);
    resetDemo();
    setUser('ad');
    const neuf = await charger();
    expect(neuf.habilitations).toHaveLength(15);
    expect(neuf.historique).toEqual([]);
    expect(neuf.habilitations.every(h => h.nni.startsWith('DEMO'))).toBe(true);
    expect(localStorage.getItem('rem-habilitations-demo')).toContain('LEGACY');
  });

  it('reconstruit les droits simulés à chaque import et restaure le précédent avec Annuler', async () => {
    const avant = await charger();
    await ajouter({ nni: E[0].nni, nom: '', profil: 'rh', equipe: '' }, avant);
    const res = parseSheet([['Nom-Prénom - NNI','GF','NR','Manager','DUM','FSDUM (Libellé)'],
      ['Salarié Test - A12345',9,200,'Manager Test','DIRTEST','Équipe Test']], nr => nr >= 60 && nr <= 370)!;
    commitImport('test.xlsx', 'Feuil1', res);
    setUser('ad');
    let e = await charger();
    expect(e.historique).toEqual([]);
    expect(e.habilitations.every(perimetreConnu)).toBe(true);
    expect(e.habilitations.some(h => h.nom === 'Administrateur (simulation)')).toBe(true);
    expect(e.habilitations.some(h => h.nom === 'Nora Robert')).toBe(false);
    await ajouter({ nni: 'A12345', nom: '', profil: 'rh', equipe: '' }, e);
    commitImport('test2.xlsx', 'Feuil1', res);
    e = await charger();
    expect(e.habilitations.some(h => h.nni === 'A12345')).toBe(false);
    expect(e.historique).toEqual([]);
    expect(restoreUndo()).toBe(true);
    expect((await charger()).habilitations.some(h => h.nni === 'A12345')).toBe(true);
  });

  it('range les périmètres par niveau, sans doublon (F-18)', () => {
    const g = perimetresGroupes('lecteur');
    expect(g.map((x) => x.titre)).toEqual(['Directions', 'Sous-directions', 'Services', 'Équipes']);
    const tous = g.flatMap((x) => x.options);
    expect(new Set(tous).size).toBe(tous.length);
    expect(g.find((x) => x.titre === 'Équipes')?.options).toContain('Conduite et exploitation');
    expect(perimetresGroupes('direction')).toEqual([]);
  });

  it('propose les périmètres de l’organisation et lit seulement pour un autre rôle', async () => {
    expect(perimetres('manager')).toContain(TEAMS[0].nom);
    expect(perimetres('codir')).toEqual(expect.arrayContaining(grps()));
    expect(perimetres('direction')).toEqual([]);
    setUser('pa');
    expect((await charger()).modifiable).toBe(false);
    setUser('ig');
    expect((await charger()).modifiable).toBe(false);
  });
});

describe('vue sur un périmètre', () => {
  it('voit les équipes de son périmètre seulement, sans rien pouvoir modifier', () => {
    load();
    resetDemo();
    setUser('vu');
    const ids = allowedTeams();
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every((id) => TEAM[id].sdum === 'CPO')).toBe(true);
    const e = E.find((x) => ids.includes(x.team) && !x.ns)!;
    expect(canEdit(e.nni, 'nr')).toBe(false);
    expect(canAdm()).toBe(false);
  });
});

describe('saisie sur un périmètre', () => {
  it('saisit les propositions de toutes les équipes de son périmètre, comme un manager', () => {
    load();
    resetDemo();
    setUser('sp');
    const ids = allowedTeams();
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.every((id) => TEAM[id].sdum === 'VASCO')).toBe(true);
    const e = E.find((x) => ids.includes(x.team) && !x.ns)!;
    expect(canEdit(e.nni, 'pe')).toBe(true);
    const ailleurs = E.find((x) => !ids.includes(x.team) && !x.ns)!;
    expect(canEdit(ailleurs.nni, 'pe')).toBe(false);
  });
});

describe('périmètre fixe (F-21)', () => {
  beforeEach(() => {
    load();
    resetDemo();
  });
  it('part de CPO pour le chef de service de CPO, et le nomme', () => {
    setUser('hm');
    const ids = allowedTeams();
    expect(ids.length).toBeGreaterThan(1);
    expect(fixedPath().map((k) => JSON.parse(k)[1])).toEqual(['COPM', 'CPO']);
    expect(selectedPath()).toEqual(fixedPath());
    expect(perimetreFixe(ids[0], fixedPath().length)).toBe('CPO, sous-direction de COPM');
  });
  it('ne fige rien pour la Direction, qui voit plusieurs directions', () => {
    setUser('pa');
    expect(fixedPath()).toEqual([]);
    expect(new Set(allowedTeams().map((id) => hierarchy(id)[0].name)).size).toBeGreaterThan(1);
  });
});

describe('diagnostic organigramme', () => {
  beforeEach(() => {
    load();
    resetDemo();
  });
  it('ne signale rien quand l’organigramme est complet', () => {
    expect(orgDiagnostic()).toEqual([]);
  });
});
