/**
 * Analyses de la campagne (spec 005, B6), reprises de l'onglet « Analyses » de l'outil Excel :
 * fréquence des NR sur 3 ans, taux de promotion, bénéficiaires par nombre de NR, différenciation de la RVI
 * par plage M3E et répartition des JDD. Toutes portent sur les salariés du périmètre affiché et sur les
 * mesures sans priorité ou en P1, comme le reste du bilan (RG-158).
 */
import type { Employee } from '../domain/types';
import {
  dataOf,
  dispRVI,
  gm,
  inCamp,
  jddEur,
  jddOk,
  plageOf,
  primeOk,
  quantile,
  rate,
  sexeOf,
  units,
} from './model';

export type College = 'exe' | 'mai' | 'cad';
export const COLLEGES: { k: College; l: string }[] = [
  { k: 'exe', l: 'Exécution' },
  { k: 'mai', l: 'Maîtrise' },
  { k: 'cad', l: 'Cadre' },
];
const sansAccent = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/**
 * Collège d'un statutaire : colonne Collège de l'extraction, sinon le GF (12 et plus cadre, comme le forfait
 * jours estimé ; 8 à 11 maîtrise ; 7 et moins exécution). Null pour un non statutaire.
 */
export function collegeOf(e: Employee): College | null {
  if (e.ns || dataOf(e.nni)?.statut === 'nsh' || dataOf(e.nni)?.statut === 'nsnh') return null;
  const c = sansAccent(e.college || '');
  if (c.startsWith('cadre')) return 'cad';
  if (c.startsWith('maitrise')) return 'mai';
  if (c.startsWith('execution')) return 'exe';
  return e.gf >= 12 ? 'cad' : e.gf >= 8 ? 'mai' : 'exe';
}
/** Population de référence des enveloppes : position 1 du code DATA, à défaut les statutaires. */
export const dansReference = (e: Employee) => dataOf(e.nni)?.reference ?? !e.ns;

/** NR de la campagne d'un salarié : NR au choix ou mobilité et changement de GF (2 NR), sans priorité ou P1. */
export function nrCampagne(nni: string): number {
  return (['nr', 'gf'] as const).reduce((a, t) => {
    const m = gm(nni, t);
    return a + (m && m.val && inCamp(m) ? units(m) : 0);
  }, 0);
}
const gfCampagne = (nni: string) => {
  const m = gm(nni, 'gf');
  return !!(m && m.val && inCamp(m));
};

/* ---------- 1. fréquence d'attribution des NR sur 3 ans ---------- */

export interface FreqNR {
  /** 0 à 8, puis 9 pour « 9 et plus ». */
  nr: number;
  lib: string;
  n: number;
  /** Part de la population de référence, en %. */
  pct: number;
}
/**
 * Projection de la fréquence des NR sur 3 ans : pour chaque salarié de la population de référence, NR acquis sur
 * les deux années précédentes (position 10 du code DATA) plus les NR de la campagne.
 */
export function freqNR3(emps: Employee[]): { rows: FreqNR[]; total: number; sansCode: number } {
  const ref = emps.filter(dansReference),
    rows: FreqNR[] = Array.from({ length: 10 }, (_, i) => ({ nr: i, lib: i === 9 ? '9 NR et plus' : `${i} NR`, n: 0, pct: 0 }));
  let sansCode = 0;
  ref.forEach((e) => {
    const p10 = dataOf(e.nni)?.nr3;
    if (p10 == null) sansCode++;
    rows[Math.min(9, (p10 || 0) + nrCampagne(e.nni))].n++;
  });
  rows.forEach((r) => (r.pct = ref.length ? (r.n / ref.length) * 100 : 0));
  return { rows, total: ref.length, sansCode };
}

/* ---------- 2. taux de promotion ---------- */

export interface Promotion {
  k: College | 'tous';
  lib: string;
  gf: number;
  eff: number;
  /** Changements de GF ÷ effectif de référence, en %. */
  taux: number;
}
/** Taux de promotion : changements de GF (ADP ou mobilité) rapportés à l'effectif de référence, par collège. */
export function promotion(emps: Employee[]): Promotion[] {
  const ref = emps.filter((e) => dansReference(e) && collegeOf(e));
  const ligne = (k: Promotion['k'], lib: string, l: Employee[]): Promotion => {
    const gf = l.filter((e) => gfCampagne(e.nni)).length;
    return { k, lib, gf, eff: l.length, taux: l.length ? (gf / l.length) * 100 : 0 };
  };
  return [
    ...COLLEGES.map((c) => ligne(c.k, c.l, ref.filter((e) => collegeOf(e) === c.k))),
    ligne('tous', 'Tous collèges', ref),
  ];
}

