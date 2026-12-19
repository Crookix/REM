/*
 * État d'interface (vue courante, filtres, tiroir, fenêtre modale, message) et
 * abonnement React. Chaque mutation appelle emit() : toute l'application se redessine.
 */
import type { ReactNode } from 'react';
import { useSyncExternalStore } from 'react';
import type { Role } from '../domain/types';
import { canUndo, resetDemo, type Notify } from './model';

export type View = 'accueil' | 'saisie' | 'annonces' | 'enveloppes' | 'bilan' | 'orga' | 'admin';
export const VIEWS: View[] = ['accueil', 'saisie', 'annonces', 'enveloppes', 'bilan', 'orga', 'admin'];

export interface NavItem {
  id: View;
  l: string;
}
export interface NavSection {
  l: string;
  items: NavItem[];
}

export const bilanLabel = 'Bilans et analyses';
export const saisieLabel = (r: Role) => (r === 'manager' ? 'Mes propositions' : 'Propositions');

/**
 * Navigation propre à chaque profil : le manager prépare et annonce, le circuit (N+1, CODIR, Direction)
 * valide les dossiers d'équipe, les RH administrent. `dum` : membre du CODIR (isDum).
 */
export function navFor(r: Role, dum = false, equipes = false): NavSection[] {
  const camp: NavItem[] = [
    { id: 'accueil', l: 'Accueil' },
    { id: 'saisie', l: saisieLabel(r) },
  ];
  // membre du CODIR : sa seule rubrique des paramètres est une tâche de campagne
  if (dum) camp.push({ id: 'admin', l: 'Répartir les NR' });
  // une personne qui manage aussi ses équipes (CODIR, chef de service) les annonce elle-même
  if (r === 'manager' || equipes) camp.push({ id: 'annonces', l: 'Annonces' });
  const suivi: NavItem[] = [];
  if (r !== 'manager') suivi.push({ id: 'enveloppes', l: 'Suivi des enveloppes' });
  suivi.push({ id: 'bilan', l: bilanLabel });
  const ref: NavItem[] = [{ id: 'orga', l: 'Organigramme' }];
  if (['rh', 'dir'].includes(r) && !dum) ref.push({ id: 'admin', l: 'Paramètres' });
  return [
    { l: 'Campagne', items: camp },
    { l: 'Suivi', items: suivi },
    { l: 'Référentiel', items: ref },
  ];
}

export interface ModalOpts {
  title: string;
  text?: string;
  /** Points listés sous le texte (bilan d'une opération). */
  items?: string[];
  label?: string;
  value?: string;
  ok: string;
  min?: number;
  err?: string;
  noInput?: boolean;
  acknowledgement?: string;
  /** Texte plus long : zone de saisie haute. */
  tall?: boolean;
  /** Liste de choix au-dessus du texte (motif) : un choix dispense du texte minimal. */
  choices?: string[];
  choiceLabel?: string;
  /** Renvoie false pour garder la fenêtre ouverte. */
  onOk: (v: string, choice?: string) => boolean | void;
}

export type AdminTab =
  | 'campagne'
  | 'mesures'
  | 'env'
  | 'profils'
  | 'alertes'
  | 'referentiels'
  | 'donnees'
  | 'codir'
  | 'delegations'
  | 'droits'
  | 'codes'
  | 'editions'
  | 'historique';
export type SaisieTab = 'av' | 'pr';
/** Filtre « Alertes » du tableau : toutes les situations, alerte RH à traiter, ancienneté à surveiller. */
export type AlerteFiltre = '' | 'rh' | 'anc' | 'motif';

