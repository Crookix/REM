import type { Grid, Plage } from './types';

/**
 * Référentiel de l'année, repris de l'onglet « Data » de l'outil Excel Reconnaissance (fichier Paramètre).
 * Spec 003 : les valeurs du fichier font foi ; import annuel du fichier et saisie à l'écran par l'administrateur et les RH.
 */
export interface Dispositif {
  /** Taux réglementaire, en % (sert de taux d'enveloppe). */
  taux: number;
  /** Taux maximum, en % : une prime au-delà est refusée. */
  max: number;
  /** Rubrique de paie de l'export EVIC. */
  rub: string;
  /** Enveloppe de la prime : RVI (dispositifs de RVI) ou PVPA. Absente : PVPA pour la PvPA, RVI sinon. */
  env?: 'rvi' | 'pvpa';
  /** Prime créée par les RH (absente du fichier Paramètre). */
  rh?: boolean;
}
/** Enveloppe d'une prime du catalogue. */
export const envPrime = (d: string, x?: Dispositif): 'rvi' | 'pvpa' => x?.env || (d === PVPA ? 'pvpa' : 'rvi');
/** Libellé d'une prime : la PvPA s'affiche « PVPA ». */
export const libPrime = (d: string) => (d === PVPA ? 'PVPA' : d);
export interface TrancheAge {
  /** Âge à partir duquel la tranche commence. */
  min: number;
  code: string;
  lib: string;
}
/** Statistiques du salaire fixe annuel d'un échantillon (table « Intercomparaison » de l'outil Excel). */
export interface IntercoStat {
  /** Effectif de l'échantillon. */
  n: number;
  d1: number;
  q1: number;
  med: number;
  q3: number;
  d9: number;
}
export interface Referentiel {
  /** Année du SNB de base. */
  annee: number;
  /** Salaire national de base (SNB) de l'année, en euros. */
  snb: number;
  /** Coefficient par NR (ex. 232,2 pour le NR 30). */
  coeffNR: Record<number, number>;
  /** Coefficient par échelon (1 à 12). */
  coeffEch: Record<number, number>;
  /** NR mini et maxi de chaque GF. */
  nrGF: Record<number, { min: number; max: number }>;
  /** Taux réglementaire, taux maximum et rubrique de paie par dispositif de prime (RPC, RPEM… et PvPA). */
  disp: Record<string, Dispositif>;
  /** Pas NR moyen, en % (affiché aux RH). */
  pasNR: number;
  /** Plafond bas salaire, en euros par an (0 : non renseigné). */
  basSalaire: number;
  ages: TrancheAge[];
  /** CSP par code d'unité, pour l'exécution-maîtrise et pour les cadres. Jamais dans le code : par import seulement. */
  csp?: { em: Record<string, string>; cadre: Record<string, string> };
  /** Motifs d'anomalie proposés aux RH. */
  motifs: string[];
  /**
   * Intercomparaison des salaires (niveau EDF SA) par clé à deux lettres : plage M3E (A à I, J sans plage,
   * K à O macro-emplois ICH) puis tranche d'âge (A à K, Z tout âge). Par import seulement.
   */
  interco?: Record<string, IntercoStat>;
  /** Macro-emploi ICH (code K à O) par libellé d'emploi normalisé. Par import seulement. */
  ich?: Record<string, string>;
  /** Liens des tutoriels, affichés dans l'Aide de la version d'entreprise. Par import seulement. */
  tutos?: { lib: string; url: string }[];
  /** Dernier fichier importé. */
  src?: { file: string; at: string };
}

/** Majoration résidentielle par défaut : 25 % (celle de la grille IEG). */
export const MAJ0 = 0.25;
/** Échelons de la grille affichée et de la paie (4 à 12). */
const ECH_GRILLE = [4, 5, 6, 7, 8, 9, 10, 11, 12];

