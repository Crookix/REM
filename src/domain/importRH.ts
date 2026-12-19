import { ANNEE_DONNEES } from './calendar';
import { codeDataPropre } from './codeData';
import { nrm } from './format';
import { lireMajoration } from './referentiel';
import type { ImportedEmployee, ManagerImport, ResponsableImport } from './types';

/**
 * Lecture de l'extraction « Outil Reconnaissance » (onglet Feuil1, 68 colonnes).
 * Obligatoires : « Nom-Prénom - NNI », GF, NR. Les autres colonnes sont lues si présentes.
 * Tout se passe dans le navigateur : rien n'est envoyé à un serveur.
 */
export const XCOL: Record<string, string[]> = {
  nom: ['Nom - Prénom', 'Nom Prénom', 'Nom'],
  nomnni: ['Nom-Prénom - NNI', 'NNI'],
  mgr: ['Manager-NNI', 'Manager'],
  emploi: ['Emploi', 'Poste'],
  metier: ['Métier'],
  m3e: ['Position M3E'],
  college: ['Collège'],
  gf: ['GF'],
  nr: ['NR'],
  masse: ['Masse salariale annuelle réelle', 'Fixe annuel brut (13 mois)'],
  abs: ["Date et motif d'absences sur l'année"],
  rvid: ['Dispositif de RVI'],
  rvit: ['Taux Réel de RVI A-1'],
  rvitm: ['Taux Modulé de RVI A-1', 'Taux modulé de RVI A-1'],
  txind: ['Taux individuel'],
  rvim: ['Montant Réel de RVI A-1'],
  pvt: ['Taux PVPA A-1'],
  pvm: ['Montant PVPA A-1'],
  msrvi: ['Masse salariale RVI'],
  mspv: ['Masse salariale PVPA'],
  com: ['Commentaire 1'],
  com2: ['Commentaire 2'],
  dsnDeb: ['Date de début DSN'],
  dsnFin: ['Date de fin DSN'],
  dcsp: ['Date de CSP'],
  unite: ['Unité (Libellé)'],
  dumCode: ['DUM (Code)'],
  sdumCode: ['SDUM (Code)'],
  fsdumCode: ['FSDUM (Code)'],
  dum: ['DUM (Libellé)'],
  sdum: ['SDUM (Libellé)'],
  fsdum: ['FSDUM (Libellé)'],
  teamLabel: ['Équipe (Libellé)', 'Equipe (Libellé)', 'Équipe', 'Equipe'],
  sexe: ['Sexe'],
  age: ['Âge'],
  ech: ['Echelon', 'Échelon'],
  echNext: ['Date du prochain échelon', 'Date prochain échelon', 'Date de passage au prochain échelon'],
  last: ['Date du dernier NR'],
  coeff: ['Coeff temps de travail'],
  fj: ['Forfait jours', 'Forfait jour', 'Salarié au forfait jours', 'Régime de temps de travail', 'Modalité de temps de travail', 'Organisation du temps de travail', 'Type de temps de travail'],
  ancgf: ['Ancienneté dans le GF'],
  nsb: ['Montant du salaire de base non statutaire'],
  ancnr: ['Ancienneté dans le NR'],
  maj: ['Majoration résidentielle'],
  uniteCode: ['Unité (Code)'],
  lmal: ['Date de début de longue maladie'],
  code: ['Codification DATA', 'Code DATA'],
};

type Cell = string | number | boolean | null | undefined;

/**
 * Forfait jours lu dans l'extraction : « Oui », « X », « Forfait jours », « FJ » valent forfait ; « Non »,
 * « Horaire », « 35 h », « Hors forfait » valent hors forfait. Vide ou illisible : null (le collège décide).
 */