export const ui = {
  base: 'accueil' as View,
  /** Filtres du tableau de saisie, et niveau de descente (regroupement, équipe). */
  F: { q: '', grp: '', team: '', gf: '', anc: '', st: '', al: '' as AlerteFiltre, age: '' },
  /** Volet du tableau : avancements ou primes. */
  ST: 'av' as SaisieTab,
  /** Filtre de la liste des validations ('' = filtre par défaut du profil). */
  /** Équipe filtrée dans la liste des validations. */
  AT2: '',
  /** Mesures cochées pour une action en lot. */
  sel: new Set<string>(),
  /** Bilan : toutes les propositions ou validées seulement. */
  BM: 'prop' as 'prop' | 'val',
  /** Périmètre des enveloppes à l'accueil : '' (tout), 'g:<regroupement>' ou 't:<équipe>'. */
  HP: '',
  /** Propositions : afficher tous les salariés du périmètre sans descendre par niveau. */
  SA: false,
  /** Hauteur de page à retrouver après un changement de périmètre. */
  keepY: null as number | null,
  AT: 'campagne' as AdminTab,
  /** Filtres de l'organigramme et de la liste des rattachements. */
  OF: { t: '', d: 'equipes', aq: '', at: '' },
  /** Nuage de la fiche : NR ou GF selon l'âge. */
  FY: 'nr' as 'nr' | 'gf',
  drawer: null as null | 'fiche' | 'aide',
  ficheN: null as string | null,
  /** Liste parcourue dans la fiche (salarié précédent, suivant). */
  ficheList: [] as string[],
  modal: null as ModalOpts | null,
  pal: false,
  /** Écran étroit : menu ouvert. */
  nav: false,
  toast: { msg: '', undo: false, on: false, id: 0 },
  impMsg: '',
  /** Prime en cours de glissement sur le curseur de la fiche : affichée en direct, enregistrée au lâcher. */
  curseur: null as { n: string; t: 'pp' | 'pe'; v: number } | null,
  /** Menu épinglé (libellés visibles). */
  pin: false,
  /** Le message d'import est une erreur (fichier refusé) : annoncé tout de suite. */
  impErr: false,
};

let version = 0;
const listeners = new Set<() => void>();
export function emit() {
  version++;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
/** Abonne un composant à toute modification de l'état. */
export const useApp = () => useSyncExternalStore(subscribe, () => version);

/** Affiche un message en bas d'écran, avec « Annuler » si la modification peut l'être. */
export const notify: Notify = (msg, undoable) => {
  ui.toast = { msg, undo: !!undoable && canUndo(), on: true, id: ui.toast.id + 1 };
  emit();
};
export const openModal = (o: ModalOpts) => {
  ui.modal = o;
  emit();
};
/** Confirme toute remise à zéro destructive de la démonstration. */
export function confirmDemoReset() {
  openModal({
    title: 'Réinitialiser la démonstration ?',
    text: 'Les données importées, les propositions, les commentaires, les habilitations simulées et leur historique, ainsi que le paramétrage local seront supprimés. Les droits du serveur d’entreprise et les fichiers Excel d’origine resteront intacts. Cette action est irréversible.',
    noInput: true,
    ok: 'Confirmer la réinitialisation',
    onOk: () => {
      resetDemo();
      ui.sel.clear();
      ui.drawer = null;
      ui.ficheList = [];
      go('accueil');
      notify('Démonstration remise à zéro.');
    },
  });
}
export const closeModal = () => {
  ui.modal = null;
  emit();
};
/** Ouvre la fiche d'un salarié ; list donne l'ordre pour « précédent » et « suivant ». */
export const openFiche = (n: string, list?: string[]) => {
  if (list) ui.ficheList = list;
  else if (!ui.ficheList.includes(n)) ui.ficheList = [];
  location.hash = 'fiche-' + n;
};
export const go = (v: View) => {
  location.hash = v;
};

/** Adresse de chaque rubrique des paramètres : #admin/droits, #admin/imports… */
export const ADMIN_SLUG: Record<AdminTab, string> = {
  campagne: 'campagne',
  mesures: 'mesures',
  env: 'enveloppes',
  profils: 'profils',
  alertes: 'alertes',
  referentiels: 'referentiels',
  donnees: 'imports',
  codir: 'codir',
  delegations: 'delegations',
  droits: 'droits',
  codes: 'codes',
  editions: 'bordereaux',
  historique: 'historique',
};
export const adminHash = (k: AdminTab) => 'admin/' + ADMIN_SLUG[k];
export const tabOfSlug = (s: string): AdminTab | undefined =>
  (Object.keys(ADMIN_SLUG) as AdminTab[]).find((k) => ADMIN_SLUG[k] === s);
/** Ouvre une rubrique des paramètres (nouvelle entrée d'historique : Retour revient à la précédente). */
export const goAdmin = (k: AdminTab) => {
  location.hash = adminHash(k);
};

/** Menu épinglé (libellés visibles), mémorisé dans le navigateur. Par défaut épinglé. */
const PIN_KEY = 'rem-menu-epingle';
export const menuEpingle = () => {
  try {
    return localStorage.getItem(PIN_KEY) !== '0';
  } catch {
    return true;
  }
};
export function setMenuEpingle(v: boolean) {
  try {
    localStorage.setItem(PIN_KEY, v ? '1' : '0');
  } catch {
    /* stockage indisponible : le choix vaut pour la session */
  }
  ui.pin = v;
  emit();
}
export type { ReactNode };
