/*
 * Connexion au serveur d'entreprise. Sans serveur REM (démo statique, `npm run dev`), l'application
 * reste en démonstration avec le sélecteur de profil. Avec le serveur, la personne connectée par le
 * SSO a le rôle de son habilitation et ne peut plus changer de profil.
 */
import type { Role, User } from '../domain/types';
import { DEMO_PUBLIQUE } from './storage';
export { DEMO_PUBLIQUE } from './storage';
import { dansPerimetre, directorId, dumOwner, grps, S, save, supervisorId, surIdentite, TEAM, TEAMS, USERS } from './model';

export interface Moi {
  nni: string;
  nom: string | null;
  /** admin : un profil RH qui donne aussi les droits. */
  role: Role | 'admin' | 'saisie';
  equipe: string | null;
  mode: 'oidc' | 'entete' | 'dev';
  /** Quand la personne cumule plusieurs habilitations : celle qui est active et la liste. */
  actif?: number;
  roles?: { id: number; role: Role | 'admin' | 'saisie'; equipe: string | null }[];
}
export type EtatSession =
  | { k: 'demo' }
  | { k: 'connecte'; moi: Moi }
  | { k: 'refuse'; nni: string; nom: string | null; contactRh?: string | null }
  | { k: 'redirection' }
  | { k: 'panne' };

export let session: EtatSession = { k: 'demo' };
export const connecte = () => session.k === 'connecte';

/** Retrouve l'équipe d'une habilitation : identifiant interne ou libellé FSDUM de l'extraction. */
export function equipeDe(equipe: string | null): string | undefined {
  if (!equipe) return undefined;
  if (TEAM[equipe]) return equipe;
  const n = equipe.trim().toLowerCase();
  return TEAMS.find((t) => t.nom.toLowerCase() === n)?.id;
}

const memeLibelle = (a: string | undefined, b: string) => !!a && a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Profil du circuit de validation qui correspond à une habilitation dir ou mdm :
 * - dir sans périmètre : la Direction (validation finale) ;
 * - dir avec une DUM : le membre du CODIR responsable de cette direction ;
 * - mdm avec une SDUM ou un service : le chef de service (N+1) des équipes concernées.
 */
export function profilDe(moi: Pick<Moi, 'role' | 'equipe'>): User | undefined {
  const p = moi.equipe?.trim();
  if (moi.role === 'dir') {
    if (!p) return USERS.find((x) => x.id === directorId());
    const g = grps().find((x) => memeLibelle(x, p));
    const id = g && dumOwner(g);
    return id ? USERS.find((x) => x.id === id && x.role === 'dir') : undefined;
  }
  if (moi.role === 'mdm' && p) {
    const direct = USERS.find((x) => x.role === 'mdm' && memeLibelle(x.nom, p));
    if (direct) return direct;
    const t = TEAMS.find((x) => memeLibelle(x.sdum, p) || memeLibelle(x.service, p));
    const id = t && supervisorId(t.id);
    return id ? USERS.find((x) => x.id === id && x.role === 'mdm') : undefined;
  }
  return undefined;
}

/** Fonction de terrain : CODIR d'une direction, chef de service, manager, saisie sur un périmètre. */
export const habTerrain = (r: { role: Moi['role']; equipe: string | null }) =>
  (r.role === 'dir' && !!r.equipe) || r.role === 'mdm' || r.role === 'manager' || r.role === 'saisie';
const rangTerrain = (r: { role: Moi['role'] }) => (r.role === 'dir' ? 0 : r.role === 'mdm' ? 1 : r.role === 'manager' ? 2 : 3);

/**
 * Place la personne connectée dans les profils de l'application et la sélectionne. Une personne (un NNI)
 * a un seul profil : quand elle cumule des fonctions de terrain, son profil est le plus élevé
 * (CODIR, puis chef de service, puis manager) et elle saisit aussi pour les équipes qu'elle manage.
 */