export const xforfait = (v: Cell): boolean | null => {
  if (v == null || v === '') return null;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v === 1 ? true : v === 0 ? false : null;
  const t = String(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  if (/hors|non|^n$|horaire|heure|\d+ ?h|^0$/.test(t)) return false;
  if (/forfait|^oui$|^o$|^x$|^fj$|^1$|jour/.test(t)) return true;
  return null;
};

/** Année d'une date Excel (numéro de série) ou d'un texte contenant une année. */
export const xyear = (v: Cell): number | null => {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return new Date(Date.UTC(1899, 11, 30) + v * 864e5).getUTCFullYear();
  const m = String(v).match(/(19|20)\d{2}/);
  return m ? +m[0] : null;
};

/** Date d'une cellule (numéro de série Excel, jj/mm/aaaa ou aaaa-mm-jj), au format aaaa-mm-jj. */
export const xdate = (v: Cell | Date): string | null => {
  if (v == null || v === '') return null;
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  if (v instanceof Date) return isNaN(v.getTime()) ? null : iso(new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate())));
  if (typeof v === 'number') return v > 3000 ? iso(new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5)) : null;
  const t = String(v).trim();
  const f = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (f) return iso(new Date(Date.UTC(+f[3], +f[2] - 1, +f[1])));
  const i = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return i ? `${i[1]}-${i[2]}-${i[3]}` : null;
};

/** Ancienneté en années : années, mois, date ou « X ans Y mois ». */
export const xanc = (v: Cell): number | null => {
  if (v == null || v === '') return null;
  if (typeof v === 'number') {
    if (v > 3000) return Math.max(0, (Date.UTC(ANNEE_DONNEES, 11, 31) / 864e5 + 25569 - v) / 365.25);
    return v > 60 ? v / 12 : v;
  }
  const t = String(v).toLowerCase().replace(',', '.');
  const a = t.match(/(\d+(?:\.\d+)?)\s*an/),
    m = t.match(/(\d+)\s*mois/);
  if (a || m) return (a ? +a[1] : 0) + (m ? +m[1] / 12 : 0);
  const d = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (d)
    return Math.max(0, (Date.UTC(ANNEE_DONNEES, 11, 31) - Date.UTC(+d[3], +d[2] - 1, +d[1])) / 864e5 / 365.25);
  const x = parseFloat(t);
  return isNaN(x) ? null : x > 60 ? x / 12 : x;
};

/** Nombre lu dans une cellule (espaces, €, virgule tolérés). */
export const xnum = (v: Cell): number | null => {
  if (v == null || v === '') return null;
  const x =
    typeof v === 'number' ? v : parseFloat(String(v).replace(/\s| |€/g, '').replace(',', '.'));
  return isNaN(x) ? null : x;
};

/** « DUPONT - Jean » devient « Jean Dupont ». */
export const pretty = (n: unknown) => {
  const t = String(n || '').trim();
  // « NOM - Prénom » : seul un tiret entouré d'espaces sépare ; « JEAN-BAPTISTE » reste un prénom composé
  const m = t.match(/^(.+?)\s+-\s+(.+)$/);
  const raw = m ? m[2] + ' ' + m[1] : t;
  return raw.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_a, b: string, c: string) => b + c.toUpperCase());
};

export interface ParseResult {
  emps: ImportedEmployee[];
  pb: string[];
  skipped: number;
  miss: string[];
  found: number;
  /** Onglet « Organisation » : responsables de l'unité, des directions et des services. */
  resp?: ResponsableImport[];
  /** Onglet des managers (NNI, nom, emploi, rattachement) : rôles déduits de l'emploi. */
  mgrs?: ManagerImport[];
}

/**
 * Onglet des managers : colonnes « NNI », « Nom », « Prénom », « Emploi (libellé) », « DUM (libellé) »,
 * « SDUM (libellé) », « FSDUM (libellé) » et leurs codes. Renvoie null sans « NNI » ni « Emploi (libellé) ».
 */
