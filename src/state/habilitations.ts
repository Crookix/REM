/*
 * Habilitations : qui a quel rôle, sur quel périmètre. Une personne peut en cumuler plusieurs.
 * Avec le serveur REM, la liste vient de /api/habilitations et seul l'administrateur la modifie.
 * Sans serveur (démo), une copie est gardée dans le navigateur, construite à partir des profils de démo :
 * elle montre l'écran mais ne donne aucun accès.
 */
import type { RoleHab, Habilitation, LigneJournal } from '../domain/types';
export type { RoleHab, Habilitation, LigneJournal } from '../domain/types';
import { dumOwner, EMP, equipesDeSection, grps, isDum, nniProfil, supervisorId, syncChef, syncDirection, syncDumOwner, TEAM, TEAMS, USERS, user, S, save } from './model';
import { connecte, session, DEMO_PUBLIQUE } from './session';

export interface EtatHabilitations {
  habilitations: Habilitation[];
  historique: LigneJournal[];
  modifiable: boolean;
}
export type Profil = 'admin' | 'rh' | 'direction' | 'codir' | 'mdm' | 'manager' | 'saisie' | 'lecteur';
const isManager = (p: Profil) => p === 'codir' || p === 'mdm' || p === 'manager';
export const PROFILS: { v: Profil; l: string; perimetre: string | null }[] = [
  { v: 'admin', l: 'Administrateur', perimetre: null },
  { v: 'rh', l: 'RH', perimetre: null },
  { v: 'direction', l: 'Direction', perimetre: null },
  { v: 'codir', l: 'Manager', perimetre: 'Direction' },
  { v: 'mdm', l: 'Manager', perimetre: 'Service' },
  { v: 'manager', l: 'Manager', perimetre: 'Périmètre' },
  { v: 'saisie', l: 'Saisie sur un périmètre', perimetre: 'Périmètre' },
  { v: 'lecteur', l: 'Vue sur un périmètre', perimetre: 'Périmètre' },
];
export const PROFILS_FORM = PROFILS.filter((p) => p.v !== 'codir' && p.v !== 'mdm');
/** Sans périmètre : toute l'unité. */
export const sansPerimetre = (p: Profil) => p === 'admin' || p === 'rh' || p === 'direction';
export const profilOf = (h: { role: RoleHab; equipe: string | null }): Profil =>
  h.role === 'dir' ? (h.equipe ? 'codir' : 'direction') : h.role;
export const habLibelle = (h: { role: RoleHab; equipe: string | null }) => PROFILS.find((p) => p.v === profilOf(h))!.l;
export const roleDe = (p: Profil): RoleHab => (p === 'direction' || p === 'codir' ? 'dir' : p);

const uniq = (l: (string | undefined)[]) => [...new Set(l.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b));

