import { pd } from './format';

/**
 * Année de la situation de référence : celle des données RH (fin d'année close).
 * La campagne 2027 s'appuie sur la situation au 31 décembre 2026.
 * Tous les calculs d'ancienneté, d'âge et d'historique partent de cette année.
 */
export const ANNEE_DONNEES = 2026;

/** Date du jour au format ISO (aaaa-mm-jj), en heure locale. */
export const today = () => new Date().toLocaleDateString('sv-SE');

/** Nombre de jours de a à b (dates ISO). Négatif si b est avant a. */
export const daysBetween = (a: string, b: string) => Math.round((pd(b).getTime() - pd(a).getTime()) / 864e5);
