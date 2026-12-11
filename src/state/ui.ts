/*
 * État d'interface (vue courante, filtres, tiroir, fenêtre modale, message) et
 * abonnement React. Chaque mutation appelle emit() : toute l'application se redessine,
 * comme render() dans la maquette.
 */
import type { ReactNode } from 'react';
import { useSyncExternalStore } from 'react';
import { canUndo, type Notify } from './model';

export type View = 'saisie' | 'enveloppes' | 'arbitrage' | 'bilan' | 'orga' | 'admin';
export const NAV: [View, string][] = [
  ['saisie', 'Tableau de saisie'],
  ['enveloppes', 'Enveloppes'],
  ['arbitrage', 'Contrôle et arbitrage'],
  ['bilan', 'Bilan de campagne'],
  ['orga', 'Organigramme'],
  ['admin', 'Administration'],
];

export interface ModalOpts {
  title: string;
  text?: string;
  label?: string;
  value?: string;
  ok: string;
  min?: number;
  err?: string;
  noInput?: boolean;
  /** Renvoie false pour garder la fenêtre ouverte. */
  onOk: (v: string) => boolean | void;
}

export interface ChatMsg {
  ai: boolean;
  body: ReactNode;
  src?: string;
}

export type AdminTab = 'campagnes' | 'param' | 'env' | 'bareme' | 'donnees' | 'delegations' | 'droits';

export const ui = {
  base: 'saisie' as View,
  /** Filtres du tableau de saisie, et niveau de descente (regroupement, équipe). */
  F: { q: '', grp: '', team: '', gf: '', anc: '', st: '', al: false },
  /** Filtre de la liste d'arbitrage. */
  AF: 'todo',
  /** Bilan : toutes les propositions ou validées seulement. */
  BM: 'prop' as 'prop' | 'val',
  AT: 'campagnes' as AdminTab,
  /** Filtres de l'organigramme et de la liste des rattachements. */
  OF: { t: '', d: 'equipes', aq: '', at: '' },
  /** Nuage de la fiche : NR ou GF selon l'âge. */
  FY: 'nr' as 'nr' | 'gf',
  drawer: null as null | 'fiche' | 'assist',
  ficheN: null as string | null,
  modal: null as ModalOpts | null,
  toast: { msg: '', undo: false, on: false, id: 0 },
  chat: [] as ChatMsg[],
  impMsg: '',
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
export const openFiche = (n: string) => {
  location.hash = 'fiche-' + n;
};