export function appliquerMoi(moiBrut: Moi) {
  const terrain = habTerrain(moiBrut) ? (moiBrut.roles || []).filter(habTerrain) : [];
  const moi: Moi = terrain.length > 1 ? { ...moiBrut, ...[...terrain].sort((a, b) => rangTerrain(a) - rangTerrain(b))[0] } : moiBrut;
  const team = moi.role === 'manager' ? equipeDe(moi.equipe) : undefined;
  let u: User | undefined =
    moi.role === 'manager' ? USERS.find((x) => x.role === 'manager' && x.team === team && !!team) : profilDe(moi);
  const role: Role = moi.role === 'admin' ? 'rh' : moi.role === 'saisie' ? 'manager' : moi.role;
  if (!u) {
    u = USERS.find((x) => x.id === 'srv');
    if (!u) USERS.push((u = { id: 'srv', nom: '', role }));
    u.role = role;
    u.team = team;
    u.admin = moi.role === 'admin';
    u.perim = moi.role === 'lecteur' || moi.role === 'saisie' ? moi.equipe || undefined : undefined;
  }
  u.nom = moi.nom || moi.nni;
  u.nni = moi.nni;
  // ses autres fonctions de terrain : les équipes où elle saisit comme manager
  const equipes = terrain.flatMap((r) =>
    r.role === 'manager' ? [equipeDe(r.equipe)] : r.role === 'saisie' ? TEAMS.filter((t) => dansPerimetre(t, r.equipe || undefined)).map((t) => t.id) : [],
  ).filter((t): t is string => !!t && t !== u!.team);
  u.equipes = equipes.length ? [...new Set(equipes)] : undefined;
  S.user = u.id;
  save();
}

/** Interroge le serveur. Un 404 ou une page HTML veut dire : pas de serveur REM, on reste en démo. */
export async function ouvrirSession(f: typeof fetch = fetch): Promise<EtatSession> {
  if (DEMO_PUBLIQUE) return (session = { k: 'demo' });
  let r: Response;
  try {
    r = await f('api/moi', { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
  } catch {
    return (session = { k: 'demo' });
  }
  const json = (r.headers.get('content-type') || '').includes('application/json');
  if (!json) return (session = { k: 'demo' });
  const corps = await r.json().catch(() => ({}));
  if (r.status === 200) {
    appliquerMoi(corps as Moi);
    surIdentite(() => appliquerMoi(corps as Moi));
    return (session = { k: 'connecte', moi: corps as Moi });
  }
  if (r.status === 401 && corps.connexion) {
    location.assign(corps.connexion);
    return (session = { k: 'redirection' });
  }
  if (r.status === 403) return (session = { k: 'refuse', nni: corps.nni, nom: corps.nom ?? null, contactRh: corps.contactRh ?? null });
  if (r.status === 404) return (session = { k: 'demo' });
  return (session = { k: 'panne' });
}

/** Termine la session sans réinitialiser les données de travail du navigateur. */
export async function seDeconnecter(f: typeof fetch = fetch) {
  const publique = DEMO_PUBLIQUE && !connecte();
  const r = await f(publique ? '/__demo/deconnexion' : 'auth/deconnexion', {
    method: 'POST', headers: { 'X-Requested-With': 'fetch' }, credentials: 'same-origin',
  });
  if (!r.ok || !(r.headers.get('content-type') || '').includes('application/json'))
    throw new Error('Déconnexion impossible. Réessayez.');
  const corps = await r.json();
  location.replace(publique ? '/__demo' : corps.url || 'auth/deconnecte');
}

/** Change le rôle actif (personne qui cumule plusieurs habilitations), puis recharge l'application. */
export async function choisirRole(id: number) {
  const r = await fetch('api/moi/role', {
    method: 'POST',
    headers: { 'X-Requested-With': 'fetch', 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ id }),
  });
  if (r.ok) location.reload();
}
