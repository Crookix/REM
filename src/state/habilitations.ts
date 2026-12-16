/*
 * Habilitations : qui a quel rôle, sur quel périmètre. Une personne peut en cumuler plusieurs.
 * Avec le serveur REM, la liste vient de /api/habilitations et seul l'administrateur la modifie.
 * Sans serveur (démo), une copie est gardée dans le navigateur, construite à partir des profils de démo :
 * elle montre l'écran mais ne donne aucun accès.
 */
import type { Role } from '../domain/types';
import { dumOwner, EMP, grps, isDum, supervisorId, TEAM, TEAMS, USERS, user } from './model';
import { connecte, session } from './session';

/** Rôle d'une habilitation : ceux de l'application, plus admin (un profil RH qui gère aussi les droits). */
export type RoleHab = Role | 'admin' | 'saisie';
export interface Habilitation {
  id: number;
  nni: string;
  nom: string | null;
  role: RoleHab;
  equipe: string | null;
  maj_le?: string;
  maj_par?: string | null;
}
export interface LigneJournal {
  quand: string;
  nni: string | null;
  action: string;
  detail: string | null;
}
export interface EtatHabilitations {
  habilitations: Habilitation[];
  historique: LigneJournal[];
  modifiable: boolean;
}
/** Ce que les RH choisissent dans le formulaire : la Direction et le CODIR sont tous deux le rôle dir. */
export type Profil = 'admin' | 'rh' | 'direction' | 'codir' | 'mdm' | 'manager' | 'saisie' | 'lecteur';
export const PROFILS: { v: Profil; l: string; perimetre: string | null }[] = [
  { v: 'admin', l: 'Administrateur', perimetre: null },
  { v: 'rh', l: 'RH', perimetre: null },
  { v: 'direction', l: 'Direction', perimetre: null },
  { v: 'codir', l: 'CODIR', perimetre: 'Direction (DUM)' },
  { v: 'mdm', l: 'Chef de service', perimetre: 'Sous-direction ou service' },
  { v: 'manager', l: 'Manager', perimetre: 'Équipe' },
  { v: 'saisie', l: 'Saisie sur un périmètre', perimetre: 'Périmètre' },
  { v: 'lecteur', l: 'Vue sur un périmètre', perimetre: 'Périmètre' },
];
/** Sans périmètre : toute l'unité. */
export const sansPerimetre = (p: Profil) => p === 'admin' || p === 'rh' || p === 'direction';
export const profilOf = (h: { role: RoleHab; equipe: string | null }): Profil =>
  h.role === 'dir' ? (h.equipe ? 'codir' : 'direction') : h.role;
export const habLibelle = (h: { role: RoleHab; equipe: string | null }) => PROFILS.find((p) => p.v === profilOf(h))!.l;
export const roleDe = (p: Profil): RoleHab => (p === 'direction' || p === 'codir' ? 'dir' : p);

const uniq = (l: (string | undefined)[]) => [...new Set(l.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b));