const NR0: [number, number][] = [
  [30, 232.2], [35, 236.5], [40, 240.9], [45, 245.5], [50, 250.1], [55, 254.7], [60, 259.4], [65, 264.4],
  [70, 269.7], [75, 274.6], [80, 279.3], [85, 285.5], [90, 291.7], [95, 297.9], [100, 304.3], [105, 311.1],
  [110, 318.1], [115, 325.7], [120, 334.4], [125, 342.5], [130, 350.6], [135, 359.0], [140, 367.6], [145, 376.5],
  [150, 385.5], [155, 394.5], [160, 405.2], [165, 414.7], [170, 424.6], [175, 434.8], [180, 445.3], [185, 455.9],
  [190, 466.9], [195, 478.1], [200, 489.6], [205, 501.5], [210, 513.9], [215, 526.5], [220, 539.4], [225, 552.9],
  [230, 566.5], [235, 580.6], [240, 598.5], [245, 613.2], [250, 628.3], [255, 643.9], [260, 659.8], [265, 676.2],
  [270, 692.9], [275, 709.9], [280, 727.5], [285, 744.0], [290, 760.7], [295, 777.6], [300, 794.9], [305, 812.6],
  [310, 830.7], [315, 849.3], [320, 868.5], [325, 887.4], [330, 906.7], [340, 929.0], [350, 949.6], [355, 971.4],
  [360, 993.8], [365, 1016.7], [370, 1040.0],
];
const ECH0: [number, number][] = [
  [1, 1.09], [2, 1.09], [3, 1.09], [4, 1.09], [5, 1.12], [6, 1.15], [7, 1.18], [8, 1.22], [9, 1.26], [10, 1.3],
  [11, 1.315], [12, 1.33],
];
const GF0: [number, number, number][] = [
  [2, 30, 160], [3, 30, 160], [4, 40, 160], [5, 50, 160], [6, 60, 160], [7, 60, 240], [8, 80, 240], [9, 100, 240],
  [10, 120, 240], [11, 140, 240], [12, 160, 370], [13, 180, 370], [14, 200, 370], [15, 220, 370], [16, 240, 370],
  [17, 260, 370], [18, 280, 370], [19, 300, 370],
];
const AGES0: TrancheAge[] = [
  { min: 0, code: 'A', lib: 'Moins de 20 ans' },
  { min: 20, code: 'B', lib: '20 à 24 ans' },
  { min: 25, code: 'C', lib: '25 à 29 ans' },
  { min: 30, code: 'D', lib: '30 à 34 ans' },
  { min: 35, code: 'E', lib: '35 à 39 ans' },
  { min: 40, code: 'F', lib: '40 à 44 ans' },
  { min: 45, code: 'G', lib: '45 à 49 ans' },
  { min: 50, code: 'H', lib: '50 à 54 ans' },
  { min: 55, code: 'I', lib: '55 à 59 ans' },
  { min: 60, code: 'J', lib: '60 à 64 ans' },
  { min: 65, code: 'K', lib: '65 ans et plus' },
];
export const MOTIFS0 = [
  'Formule écrasée',
  'Anomalie',
  'Champ manquant',
  'Salarié avec une RVI en tant que détaché',
  'Salarié ayant changé de dispositif RVI dans l’année',
  'Non statutaire',
  'Long malade',
  'Non éligible / À ne pas renseigner',
  'Butée de plage',
  'Congé maternité',
  'Salarié parti/blanchi',
  'Bas salaire',
];

/** Référentiel par défaut : onglet Data de l'outil Reconnaissance 2026 (SNB 543,18 €), sans table des CSP ni lien. */
export function ref0(): Referentiel {
  return {
    annee: 2026,
    snb: 543.18,
    coeffNR: Object.fromEntries(NR0),
    coeffEch: Object.fromEntries(ECH0),
    nrGF: Object.fromEntries(GF0.map(([g, min, max]) => [g, { min, max }])),
    disp: {
      RPC: { taux: 8, max: 15, rub: '312' },
      RPM: { taux: 6, max: 15, rub: '312' },
      RPEM: { taux: 2.5, max: 6, rub: '92' },
      PAC: { taux: 4, max: 15, rub: '460' },
      PC2A: { taux: 5, max: 15, rub: '460' },
      ICH: { taux: 10, max: 15, rub: '583' },
      PvPA: { taux: 1, max: 2.5, rub: '34F' },
    },
    pasNR: 2.3,
    basSalaire: 0,
    ages: AGES0.map((a) => ({ ...a })),
    motifs: [...MOTIFS0],
  };
}
/** Clé du dispositif PVPA dans le référentiel. */
export const PVPA = 'PvPA';

/**
 * Barème mensuel (majoration résidentielle de 25 %) : SNB × coefficient du NR ÷ 100 × coefficient de l'échelon × 1,25,
 * arrondi au centime, pour les échelons 4 à 12 (RG-133).
 */
export function gridFromRef(r: Pick<Referentiel, 'snb' | 'coeffNR' | 'coeffEch'>): Grid {
  const g: Grid = {};
  Object.entries(r.coeffNR).forEach(([nr, c]) => {
    g[+nr] = ECH_GRILLE.map((e) => Math.round(r.snb * (c / 100) * (r.coeffEch[e] ?? 1) * (1 + MAJ0) * 100) / 100);
  });
  return g;
}

