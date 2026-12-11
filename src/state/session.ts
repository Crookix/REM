/*
 * Connexion au serveur d'entreprise. Sans serveur REM (démo statique, `npm run dev`), l'application
 * reste en démonstration avec le sélecteur de profil. Avec le serveur, la personne connectée par le
 * SSO a le rôle de son habilitation et ne peut plus changer de profil.
 */
import type { Role, User } from '../domain/types';
import { S, save, surIdentite, TEAM, TEAMS, USERS } from './model';

export interface Moi {
  nni: string;
  nom: string | null;
  role: Role;
  equipe: string | null;
  mode: 'oidc' | 'entete' | 'dev';
}
export type EtatSession =
  | { k: 'demo' }
  | { k: 'connecte'; moi: Moi }
  | { k: 'refuse'; nni: string; nom: string | null }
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

/** Place la personne connectée dans les profils de l'application et la sélectionne. */
export function appliquerMoi(moi: Moi) {
  const team = moi.role === 'manager' ? equipeDe(moi.equipe) : undefined;
  let u: User | undefined =
    moi.role === 'manager' ? USERS.find((x) => x.role === 'manager' && x.team === team && !!team) : undefined;
  if (!u) {
    u = USERS.find((x) => x.id === 'srv');
    if (!u) USERS.push((u = { id: 'srv', nom: '', role: moi.role }));
    u.role = moi.role;
    u.team = team;
  }
  u.nom = moi.nom || moi.nni;
  S.user = u.id;
  save();
}

/** Interroge le serveur. Un 404 ou une page HTML veut dire : pas de serveur REM, on reste en démo. */
export async function ouvrirSession(f: typeof fetch = fetch): Promise<EtatSession> {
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
  if (r.status === 403) return (session = { k: 'refuse', nni: corps.nni, nom: corps.nom ?? null });
  if (r.status === 404) return (session = { k: 'demo' });
  return (session = { k: 'panne' });
}

export async function seDeconnecter() {
  const r = await fetch('auth/deconnexion', { method: 'POST', headers: { 'X-Requested-With': 'fetch' }, credentials: 'same-origin' });
  const corps = await r.json().catch(() => ({}));
  location.assign(corps.url || './');
}