export function parseManagerSheet(rows: Cell[][]): ManagerImport[] | null {
  const hi = rows.findIndex((r, i) => i < 15 && r.some((c) => nrm(c) === 'nni') && r.some((c) => nrm(c) === 'emploilibelle'));
  if (hi < 0) return null;
  const h = rows[hi].map(nrm), col = (...k: string[]) => h.findIndex((x) => k.includes(x));
  const c = {
    nni: col('nni'), nom: col('nom'), prenom: col('prenom'), emploi: col('emploilibelle'),
    dum: col('dumlibelle'), dumCode: col('dumcode'), sdum: col('sdumlibelle'), sdumCode: col('sdumcode'), fsdum: col('fsdumlibelle'),
  };
  const out: ManagerImport[] = [];
  rows.slice(hi + 1).forEach((r, k) => {
    const txt = (i: number) => (i < 0 || r[i] == null ? '' : String(r[i]).trim());
    const nni = txt(c.nni).toUpperCase();
    if (!nni) return;
    out.push({
      ligne: hi + k + 2, nni, nom: pretty([txt(c.nom), txt(c.prenom)].filter(Boolean).join(' ')), emploi: txt(c.emploi),
      dum: txt(c.dum), dumCode: txt(c.dumCode), sdum: txt(c.sdum), sdumCode: txt(c.sdumCode), fsdum: txt(c.fsdum),
    });
  });
  return out;
}

/**
 * Onglet « Organisation » : une ligne par responsable, colonnes « Périmètre » et « NNI », « Nom » facultatif.
 * Renvoie null si l'onglet n'a pas ces en-têtes dans ses 15 premières lignes.
 */
export function parseOrgSheet(rows: Cell[][]): ResponsableImport[] | null {
  const hi = rows.findIndex((r, i) => i < 15 && r.some((c) => nrm(c) === 'perimetre') && r.some((c) => nrm(c) === 'nni'));
  if (hi < 0) return null;
  const h = rows[hi].map(nrm), col = (k: string) => h.indexOf(k);
  const ip = col('perimetre'), ii = col('nni'), io = h.findIndex((x) => x === 'nom' || x === 'nomprenom');
  const out: ResponsableImport[] = [];
  rows.slice(hi + 1).forEach((r, k) => {
    const txt = (i: number) => (i < 0 || r[i] == null ? '' : String(r[i]).trim());
    const perim = txt(ip), nni = txt(ii).toUpperCase(), nom = txt(io);
    if (perim || nni) out.push({ ligne: hi + k + 2, perim, nni, nom });
  });
  return out;
}

/**
 * Analyse les lignes d'un onglet. Renvoie null si aucun en-tête NNI n'est trouvé
 * dans les 15 premières lignes.
 */