/* ---------- 3. bénéficiaires par nombre de NR ---------- */

export const NR_COLS = ['1 NR', '2 NR', '3 NR', '4 NR', '5 NR et +'];
export interface BenefNR {
  k: College | 'tous';
  lib: string;
  /** Bénéficiaires ayant 1, 2, 3, 4 et plus de 4 NR dans la campagne. */
  n: number[];
  total: number;
}
/** Statutaires bénéficiaires d'au moins un NR (changement de GF compris), par collège et par nombre de NR. */
export function benefParNR(emps: Employee[]): BenefNR[] {
  const st = emps.filter((e) => collegeOf(e));
  const ligne = (k: BenefNR['k'], lib: string, l: Employee[]): BenefNR => {
    const n = [0, 0, 0, 0, 0];
    l.forEach((e) => {
      const u = nrCampagne(e.nni);
      if (u > 0) n[Math.min(5, u) - 1]++;
    });
    return { k, lib, n, total: n.reduce((a, b) => a + b, 0) };
  };
  return [...COLLEGES.map((c) => ligne(c.k, c.l, st.filter((e) => collegeOf(e) === c.k))), ligne('tous', 'Total', st)];
}

/* ---------- 4. RVI par plage M3E ---------- */

/** Plage M3E d'un salarié (A à I), '' sans plage. */
export function plageLettre(e: Employee): string {
  const m = (e.m3e || '').trim().toUpperCase().charAt(0);
  return /^[A-I]$/.test(m) ? m : plageOf(e.nni)?.m3e || '';
}
export const PLAGES_AI = 'ABCDEFGHI'.split('');
/** Colonnes des tableaux par plage : A à I puis « sans plage ». */
export const PLAGE_COLS = [...PLAGES_AI.map((p) => ({ k: p, l: `Plage ${p}` })), { k: '', l: 'Sans plage' }];

/** RVI attribuée (sans priorité ou P1) : montant et taux sur l'assiette RVI ; null sans RVI. */
function rviDe(nni: string): { eur: number; taux: number } | null {
  const m = gm(nni, 'pp');
  if (!m || !inCamp(m) || !(+m.val > 0)) return null;
  return { eur: +m.val, taux: rate(nni, +m.val, 'pp') };
}
const dansDispositif = (e: Employee, d: string) => dispRVI(e.nni) === d;

/** Tranches de taux de RVI : 0 à 1 %, …, 14 à 15 %, plus de 15 % (borne basse exclue, haute incluse). */
export const TRANCHES_RVI = [...Array.from({ length: 15 }, (_, i) => ({ min: i, max: i + 1, l: `${i} à ${i + 1} %` })), { min: 15, max: Infinity, l: 'Plus de 15 %' }];
export interface TranchesRvi {
  /** Pour chaque tranche : nombre de bénéficiaires du dispositif et part, par plage, des bénéficiaires de la plage. */
  rows: { l: string; n: number; pct: Record<string, number | null> }[];
  /** Bénéficiaires par plage. */
  ben: Record<string, number>;
  total: number;
}
/** Différenciation des taux de RVI attribués, par tranche de 1 % et par plage M3E, pour un dispositif. */
export function tranchesRvi(emps: Employee[], d: string): TranchesRvi {
  const ben: { p: string; taux: number }[] = [];
  emps.filter((e) => dansDispositif(e, d)).forEach((e) => {
    const r = rviDe(e.nni);
    if (r) ben.push({ p: plageLettre(e), taux: r.taux });
  });
  const parPlage: Record<string, number> = Object.fromEntries(PLAGE_COLS.map((c) => [c.k, ben.filter((b) => b.p === c.k).length]));
  // un taux à 0 % reste dans la première tranche
  const dans = (t: number, x: (typeof TRANCHES_RVI)[number]) => (x.min === 0 ? t <= x.max : t > x.min && t <= x.max);
  const rows = TRANCHES_RVI.map((x) => {
    const l = ben.filter((b) => dans(Math.round(b.taux * 100) / 100, x));
    return {
      l: x.l,
      n: l.length,
      pct: Object.fromEntries(PLAGE_COLS.map((c) => [c.k, parPlage[c.k] ? (l.filter((b) => b.p === c.k).length / parPlage[c.k]) * 100 : null])),
    };
  });
  return { rows, ben: parPlage, total: ben.length };
}

