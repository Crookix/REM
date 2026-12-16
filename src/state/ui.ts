/*
 * État d'interface (vue courante, filtres, tiroir, fenêtre modale, message) et
 * abonnement React. Chaque mutation appelle emit() : toute l'application se redessine.
 */
import type { ReactNode } from 'react';
import { useSyncExternalStore } from 'react';
import type { Role } from '../domain/types';
import { canUndo, type Notify } from './model';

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

export const saisieLabel = (r: Role) => (r === 'manager' ? 'Mes propositions' : 'Propositions');

/**
 * Navigation propre à chaque profil : le manager prépare et annonce, le circuit (N+1, CODIR, Direction)
 * valide les dossiers d'équipe, les RH administrent.
 */
export function navFor(r: Role): NavSection[] {
  const camp: NavItem[] = [
    { id: 'accueil', l: 'Accueil' },
    { id: 'saisie', l: saisieLabel(r) },
  ];
  if (r === 'manager') camp.push({ id: 'annonces', l: 'Annonces' });
  const suivi: NavItem[] = [];
  if (r !== 'manager') suivi.push({ id: 'enveloppes', l: 'Enveloppes' });
  suivi.push({ id: 'bilan', l: 'Reportings' });
  const ref: NavItem[] = [{ id: 'orga', l: 'Organigramme' }];
  if (['rh', 'dir'].includes(r)) ref.push({ id: 'admin', l: 'Paramètres' });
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
  /** Texte plus long : zone de saisie haute. */
  tall?: boolean;
  /** Renvoie false pour garder la fenêtre ouverte. */
  onOk: (v: string) => boolean | void;
}

export type AdminTab =
  | 'campagne'
  | 'mesures'
  | 'env'
  | 'exceptions'
  | 'alertes'
  | 'referentiels'
  | 'donnees'
  | 'delegations'
  | 'droits'
  | 'codes'
  | 'historique';
export type SaisieTab = 'av' | 'pr';
/** Filtre « Alertes » du tableau : toutes les situations, alerte RH à traiter, ancienneté à surveiller. */
export type AlerteFiltre = '' | 'rh' | 'anc';

export const ui = {
  base: 'accueil' as View,
  /** Filtres du tableau de saisie, et niveau de descente (regroupement, équipe). */
  F: { q: '', grp: '', team: '', gf: '', anc: '', st: '', al: '' as AlerteFiltre },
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
export type { ReactNode };