export function parseSheet(rows: Cell[][], inGrid: (nr: number) => boolean): ParseResult | null {
  const hi = rows.findIndex(
    (r, i) =>
      i < 15 &&
      r.some((c) => nrm(c) === 'nrprenomnni' || nrm(c) === 'nomprenomnni' || nrm(c) === 'nni'),
  );
  if (hi < 0) return null;
  const H = rows[hi].map(nrm),
    ix: Record<string, number> = {};
  for (const k in XCOL) {
    const i = XCOL[k]
      .map(nrm)
      .map((h) => H.indexOf(h))
      .find((i) => i >= 0);
    ix[k] = i === undefined ? -1 : i;
  }
  const g = (r: Cell[], k: string): Cell => (ix[k] >= 0 ? r[ix[k]] : null);
  const s = (r: Cell[], k: string) => String(g(r, k) || '').trim();
  const emps: ImportedEmployee[] = [],
    pb: string[] = [],
    seen = new Set<string>();
  let skipped = 0;
  rows.slice(hi + 1).forEach((r, i) => {
    if (!r || !r.some((c) => c !== null && c !== '')) return;
    const raw = String(g(r, 'nomnni') ?? '').trim();
    const mm = raw.match(/[A-Z]\d{5}/i);
    const nni = mm ? mm[0].toUpperCase() : raw.slice(0, 8).trim().toUpperCase();
    if (!nni) {
      skipped++;
      return;
    }
    const line = hi + i + 2;
    if (seen.has(nni)) {
      pb.push(`Ligne ${line} : NNI ${nni} en double, ligne ignorée.`);
      return;
    }
    seen.add(nni);
    const gf = xnum(g(r, 'gf')),
      nr = xnum(g(r, 'nr')),
      nsb = xnum(g(r, 'nsb'));
    const isNS = gf == null && nr == null && !!(nsb || xnum(g(r, 'masse')));
    if (!isNS && (gf == null || nr == null)) {
      pb.push(`Ligne ${line} : ${nni} sans GF ou NR ni salaire non statutaire, ligne ignorée.`);
      return;
    }
    if (!isNS && !inGrid(nr!)) pb.push(`Ligne ${line} : NR ${nr} absent de la grille, montant interpolé.`);
    const nom = g(r, 'nom') || raw.replace(/[-\s]*[A-Z]\d{5}.*/i, '');
    emps.push({
      nni,
      nom: pretty(nom) || nni,
      poste: s(r, 'emploi') || 'Poste non renseigné',
      mgrRaw: s(r, 'mgr'),
      sdum: s(r, 'sdum'),
      fsdum: s(r, 'fsdum'),
      teamLabel: s(r, 'teamLabel'),
      dum: s(r, 'dum'),
      dumCode: s(r, 'dumCode'),
      sdumCode: s(r, 'sdumCode'),
      fsdumCode: s(r, 'fsdumCode'),
      unite: s(r, 'unite'),
      gf: isNS ? 0 : Math.round(gf!),
      nr: isNS ? 0 : Math.round(nr!),
      ns: isNS,
      masse: xnum(g(r, 'masse')) || (isNS ? nsb : null) || null,
      ech0: xnum(g(r, 'ech')),
      echNext: isNS ? null : xdate(g(r, 'echNext')),
      age: xnum(g(r, 'age')),
      coeff: xnum(g(r, 'coeff')) || 1,
      ancgf: xanc(g(r, 'ancgf')),
      ancnr: xanc(g(r, 'ancnr')),
      last: xyear(g(r, 'last')) || 2020,
      m3e: s(r, 'm3e'),
      college: s(r, 'college'),
      fj: xforfait(g(r, 'fj')),
      rvid: s(r, 'rvid'),
      rvit: xnum(g(r, 'rvit')),
      rvitm: xnum(g(r, 'rvitm')),
      txind: xnum(g(r, 'txind')),
      rvim: xnum(g(r, 'rvim')),
      pvt: xnum(g(r, 'pvt')),
      pvm: xnum(g(r, 'pvm')),
      msrvi: xnum(g(r, 'msrvi')),
      mspv: xnum(g(r, 'mspv')),
      com: s(r, 'com'),
      com2: s(r, 'com2'),
      dsnDeb: xdate(g(r, 'dsnDeb')),
      dsnFin: xdate(g(r, 'dsnFin')),
      dcsp: xdate(g(r, 'dcsp')),
      abs: s(r, 'abs'),
      sexe: s(r, 'sexe'),
      maj: lireMajoration(g(r, 'maj')),
      uniteCode: s(r, 'uniteCode').toUpperCase(),
      lmal: xdate(g(r, 'lmal')),
      dnr: xdate(g(r, 'last')),
      ...(codeDataPropre(g(r, 'code')) ? { code: codeDataPropre(g(r, 'code')) } : {}),
    });
  });
  const miss = ['nomnni', 'gf', 'nr'].filter((k) => ix[k] < 0).map((k) => XCOL[k][0]);
  return { emps, pb, skipped, miss, found: Object.keys(ix).filter((k) => ix[k] >= 0).length };
}