/** Périmètres possibles pour un profil, pris dans l'organisation (importée ou de démo). */
export function perimetres(p: Profil): string[] {
  if (p === 'manager') return uniq(TEAMS.map((t) => t.nom));
  if (p === 'mdm') return uniq(TEAMS.flatMap((t) => [t.sdum, t.service]));
  if (p === 'codir') return grps();
  if (p === 'lecteur' || p === 'saisie') return uniq([...grps(), ...TEAMS.flatMap((t) => [t.sdum, t.service, t.nom])]);
  return [];
}
/** Périmètres proposés, rangés par niveau (directions, sous-directions, services, équipes), sans doublon. */
export function perimetresGroupes(p: Profil): { titre: string; options: string[] }[] {
  const niveaux: [string, string[]][] =
    p === 'manager'
      ? [['Équipes', uniq(TEAMS.map((t) => t.nom))]]
      : p === 'mdm'
        ? [['Sous-directions', uniq(TEAMS.map((t) => t.sdum))], ['Services', uniq(TEAMS.map((t) => t.service))]]
        : p === 'codir'
          ? [['Directions', grps()]]
          : p === 'lecteur' || p === 'saisie'
            ? [
                ['Directions', uniq(grps())],
                ['Sous-directions', uniq(TEAMS.map((t) => t.sdum))],
                ['Services', uniq(TEAMS.map((t) => t.service))],
                ['Équipes', uniq(TEAMS.map((t) => t.nom))],
              ]
            : [];
  const vus = new Set<string>();
  return niveaux
    .map(([titre, l]) => ({ titre, options: l.filter((o) => !vus.has(o) && !!vus.add(o)) }))
    .filter((g) => g.options.length);
}
/** Le périmètre existe-t-il dans l'organisation ? Sinon la personne se connecterait sans équipe. */
export const perimetreConnu = (h: { role: RoleHab; equipe: string | null }) => {
  const p = profilOf(h);
  if (sansPerimetre(p)) return true;
  const n = (h.equipe || '').trim().toLowerCase();
  return perimetres(p).some((x) => x.toLowerCase() === n) || (p === 'manager' && !!TEAM[h.equipe || '']);
};

/* ---------- démo ---------- */

const CLE_DEMO = 'rem-habilitations-demo';
function demoInitiale(): EtatHabilitations {
  const t = new Date().toISOString();
  const habilitations = USERS.filter((u) => u.id !== 'srv').map((u, i): Habilitation => {
    let equipe: string | null = null;
    if (u.role === 'manager') equipe = (u.team && TEAM[u.team]?.nom) || null;
    if (u.role === 'mdm') {
      const t0 = TEAMS.find((x) => supervisorId(x.id) === u.id);
      equipe = (t0 && (t0.sdum || t0.service)) || u.nom;
    }
    if (u.role === 'dir' && isDum(u)) equipe = grps().find((g) => dumOwner(g) === u.id) || u.nom;
    if (u.perim) equipe = u.perim;
    const role: RoleHab = u.admin ? 'admin' : u.perim && u.role === 'manager' ? 'saisie' : u.role;
    return { id: i + 1, nni: 'DEMO' + String(i + 1).padStart(2, '0'), nom: u.nom, role, equipe, maj_le: t, maj_par: null };
  });
  return { habilitations, historique: [], modifiable: true };
}
function lireDemo(): EtatHabilitations {
  try {
    const s = JSON.parse(localStorage.getItem(CLE_DEMO) || 'null');
    if (s && Array.isArray(s.habilitations)) return { ...s, modifiable: !!user().admin };
  } catch {
    /* copie abîmée : on repart des profils */
  }
  return { ...demoInitiale(), modifiable: !!user().admin };
}
const ecrireDemo = (e: EtatHabilitations) => localStorage.setItem(CLE_DEMO, JSON.stringify(e));
export const reinitialiserDemo = () => localStorage.removeItem(CLE_DEMO);

/* ---------- accès ---------- */

export class ErreurHab extends Error {}