/**
 * Majoration résidentielle lue dans l'extraction : une fraction (0,25), un pourcentage (25 ou « 25 % »).
 * Un autre nombre (un montant en euros, par exemple) est ignoré : on garde 25 %.
 */
export function lireMajoration(v: unknown): number | null {
  if (v == null || v === '') return null;
  const x = typeof v === 'number' ? v : parseFloat(String(v).replace(/[\s%]/g, '').replace(',', '.'));
  if (!isFinite(x) || x < 0) return null;
  if (x <= 1) return x;
  if (x <= 100) return x / 100;
  return null;
}

/** Tranche d'âge d'un âge (RG-137). */
export function trancheOf(ages: TrancheAge[], age: number | null | undefined): TrancheAge | null {
  if (age == null || !isFinite(age)) return null;
  const l = [...ages].sort((a, b) => a.min - b.min).filter((t) => age >= t.min);
  return l[l.length - 1] || null;
}

/* ---------- lecture du fichier Paramètre ---------- */

type Cell = string | number | boolean | null | undefined;
const norm = (v: Cell) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
const numOf = (v: Cell): number | null => {
  if (v == null || v === '') return null;
  const x = typeof v === 'number' ? v : parseFloat(String(v).replace(/\s|\u00a0|€|%/g, '').replace(',', '.'));
  return isFinite(x) ? x : null;
};
/** Un taux lu en fraction (0,08) ou en pourcentage (8) : rendu en %. */
const pctOf = (v: Cell): number | null => {
  const x = numOf(v);
  if (x == null) return null;
  return x <= 1 ? Math.round(x * 100000) / 1000 : x;
};

/** Ce que le fichier a permis de lire : chaque partie absente reste à sa valeur actuelle. */
export type LectureParametres = Partial<Omit<Referentiel, 'src'>> & { plages?: Plage[] };
export interface ResultatLecture {
  ref: LectureParametres;
  /** Parties reconnues, et parties introuvables (laissées telles quelles). */
  lus: string[];
  manquants: string[];
}

/** Pour chaque partie du fichier Paramètre, les en-têtes qui permettent de la repérer (messages d'erreur). */
export const ENTETES_PARAMETRES: Record<string, string> = {
  'SNB et année': '« Année » et « SNB aaaa »',
  'Coefficients par NR': '« NR » … « Coeff_NR »',
  'Coefficients par échelon': '« Echelon » « Coeff_Ech »',
  'NR mini et maxi par GF': '« GF » « NR mini » « NR maxi »',
  'Taux de RVI et de PVPA': '« Dispositif RVI » « Taux règlementaire » « Taux max » « Rubrique de Paie »',
  'Plages M3E': '« Plage M3E » « Plage GF » « Butée M3E »',
  'Pas NR moyen': '« Pas_NR_moyen »',
  'Plafond bas salaire': '« Plafond Bas Salaire »',
  'Tranches d’âge': '« Âge » « Tranche d’âge » « Code »',
  'Unités et CSP': '« Unité (code) » « Unité (libellé) » « CSP EM » ou « CSP Cadre »',
  'Motifs d’anomalie': 'une colonne contenant « Champ manquant »',
  'Liens des tutoriels': '« Lien tuto … » suivi d’un lien https',
  Intercomparaison: '« Code » « Nb » « D1 » « Q1 » « Med » « Q3 » « D9 » (onglet Graphiques)',
  'Macro-emplois ICH': '« Libellé Emploi » « Macro-emploi ICH MOA » « CODE »',
};

/** « Partie (en-têtes attendus : …) », pour dire à l'utilisateur ce qui manque dans son fichier. */
export const partieAttendue = (lib: string) =>
  ENTETES_PARAMETRES[lib] ? `${lib} (en-têtes attendus : ${ENTETES_PARAMETRES[lib]})` : lib;

/**
 * Lit l'onglet Data d'un fichier Paramètre. Les tableaux sont repérés par leurs en-têtes, pas par leur position.
 * Renvoie null si aucun tableau n'est reconnu.
 */