/** Refuse un fichier vide ou d'un format non pris en charge, avant toute lecture. */
export function formatRefuse(nom: string, taille: number, formats: string[]): string | null {
  if (!taille) return 'Le fichier est vide (0 octet) : vérifiez qu’il a bien été enregistré, puis réessayez.';
  const ext = nom.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? '';
  if (!formats.includes(ext))
    return `Format non pris en charge (${ext || 'fichier sans extension'}) : choisissez un fichier ${formats.join(', ')}.`;
  return null;
}

/** Explique pourquoi un classeur n'a pas pu être ouvert, d'après l'erreur du lecteur Excel. */
export function raisonIllisible(e: unknown): string {
  const m = String((e as Error)?.message ?? e ?? '').trim();
  if (/password|encrypt/i.test(m))
    return 'Fichier protégé (mot de passe ou étiquette de confidentialité) : enregistrez une copie sans protection, puis importez cette copie.';
  const detail = m ? ` Détail technique : ${m}.` : '';
  if (/compress|zip|corrupt|crc|central directory|signature|unexpected end/i.test(m))
    return `Fichier abîmé ou incomplet : ouvrez-le dans Excel, enregistrez-le de nouveau, puis importez cette copie.${detail}`;
  return `Ce fichier n’a pas pu être lu comme un classeur Excel : vérifiez qu’il s’ouvre dans Excel, puis enregistrez-le en .xlsx.${detail}`;
}

export type SheetReader = (buf: ArrayBuffer) => Promise<{ name: string; rows: Cell[][] }[]>;

/** Lecteur Excel par défaut : SheetJS, chargé à la demande pour alléger la page. */
export const readWorkbook: SheetReader = async (buf) => {
  const X = await import('xlsx');
  const wb = X.read(buf, { type: 'array' });
  return wb.SheetNames.map((name) => ({
    name,
    rows: X.utils.sheet_to_json<Cell[]>(wb.Sheets[name], { header: 1, raw: true, defval: null }),
  }));
};

export type ImportOutcome =
  | { ok: true; sheet: string; result: ParseResult }
  | { ok: false; message: string };

/** Choisit l'onglet qui donne le plus de salariés et vérifie les colonnes obligatoires. */
export async function analyseFile(
  buf: ArrayBuffer,
  inGrid: (nr: number) => boolean,
  read: SheetReader = readWorkbook,
): Promise<ImportOutcome> {
  let sheets;
  try {
    sheets = await read(buf);
  } catch (e) {
    return { ok: false, message: raisonIllisible(e) };
  }
  let best: ParseResult | null = null,
    bn = '';
  for (const { name, rows } of sheets) {
    const r = parseSheet(rows, inGrid);
    if (r && (!best || r.emps.length > best.emps.length)) {
      best = r;
      bn = name;
    }
  }
  if (!best)
    return {
      ok: false,
      message:
        `Aucun onglet ne contient de colonne « Nom-Prénom - NNI » ou « NNI » (onglet${sheets.length > 1 ? 's' : ''} parcouru${sheets.length > 1 ? 's' : ''} : ${sheets.map((x) => `« ${x.name} »`).join(', ') || 'aucun'}). Vérifiez que la première ligne de l’onglet porte les en-têtes de l’extraction.`,
    };
  if (best.miss.length)
    return {
      ok: false,
      message: `Colonnes obligatoires introuvables dans l’onglet « ${bn} » : ${best.miss.join(', ')}.`,
    };
  for (const { name, rows } of sheets) {
    if (name === bn) continue;
    const resp = parseOrgSheet(rows);
    if (resp) best.resp = [...(best.resp || []), ...resp];
    const mgrs = resp ? null : parseManagerSheet(rows);
    if (mgrs) best.mgrs = [...(best.mgrs || []), ...mgrs];
  }
  if (!best.emps.length)
    return {
      ok: false,
      message: `Aucun salarié exploitable dans « ${bn} » : les colonnes NNI, GF et NR sont vides. ${best.pb.slice(0, 3).join(' ')}`,
    };
  return { ok: true, sheet: bn, result: best };
}