async function api(methode: string, chemin: string, corps?: unknown) {
  const r = await fetch('api/habilitations' + chemin, {
    method: methode,
    credentials: 'same-origin',
    headers: { Accept: 'application/json', 'X-Requested-With': 'fetch', ...(corps ? { 'Content-Type': 'application/json' } : {}) },
    body: corps ? JSON.stringify(corps) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErreurHab(j.message || (r.status === 403 ? 'Accès réservé à l’administrateur.' : 'Le serveur a refusé la demande.'));
  return j;
}

export async function charger(): Promise<EtatHabilitations> {
  if (connecte()) return api('GET', '');
  return lireDemo();
}

export interface Saisie {
  nni: string;
  nom: string;
  profil: Profil;
  equipe: string;
}

/** Mêmes contrôles qu'au serveur, pour la démo et pour répondre tout de suite. */
function controler(s: Saisie, e: EtatHabilitations, id?: number) {
  const nni = s.nni.trim().toUpperCase();
  if (!nni) throw new ErreurHab('NNI obligatoire.');
  if (!/^[A-Z0-9._-]{1,64}$/.test(nni)) throw new ErreurHab('Le NNI ne doit contenir que des lettres, des chiffres, « . », « _ » ou « - ».');
  const role = roleDe(s.profil);
  const equipe = sansPerimetre(s.profil) ? null : s.equipe.trim() || null;
  if (!equipe && !sansPerimetre(s.profil))
    throw new ErreurHab(`Choisissez le périmètre : ${PROFILS.find((p) => p.v === s.profil)!.perimetre!.toLowerCase()}.`);
  if (e.habilitations.some((h) => h.id !== id && h.nni === nni && h.role === role && (h.equipe || null) === equipe))
    throw new ErreurHab('Cette personne a déjà ce rôle sur ce périmètre.');
  const avant = id ? e.habilitations.find((h) => h.id === id) : undefined;
  if (avant && avant.role === 'admin' && role !== 'admin' && e.habilitations.filter((h) => h.role === 'admin').length <= 1)
    throw new ErreurHab('Impossible de retirer le dernier administrateur.');
  const moi = session.k === 'connecte' ? session.moi.nni.toUpperCase() : null;
  if (moi && nni === moi) throw new ErreurHab('Vous ne pouvez pas modifier vos propres droits : demandez-le à un autre administrateur.');
  // sans nom saisi : celui du fichier RH, sinon celui d'une autre habilitation de la même personne
  const nom = s.nom.trim() || EMP[nni]?.nom || e.habilitations.find((h) => h.nni === nni && h.nom)?.nom || '';
  if (!nom) throw new ErreurHab('Nom obligatoire : ce NNI n’est pas dans le fichier RH.');
  return { nni, nom, role, equipe };
}

const ligne = (action: string, detail: string): LigneJournal => ({
  quand: new Date().toISOString(),
  nni: user().nom,
  action,
  detail,
});
const txt = (h: { role: RoleHab; equipe: string | null }) => habLibelle(h) + (h.equipe ? ' / ' + h.equipe : '');

export async function ajouter(s: Saisie, e: EtatHabilitations): Promise<void> {
  const h = controler(s, e);
  if (connecte()) return void (await api('POST', '', h));
  const id = Math.max(0, ...e.habilitations.map((x) => x.id)) + 1;
  const habs = e.habilitations.map((x) => (x.nni === h.nni && h.nom ? { ...x, nom: h.nom } : x));
  habs.push({ id, ...h, maj_le: new Date().toISOString(), maj_par: user().nom });
  ecrireDemo({ ...e, habilitations: habs, historique: [ligne('habilitation', `${h.nni} + ${txt(h)}`), ...e.historique] });
}

export async function modifier(id: number, s: Saisie, e: EtatHabilitations): Promise<void> {
  const h = controler(s, e, id);
  if (connecte()) return void (await api('PUT', '/' + id, { nom: h.nom ?? '', role: h.role, equipe: h.equipe }));
  const avant = e.habilitations.find((x) => x.id === id)!;
  const habs = e.habilitations.map((x) =>
    x.id === id ? { ...x, ...h, maj_le: new Date().toISOString(), maj_par: user().nom } : x.nni === h.nni ? { ...x, nom: h.nom } : x,
  );
  ecrireDemo({ ...e, habilitations: habs, historique: [ligne('habilitation', `${h.nni} : ${txt(avant)} → ${txt(h)}`), ...e.historique] });
}

export async function retirer(id: number, e: EtatHabilitations): Promise<void> {
  const avant = e.habilitations.find((x) => x.id === id);
  if (!avant) return;
  if (avant.role === 'admin' && e.habilitations.filter((h) => h.role === 'admin').length <= 1)
    throw new ErreurHab('Impossible de retirer le dernier administrateur.');
  if (connecte()) return void (await api('DELETE', '/' + id));
  ecrireDemo({
    ...e,
    habilitations: e.habilitations.filter((x) => x.id !== id),
    historique: [ligne('retrait', `${avant.nni} − ${txt(avant)}`), ...e.historique],
  });
}