export interface Boite {
  k: string;
  l: string;
  n: number;
  min: number;
  q1: number;
  med: number;
  q3: number;
  max: number;
  moy: number;
}
const boite = (k: string, l: string, v: number[]): Boite => {
  const s = v.slice().sort((a, b) => a - b);
  return {
    k,
    l,
    n: s.length,
    min: s[0] || 0,
    q1: quantile(s, 0.25),
    med: quantile(s, 0.5),
    q3: quantile(s, 0.75),
    max: s[s.length - 1] || 0,
    moy: s.length ? Math.round(s.reduce((a, b) => a + b, 0) / s.length) : 0,
  };
};
/** Dispersion des montants de RVI attribués, par plage M3E puis au total (boîtes à moustaches de Tukey). */
export function boitesRvi(emps: Employee[], d: string): Boite[] {
  const l = emps.filter((e) => dansDispositif(e, d)).map((e) => ({ p: plageLettre(e), r: rviDe(e.nni) }));
  const v = (f: (x: (typeof l)[number]) => boolean) => l.filter((x) => x.r && f(x)).map((x) => x.r!.eur);
  return [...PLAGE_COLS.map((c) => boite(c.k, c.l, v((x) => x.p === c.k))), boite('*', 'Total', v(() => true))];
}

export interface LigneSexe {
  plage: string;
  /** « Féminin », « Masculin » ou « Total ». */
  sexe: string;
  elig: number;
  ben: number;
  min: number | null;
  moy: number | null;
  max: number | null;
  /** RVI : écart-type des taux ; JDD : coût global. */
  autre: number | null;
  /** JDD : coût moyen par salarié éligible. */
  autre2?: number | null;
}
const SEXES: { k: string; l: string }[] = [
  { k: 'F', l: 'Féminin' },
  { k: 'H', l: 'Masculin' },
  { k: '*', l: 'Total' },
];
const PLAGE_LIGNES = [...PLAGES_AI.map((p) => ({ k: p, l: p })), { k: '', l: 'Sans plage' }, { k: '*', l: 'Toutes plages' }];
const ecartType = (v: number[]) => {
  if (v.length < 2) return 0;
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1));
};
const filtre = (l: Employee[], p: string, s: string) =>
  l.filter((e) => (p === '*' || plageLettre(e) === p) && (s === '*' || sexeOf(e) === s));

/** Taux de RVI par plage M3E et par sexe pour un dispositif : éligibles, bénéficiaires, taux mini, moyen, maxi et écart-type. */
export function rviPlageSexe(emps: Employee[], d: string): LigneSexe[] {
  const el = emps.filter((e) => dansDispositif(e, d) && primeOk(e.nni, 'pp'));
  const out: LigneSexe[] = [];
  PLAGE_LIGNES.forEach((p) => {
    if (p.k !== '*' && !el.some((e) => plageLettre(e) === p.k)) return;
    SEXES.forEach((s) => {
      const l = filtre(el, p.k, s.k),
        t = l.map((e) => rviDe(e.nni)?.taux).filter((x): x is number => x != null);
      out.push({
        plage: p.l,
        sexe: s.l,
        elig: l.length,
        ben: t.length,
        min: t.length ? Math.min(...t) : null,
        moy: t.length ? t.reduce((a, b) => a + b, 0) / t.length : null,
        max: t.length ? Math.max(...t) : null,
        autre: t.length ? ecartType(t) : null,
      });
    });
  });
  return out;
}

/** Répartition des JDD par plage M3E et par sexe : éligibles, bénéficiaires, jours mini, moyen, maxi, coût global et coût moyen par éligible. */
export function jddPlageSexe(emps: Employee[]): LigneSexe[] {
  const el = emps.filter((e) => jddOk(e.nni));
  const jours = (nni: string) => {
    const m = gm(nni, 'jd');
    return m && inCamp(m) && +m.val > 0 ? +m.val : 0;
  };
  const out: LigneSexe[] = [];
  PLAGE_LIGNES.forEach((p) => {
    if (p.k !== '*' && !el.some((e) => plageLettre(e) === p.k)) return;
    SEXES.forEach((s) => {
      const l = filtre(el, p.k, s.k),
        b = l.filter((e) => jours(e.nni) > 0),
        j = b.map((e) => jours(e.nni)),
        cout = b.reduce((a, e) => a + jddEur(e.nni, jours(e.nni)), 0);
      out.push({
        plage: p.l,
        sexe: s.l,
        elig: l.length,
        ben: b.length,
        min: j.length ? Math.min(...j) : null,
        moy: j.length ? j.reduce((a, x) => a + x, 0) / j.length : null,
        max: j.length ? Math.max(...j) : null,
        autre: cout,
        autre2: l.length ? Math.round(cout / l.length) : null,
      });
    });
  });
  return out;
}

/** Dispositifs de RVI présents sur le périmètre, dans l'ordre alphabétique. */
export const dispositifsDe = (emps: Employee[]) => [...new Set(emps.map((e) => dispRVI(e.nni)).filter(Boolean))].sort();