export function lireParametres(rows: Cell[][]): ResultatLecture | null {
  const at = (r: number, c: number): Cell => rows[r]?.[c];
  const find = (...heads: string[]): [number, number] | null => {
    const h = heads.map(norm);
    for (let r = 0; r < rows.length; r++)
      for (let c = 0; c < (rows[r]?.length || 0); c++)
        if (norm(at(r, c)) === h[0] && h.every((x, i) => norm(at(r, c + i)) === x)) return [r, c];
    return null;
  };
  /** Lignes sous un en-tête, jusqu'à la première dont la première cellule est vide. */
  const below = (p: [number, number], n: number): Cell[][] => {
    const out: Cell[][] = [];
    for (let r = p[0] + 1; r < rows.length; r++) {
      const v = at(r, p[1]);
      if (v == null || v === '') break;
      out.push(Array.from({ length: n }, (_, i) => at(r, p[1] + i)));
    }
    return out;
  };
  const ref: LectureParametres = {},
    lus: string[] = [],
    manquants: string[] = [];
  const part = (lib: string, ok: boolean) => (ok ? lus : manquants).push(lib);

  // année et SNB : « Année » puis la valeur dessous ; « SNB aaaa » (deux colonnes : année précédente, année)
  const pa = find('Année');
  const an = pa ? numOf(at(pa[0] + 1, pa[1])) : null;
  let snb: number | null = null;
  for (let r = 0; r < rows.length && snb == null; r++)
    for (let c = 0; c < (rows[r]?.length || 0); c++) {
      const m = String(at(r, c) ?? '').match(/^\s*SNB\s+(\d{4})\s*$/i);
      if (m && (!an || +m[1] === an)) {
        snb = numOf(at(r + 1, c));
        if (an == null) ref.annee = +m[1];
      }
    }
  if (an) ref.annee = an;
  if (snb) ref.snb = snb;
  part('SNB et année', !!snb);

  const pn = find('NR', '1', '2', '3', '4', '5', '6', 'N°', 'Coeff_NR') || find('NR');
  const pc = find('Coeff_NR');
  if (pn && pc && pc[0] === pn[0]) {
    const l = below(pn, pc[1] - pn[1] + 1)
      .map((x) => [numOf(x[0]), numOf(x[x.length - 1])] as const)
      .filter(([nr, c]) => nr != null && c != null && c > 0);
    if (l.length) ref.coeffNR = Object.fromEntries(l as [number, number][]);
  }
  part('Coefficients par NR', !!ref.coeffNR);

  const pe = find('Echelon', 'Coeff_Ech');
  if (pe) {
    const l = below(pe, 2)
      .map((x) => [numOf(x[0]), numOf(x[1])] as const)
      .filter(([e, c]) => e != null && c != null);
    if (l.length) ref.coeffEch = Object.fromEntries(l as [number, number][]);
  }
  part('Coefficients par échelon', !!ref.coeffEch);

  const pg = find('GF', 'NR mini', 'NR maxi');
  if (pg) {
    const l = below(pg, 3).filter((x) => numOf(x[0]) != null && numOf(x[1]) != null && numOf(x[2]) != null);
    if (l.length) ref.nrGF = Object.fromEntries(l.map((x) => [numOf(x[0])!, { min: numOf(x[1])!, max: numOf(x[2])! }]));
  }
  part('NR mini et maxi par GF', !!ref.nrGF);

  const pd = find('Dispositif RVI', 'Taux règlementaire', 'Taux max', 'Rubrique de Paie');
  if (pd) {
    const l = below(pd, 4).filter((x) => String(x[0] ?? '').trim() && pctOf(x[1]) != null);
    if (l.length)
      ref.disp = Object.fromEntries(
        l.map((x) => [
          String(x[0]).trim(),
          { taux: pctOf(x[1])!, max: pctOf(x[2]) ?? pctOf(x[1])!, rub: String(x[3] ?? '').trim() },
        ]),
      );
  }
  part('Taux de RVI et de PVPA', !!ref.disp);

  const pl = find('Plage M3E', 'Plage GF', 'Butée M3E');
  if (pl) {
    const l = below(pl, 3)
      .map((x) => ({ m3e: String(x[0]).trim().toUpperCase(), g: String(x[1] ?? '').match(/(\d+)\D+(\d+)/) }))
      .filter((x) => /^[A-I]$/.test(x.m3e) && x.g);
    if (l.length) ref.plages = l.map((x) => ({ m3e: x.m3e, min: +x.g![1], max: +x.g![2] }));
  }
  part('Plages M3E', !!ref.plages);

  const pp = find('Pas_NR_moyen');
  const pas = pp ? pctOf(at(pp[0] + 1, pp[1])) : null;
  if (pas != null) ref.pasNR = pas;
  part('Pas NR moyen', pas != null);

  const pb = find('Plafond Bas Salaire');
  if (pb) ref.basSalaire = numOf(at(pb[0] + 1, pb[1])) || 0;
  part('Plafond bas salaire', !!pb);

  const pt = find('Âge', "Tranche d'âge", 'Code');
  if (pt) {
    const l = below(pt, 3).filter((x) => numOf(x[0]) != null && String(x[2] ?? '').trim());
    const ages: TrancheAge[] = [];
    l.forEach((x) => {
      const code = String(x[2]).trim();
      if (!ages.some((a) => a.code === code))
        ages.push({ min: ages.length ? numOf(x[0])! : 0, code, lib: libAge(String(x[1] ?? code)) });
    });
    if (ages.length) ref.ages = ages;
  }
  part('Tranches d’âge', !!ref.ages);

  const csp = (head: string) => {
    const p = find('Unité (code)', 'Unité (libellé)', head);
    if (!p) return null;
    const l = below(p, 3).filter((x) => String(x[0] ?? '').trim() && String(x[2] ?? '').trim());
    return l.length ? Object.fromEntries(l.map((x) => [String(x[0]).trim().toUpperCase(), String(x[2]).trim()])) : null;
  };
  const em = csp('CSP EM'),
    cadre = csp('CSP Cadre');
  if (em || cadre) ref.csp = { em: em || {}, cadre: cadre || {} };
  part('Unités et CSP', !!ref.csp);

  // motifs d'anomalie : la colonne qui contient « Champ manquant », jusqu'à deux cellules vides de suite
  const pm = find('Champ manquant');
  if (pm) {
    let r = pm[0];
    while (r > 0 && (String(at(r - 1, pm[1]) ?? '').trim() || String(at(r - 2, pm[1]) ?? '').trim())) r--;
    const motifs: string[] = [];
    for (let vides = 0; r < rows.length && vides < 2; r++) {
      const t = String(at(r, pm[1]) ?? '').trim();
      if (!t) vides++;
      else if (/^motifs?\b/i.test(t)) vides = 0; // en-tête éventuel de la liste
      else {
        vides = 0;
        motifs.push(t.replace(/A ne pas/, 'À ne pas').replace(/'/g, '’'));
      }
    }
    if (motifs.length) ref.motifs = motifs;
  }
  part('Motifs d’anomalie', !!ref.motifs);

  const tutos: { lib: string; url: string }[] = [];
  rows.forEach((row) =>
    row?.forEach((v, c) => {
      const m = String(v ?? '').match(/^\s*Lien tuto\s+(.+?)\s*$/i);
      const url = String(row[c + 1] ?? '').trim();
      if (m && /^https:\/\//i.test(url)) tutos.push({ lib: `Tutoriel ${m[1]}`, url });
    }),
  );
  if (tutos.length) ref.tutos = tutos;
  part('Liens des tutoriels', tutos.length > 0);

  const pi = find('Code', 'Nb', 'D1', 'Q1', 'Med', 'Q3', 'D9');
  if (pi) {
    const l = below(pi, 7).filter((x) => /^[A-O][A-KZ]$/.test(String(x[0] ?? '').trim().toUpperCase()) && x.slice(1).every((v) => numOf(v) != null));
    if (l.length)
      ref.interco = Object.fromEntries(
        l.map((x) => {
          const [n, d1, q1, med, q3, d9] = x.slice(1).map((v) => numOf(v)!);
          return [String(x[0]).trim().toUpperCase(), { n, d1, q1, med, q3, d9 }];
        }),
      );
  }
  part('Intercomparaison', !!ref.interco);

  const pich = find('Libellé Emploi', 'Macro-emploi ICH MOA', 'CODE');
  if (pich) {
    const l = below(pich, 3).filter((x) => String(x[0] ?? '').trim() && /^[K-O]$/.test(String(x[2] ?? '').trim().toUpperCase()));
    if (l.length) ref.ich = Object.fromEntries(l.map((x) => [normEmploi(x[0]), String(x[2]).trim().toUpperCase()]));
  }
  part('Macro-emplois ICH', !!ref.ich);

  return lus.length > 1 || ref.coeffNR || ref.disp || ref.interco ? { ref, lus, manquants } : null;
}

/** Libellé d'emploi comparable : sans accents, majuscules, espaces simples (« Ingénieur chercheur » = « INGENIEUR CHERCHEUR »). */
export const normEmploi = (v: unknown) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();

/** « >=20 ans < 25 ans » devient « 20 à 24 ans ». */
function libAge(t: string): string {
  const a = t.match(/>=\s*(\d+)\s*ans?\s*<\s*(\d+)/);
  if (a) return `${a[1]} à ${+a[2] - 1} ans`;
  const b = t.match(/<\s*(\d+)/);
  if (b) return `Moins de ${b[1]} ans`;
  const c = t.match(/>=\s*(\d+)/);
  if (c) return `${c[1]} ans et plus`;
  return t.trim();
}