/** Périmètres possibles pour un profil, pris dans l'organisation (importée ou de démo). */
export function perimetres(p: Profil): string[] {
  if (isManager(p)) return uniq([...grps(), ...TEAMS.flatMap((t) => [t.sdum, t.service, t.nom])]);
  if (p === 'lecteur' || p === 'saisie') return uniq([...grps(), ...TEAMS.flatMap((t) => [t.sdum, t.service, t.nom])]);
  return [];
}
/** Périmètres proposés, rangés par niveau (directions, sous-directions, services, équipes), sans doublon. */
export function perimetresGroupes(p: Profil): { titre: string; options: string[] }[] {
  const niveaux: [string, string[]][] =
    isManager(p) || p === 'lecteur' || p === 'saisie'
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
/** Déduit le profil interne (codir/mdm/manager) du périmètre choisi. */
export function profilDePerimetre(equipe: string): Profil {
  if (grps().includes(equipe)) return 'codir';
  if (TEAMS.some((t) => t.sdum === equipe || t.service === equipe)) return 'mdm';
  return 'manager';
}
/** Le périmètre existe-t-il dans l'organisation ? Sinon la personne se connecterait sans équipe. */
export const perimetreConnu = (h: { role: RoleHab; equipe: string | null }) => {
  const p = profilOf(h);
  if (sansPerimetre(p)) return true;
  const n = (h.equipe || '').trim().toLowerCase();
  return perimetres(p).some((x) => x.toLowerCase() === n) || (isManager(p) && !!TEAM[h.equipe || '']);
};

/* ---------- démo ---------- */

function demoInitiale(): EtatHabilitations {
  const t = new Date().toISOString();
  const nni = new Map<string, string>();
  const habilitations = USERS.filter((u) => u.id !== 'srv').flatMap((u, i): Habilitation[] => {
    let equipe: string | null = null;
    if (u.role === 'manager') equipe = (u.team && TEAM[u.team]?.nom) || null;
    if (u.role === 'mdm') {
      const t0 = TEAMS.find((x) => supervisorId(x.id) === u.id);
      equipe = (t0 && (t0.sdum || t0.service)) || u.nom;
    }
    if (u.perim) equipe = u.perim;
    const role: RoleHab = u.admin ? 'admin' : u.perim && u.role === 'manager' ? 'saisie' : u.role;
    // une même personne garde son NNI pour tous ses périmètres
    const cle = nniProfil(u) || u.id;
    if (!nni.has(cle)) nni.set(cle, nniProfil(u) || 'DEMO' + String(i + 1).padStart(2, '0'));
    const base = { nni: nni.get(cle)!, nom: u.nom, role, maj_le: t, maj_par: null };
    // membre du CODIR de plusieurs directions : une habilitation par direction
    const dirs = u.role === 'dir' && isDum(u) ? grps().filter((g) => dumOwner(g) === u.id) : [];
    return (dirs.length ? dirs : [equipe ?? (u.role === 'dir' && isDum(u) ? u.nom : null)]).map((e) => ({ ...base, id: 0, equipe: e }));
  }).map((h, i) => ({ ...h, id: i + 1 }));
  return { habilitations, historique: [], modifiable: true };
}
function lireDemo(): EtatHabilitations {
  // La copie locale appartient au même état que les salariés. Les anciennes clés
  // séparées ne sont jamais relues : impossible d'en garantir la provenance.
  const e = S.habLocal || demoInitiale();
  return { ...e, modifiable: !!user().admin };
}
function ecrireDemo(e: EtatHabilitations) {
  S.habLocal = { habilitations: e.habilitations, historique: e.historique };
  save();
}
export const reinitialiserDemo = () => {
  if (!connecte()) {
    delete S.habLocal;
    save();
  }
};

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
  const profil = isManager(s.profil) ? profilDePerimetre(s.equipe.trim()) : s.profil;
  const role = roleDe(profil);
  const equipe = sansPerimetre(profil) ? null : s.equipe.trim() || null;
  if (!equipe && !sansPerimetre(profil))
    throw new ErreurHab('Choisissez le périmètre.');
  if (e.habilitations.some((h) => h.id !== id && h.nni === nni && h.role === role && (h.equipe || null) === equipe))
    throw new ErreurHab('Cette personne a déjà ce rôle sur ce périmètre.');
  const avant = id ? e.habilitations.find((h) => h.id === id) : undefined;
  if (avant && avant.role === 'admin' && role !== 'admin' && e.habilitations.filter((h) => h.role === 'admin').length <= 1)
    throw new ErreurHab('Impossible de retirer le dernier administrateur.');
  const moi = session.k === 'connecte' ? session.moi.nni.toUpperCase() : null;
  if (moi && nni === moi) throw new ErreurHab('Vous ne pouvez pas modifier vos propres droits : demandez-le à un autre administrateur.');
  // La démo publique ne permet d'habiliter que les identités fictives du jeu courant.
  const connu = EMP[nni]?.nom || e.habilitations.find((h) => h.nni === nni && h.nom)?.nom || '';
  if (DEMO_PUBLIQUE && !connu) throw new ErreurHab('Choisissez un salarié ou un profil fictif de la démonstration.');
  const nom = DEMO_PUBLIQUE ? connu : s.nom.trim() || connu;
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

/** Reporte dans l'organigramme simulé la Direction, un responsable de direction ou un chef de service. */
function syncCodir(h: { nni: string; role: RoleHab; equipe: string | null; nom: string | null }, retrait?: boolean) {
  const nom = retrait ? null : h.nom || null;
  if (h.role === 'dir' && !h.equipe) return syncDirection(h.nni, nom);
  if (h.role === 'mdm' && h.equipe && equipesDeSection(h.equipe).length) return syncChef(h.equipe, h.nni, nom);
  if (h.role !== 'dir' || !h.equipe || !grps().includes(h.equipe)) return;
  // NNI fictif d'un profil de démonstration : le poste garde seulement le nom
  syncDumOwner(h.equipe, nom, /^DEMO\d+$/.test(h.nni) ? undefined : h.nni);
}

export async function ajouter(s: Saisie, e: EtatHabilitations): Promise<void> {
  if (!connecte() && !user().admin) throw new ErreurHab("Accès réservé à l’administrateur.");
  const h = controler(s, e);
  if (connecte()) return void (await api('POST', '', h));
  const id = Math.max(0, ...e.habilitations.map((x) => x.id)) + 1;
  const habs = e.habilitations.map((x) => (x.nni === h.nni && h.nom ? { ...x, nom: h.nom } : x));
  habs.push({ id, ...h, maj_le: new Date().toISOString(), maj_par: user().nom });
  ecrireDemo({ ...e, habilitations: habs, historique: [ligne('habilitation', `${h.nni} + ${txt(h)}`), ...e.historique] });
  syncCodir(h);
}

export async function modifier(id: number, s: Saisie, e: EtatHabilitations): Promise<void> {
  if (!connecte() && !user().admin) throw new ErreurHab("Accès réservé à l’administrateur.");
  const h = controler(s, e, id);
  if (connecte()) return void (await api('PUT', '/' + id, { nom: h.nom ?? '', role: h.role, equipe: h.equipe }));
  const avant = e.habilitations.find((x) => x.id === id)!;
  const habs = e.habilitations.map((x) =>
    x.id === id ? { ...x, ...h, maj_le: new Date().toISOString(), maj_par: user().nom } : x.nni === h.nni ? { ...x, nom: h.nom } : x,
  );
  ecrireDemo({ ...e, habilitations: habs, historique: [ligne('habilitation', `${h.nni} : ${txt(avant)} → ${txt(h)}`), ...e.historique] });
  if (avant.role !== h.role || avant.equipe !== h.equipe) syncCodir(avant, true);
  syncCodir(h);
}

export async function retirer(id: number, e: EtatHabilitations): Promise<void> {
  if (!connecte() && !user().admin) throw new ErreurHab("Accès réservé à l’administrateur.");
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
  syncCodir(avant, true);
}
