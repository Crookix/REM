/* Écran Droits en démonstration : habilitations gardées dans le navigateur, mêmes règles qu'au serveur. */
import { beforeEach, describe, expect, it } from 'vitest';
import { ajouter, charger, habLibelle, modifier, perimetreConnu, perimetres, reinitialiserDemo, retirer } from '../src/state/habilitations';
import { grps, load, resetDemo, setUser, TEAMS } from '../src/state/model';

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
    setUser('ig');
  });

  it('part des profils de démo, avec la Direction, le CODIR et sans coordination', async () => {
    const e = await charger();
    expect(e.modifiable).toBe(true);
    const libs = new Set(e.habilitations.map(habLibelle));
    expect([...libs].sort()).toEqual(['CODIR', 'Chef de service', 'Direction', 'Manager', 'RH']);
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
    expect(e.historique[0].detail).toMatch(/Manager.*→ CODIR/);
    await retirer(m.id, e);
    expect((await charger()).habilitations.filter((h) => h.nni === rh.nni)).toHaveLength(1);
  });

  it('exige un périmètre et garde au moins une RH', async () => {
    const e = await charger();
    await expect(ajouter({ nni: 'X1', nom: 'X', profil: 'mdm', equipe: '' }, e)).rejects.toThrow(/périmètre/);
    await expect(ajouter({ nni: 'x y', nom: 'X', profil: 'rh', equipe: '' }, e)).rejects.toThrow(/NNI/);
    const rhs = e.habilitations.filter((h) => h.role === 'rh');
    for (const h of rhs.slice(1)) await retirer(h.id, await charger());
    await expect(retirer(rhs[0].id, await charger())).rejects.toThrow(/dernière habilitation RH/);
  });

  it('propose les périmètres de l’organisation et lit seulement pour un autre rôle', async () => {
    expect(perimetres('manager')).toContain(TEAMS[0].nom);
    expect(perimetres('codir')).toEqual(grps());
    expect(perimetres('direction')).toEqual([]);
    setUser('pa');
    expect((await charger()).modifiable).toBe(false);
  });
});
