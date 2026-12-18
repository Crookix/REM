import IEG2027 from './ieg2027.json';
import { gridFromRef, ref0 } from './referentiel';
import type { Grid } from './types';

/**
 * Grille IEG des rémunérations brutes mensuelles au 1er janvier 2027 (35 h, majoration résidentielle 25 %,
 * SNB 550,24 €), NR 60 à 370 × échelons 4 à 12. Gardée comme référence : elle vaut exactement le barème
 * SNB × coefficients du fichier Paramètre avec ce SNB (voir les tests).
 */
export const IEG: Grid = IEG2027 as Grid;
/** Barème par défaut : SNB et coefficients de l'onglet Data de l'outil Reconnaissance (spec 003). */
export const BAREME0: Grid = gridFromRef(ref0());
export const ECH = [4, 5, 6, 7, 8, 9, 10, 11, 12];
export const ECHL = [
  '0 à 6 ans',
  '6 à 9,5 ans',
  '9,5 à 13 ans',
  '13 à 17 ans',
  '17 à 21 ans',
  '21 à 25 ans',
  '25 à 30 ans',
  '30 à 34 ans',
  'plus de 34 ans',
];
/** Seuils d'ancienneté (années) qui font passer à l'échelon suivant. */
export const ECH_SEUILS = [6, 9.5, 13, 17, 21, 25, 30, 34];
/** Salaires EDF sur 13 mois. */
export const MOIS = 13;

let GRID: Grid = BAREME0;
let LV: number[] = levels(BAREME0);

function levels(g: Grid) {
  return Object.keys(g)
    .map(Number)
    .sort((a, b) => a - b);
}

export function setGrid(g: Grid | null | undefined) {
  GRID = g || BAREME0;
  LV = levels(GRID);
}
export const grid = () => GRID;
export const gridLevels = () => LV;

/** NR situé k crans au-dessus (ou en dessous) de nr dans la grille. */
export function lvl(nr: number, k: number) {
  let i = LV.indexOf(nr);
  if (i < 0) {
    i = LV.findIndex((x) => x >= nr);
    if (i < 0) i = LV.length - 1;
  }
  return LV[Math.max(0, Math.min(LV.length - 1, i + k))];
}

/** Salaire mensuel brut pour un NR et un échelon. */
export const mens = (nr: number, ech: number) => {
  const r = GRID[nr] || GRID[lvl(nr, 0)];
  return r[Math.max(0, Math.min(8, ech - 4))];
};

/** Salaire annuel brut (13 mois), arrondi à l'euro. */
export const sal = (nr: number, ech: number) => Math.round(mens(nr, ech) * MOIS);

/** Échelon estimé à partir de l'âge (entrée à 23 ans). */
export const echFromAge = (age: number) => {
  const anc = Math.max(0, age - 23);
  return 4 + ECH_SEUILS.filter((t) => anc >= t).length;
};

/**
 * Date fictive du prochain échelon, pour la démo seulement : même hypothèse d'entrée à 23 ans
 * que echFromAge, avec un mois et un jour tirés du NNI pour étaler les dates.
 * Avec une extraction réelle, la date vient de la colonne « Date du prochain échelon ».
 */
export const echNextDemo = (age: number, annee: number, nni: string): string | null => {
  const anc = Math.max(0, age - 23);
  const t = ECH_SEUILS.find((x) => x > anc);
  if (t === undefined) return null;
  const h = [...nni].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
  const y = annee + Math.max(1, Math.ceil(t - anc));
  return `${y}-${String(1 + (h % 12)).padStart(2, '0')}-${String(1 + ((h >>> 4) % 28)).padStart(2, '0')}`;
};

/** Lit une grille collée depuis Excel : une ligne par NR, puis 9 montants. */
export function parseGrid(text: string, num: (v: unknown) => number) {
  const g: Grid = {};
  let bad = 0;
  text
    .split(/\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .forEach((l) => {
      const c = l
        .split(/[;\t]/)
        .map((x) => x.trim())
        .filter(Boolean);
      const nr = Math.round(num(c[0]));
      const a = c.slice(-9).map(num);
      if (nr > 0 && c.length >= 10 && a.every((x) => x > 0)) g[nr] = a;
      else if (!/nr/i.test(l)) bad++;
    });
  return { grid: g, count: Object.keys(g).length, bad };
}
