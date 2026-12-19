/**
 * Bordereaux des commissions secondaires du personnel (CSP) et faits générateurs numérotés (spec 005, B7 et B8),
 * repris des macros de l'outil Excel (BRD AC, BRD REC, BRD LM, RD AC, RD REC ; ACR, ACRNS, EVIC, JDD).
 * Seules les mesures validées, sans priorité ou en P1, sont reprises (RG-159, RG-160).
 */
import { fD } from '../domain/format';
import { lvl } from '../domain/grille';
import { PVPA } from '../domain/referentiel';
import type { CspSession, Employee, Measure } from '../domain/types';
import {
  bloqueData,
  camp,
  canAdm,
  dataOf,
  dispRVI,
  ENTITE,
  gm,
  inCamp,
  motOf,
  primePV,
  refC,
  regle,
  save,
  scopeEmps,
  snap,
  trace,
  Y,
} from './model';

/* ---------- populations et sessions ---------- */

export type PopCsp = 'em' | 'cadre' | 'ich';
export const POPS: { k: PopCsp; l: string; f: string }[] = [
  { k: 'em', l: 'Exécution-maîtrise', f: 'Exé_Maitrise' },
  { k: 'cadre', l: 'Cadres', f: 'Cadres' },
  { k: 'ich', l: 'Cadres ICH', f: 'Cadres_ICH' },
];

/** Mesure reprise dans les bordereaux et les faits générateurs : validée, sans priorité ou P1, non nulle. */
const retenue = (m: Measure | undefined): m is Measure => !!m && !!m.val && m.st === 'validee' && inCamp(m);
const mesure = (nni: string, t: Measure['t']) => {
  const m = gm(nni, t);
  return retenue(m) ? m : undefined;
};

/**
 * Population de CSP d'un statutaire : cadre ICH (position 12 du code DATA), cadre (GF 12 et plus, ou GF 12 atteint par
 * le changement de GF), sinon exécution-maîtrise.
 */
export function popCsp(e: Employee): PopCsp {
  if (dataOf(e.nni)?.ich) return 'ich';
  const gf = mesure(e.nni, 'gf');
  return e.gf > 11 || (gf && e.gf + 1 > 11) ? 'cadre' : 'em';
}
/** Longue maladie O1 ou O3 du code DATA, ou date de début de longue maladie dans l'extraction. */
export const longueMaladie = (e: Employee) => /^O[13]$/.test((e.code || '').slice(4, 6)) || !!e.lmal;

/** Date de CSP d'un salarié ('' sans date). */
export const sessionOf = (e: Employee) => e.dcsp || '';
const estAC = (m: Measure | undefined) => !!m && m.t === 'nr' && motOf(m)?.v === 'NR avt choix';
const estADP = (m: Measure | undefined) => !!m && m.t === 'gf' && motOf(m)?.v === 'GF ADP';

export interface SessionCsp {
  date: string;
  lib: string;
  ac: number;
  rec: number;
  ns: number;
}
/** Sessions de CSP du périmètre : une par date de CSP ayant des avancements au choix, reclassements ou AI validés. */
export function sessionsCsp(emps: Employee[] = scopeEmps()): SessionCsp[] {
  const m: Record<string, SessionCsp> = {};
  emps.forEach((e) => {
    const ac = !e.ns && estAC(mesure(e.nni, 'nr')),
      rec = !e.ns && estADP(mesure(e.nni, 'gf')),
      ns = e.ns && !!mesure(e.nni, 'ai');
    if (!ac && !rec && !ns) return;
    const d = sessionOf(e),
      s = (m[d] ??= { date: d, lib: d ? fD(d) : 'Sans date de CSP', ac: 0, rec: 0, ns: 0 });
    if (ac) s.ac++;
    if (rec) s.rec++;
    if (ns) s.ns++;
  });
  return Object.values(m).sort((a, b) => (!a.date ? 1 : !b.date ? -1 : a.date.localeCompare(b.date)));
}
/** Mesures validées hors date de CSP renseignée ou non encore validées : pour prévenir les RH. */
export function nonValidees(emps: Employee[] = scopeEmps()): number {
  return emps.reduce(
    (a, e) =>
      a + (['nr', 'gf', 'ai', 'pp', 'pe', 'jd'] as const).filter((t) => {
        const m = gm(e.nni, t);
        return m && m.val && inCamp(m) && m.st !== 'validee';
      }).length,
    0,
  );
}

/* ---------- bordereaux (B7) ---------- */

const dfr = (d?: string | null) => (d ? d.split('-').reverse().join('/') : '');
const umDum = (e: Employee) => [e.unite || ENTITE, e.dum].filter(Boolean).join(' / ');
const sdumFsdum = (e: Employee) => [e.sdum, e.fsdum].filter(Boolean).join(' / ');
const plus3ans = (d: string) => `${+d.slice(0, 4) + 3}${d.slice(4)}`;

export type Cell = string | number;
export interface Feuille {
  /** Nom de l'onglet (31 caractères au plus). */
  nom: string;
  /** Lignes d'en-tête (commission, session, titre), puis les colonnes et les lignes. */
  entete: string[];
  cols: string[];
  rows: Cell[][];
}
const COLS = {
  brdAC: ['NNI', 'NOM PRENOM', 'UM/DUM', 'SDUM/FSDUM', 'GF', 'ANCIEN NR', 'NOUVEAU NR', 'MOTIF D’AVANCEMENT', 'DATE D’EFFET'],
  rdAC: ['NNI', 'NOM PRENOM', 'UM/DUM', 'NOMBRE DE NR', 'DATE D’EFFET'],
  brdREC: ['NNI', 'NOM PRENOM', 'UM/DUM', 'Emploi', 'M3E', 'ANCIEN GF', 'ANCIEN NR', 'NOUVEAU GF', 'NOUVEAU NR', 'MOTIF DE RECLASSEMENT', 'DATE D’EFFET'],
  rdREC: ['NNI', 'NOM PRENOM', 'UM/DUM', 'NOMBRE DE GF', 'DATE D’EFFET'],
  brdLM: ['NNI', 'NOM PRENOM', 'UM/DUM', 'GF', 'NR', 'DATE DERNIER AVANCEMENT', 'DATE DEBUT LONGUE MALADIE', 'DATE THEORIQUE FIN LONGUE MALADIE', 'ATTRIBUTION DE NR'],
};

/** Ligne « Nom de la CSP du jj/mm/aaaa », et « Accélérée - Forclusion du … » pour les cadres. */
export function enteteSession(pop: PopCsp): string[] {
  const c = camp().csp || {},
    s: (CspSession & { forclusion?: string }) | undefined = pop === 'em' ? c.em : c.cadre,
    l1 = [s?.nom || `CSP ${pop === 'em' ? 'Exécution-maîtrise' : 'Cadres'}`, s?.date ? `du ${dfr(s.date)}` : ''].filter(Boolean).join(' ');
  const f = pop !== 'em' && c.cadre?.forclusion ? `Accélérée - Forclusion du ${dfr(c.cadre.forclusion)}` : '';
  return [l1, f];
}

export interface Bordereaux {
  feuilles: Feuille[];
  /** Nombre de lignes par population et par type, pour l'écran. */
  n: Record<PopCsp, { ac: number; rec: number; lm: number }>;
}
/**
 * Bordereaux d'une session de CSP : avancements au choix (BRD AC et relevé RD AC), reclassements ADP (BRD REC et RD REC,
 * les cadres ICH avec les cadres) et longues maladies (BRD LM, toutes sessions), par population (RG-159).
 */
export function bordereaux(session: string, emps: Employee[] = scopeEmps()): Bordereaux {
  const y = Y(),
    premJanv = `01/01/${y}`,
    st = emps.filter((e) => !e.ns).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const n = Object.fromEntries(POPS.map((p) => [p.k, { ac: 0, rec: 0, lm: 0 }])) as Bordereaux['n'];
  const feuilles: Feuille[] = [];
  const unite = emps.find((e) => e.unite)?.unite || ENTITE;
  const feuille = (nom: string, titre: string[], pop: PopCsp, cols: string[], rows: Cell[][]) =>
    rows.length &&
    feuilles.push({ nom, entete: ['COMMISSION SECONDAIRE DU PERSONNEL', ...enteteSession(pop), '', ...titre, `UM / DIRECTION : ${unite}`], cols, rows });
  POPS.forEach((p) => {
    const de = st.filter((e) => popCsp(e) === p.k),
      dans = de.filter((e) => sessionOf(e) === session);
    const ac = dans.filter((e) => estAC(mesure(e.nni, 'nr'))).map((e) => ({ e, m: mesure(e.nni, 'nr')! }));
    const rec = p.k === 'ich' ? [] : st.filter((e) => sessionOf(e) === session && estADP(mesure(e.nni, 'gf')) && (p.k === 'cadre' ? popCsp(e) !== 'em' : popCsp(e) === 'em')).map((e) => ({ e, m: mesure(e.nni, 'gf')! }));
    const lm = de.filter(longueMaladie);
    n[p.k] = { ac: ac.length, rec: rec.length, lm: lm.length };
    const nu = (m: Measure) => +m.val || 0;
    feuille(`BRD AC ${p.l}`, ['AVANCEMENT AU CHOIX', 'POUR AVIS'], p.k, COLS.brdAC, ac.map(({ e, m }) => [e.nni, e.nom, umDum(e), sdumFsdum(e), e.gf, e.nr, lvl(e.nr, nu(m)), '', dfr(m.date) || premJanv]));
    feuille(`RD AC ${p.l}`, ['RELEVE DE DÉCISION POUR LES MOUVEMENTS POUR AVIS', 'AVANCEMENT AU CHOIX'], p.k, COLS.rdAC, ac.map(({ e, m }) => [e.nni, e.nom, umDum(e), nu(m), dfr(m.date) || premJanv]));
    feuille(`BRD REC ${p.l}`, ['RECLASSEMENT', 'POUR AVIS'], p.k, COLS.brdREC, rec.map(({ e, m }) => [e.nni, e.nom, umDum(e), e.poste || '-', e.m3e || '-', e.gf, e.nr, e.gf + 1, lvl(e.nr, 2), 'Reclassement ADP', dfr(m.date)]));
    feuille(`RD REC ${p.l}`, ['RELEVE DE DÉCISION POUR LES MOUVEMENTS POUR AVIS', 'RECLASSEMENT'], p.k, COLS.rdREC, rec.map(({ e, m }) => [e.nni, e.nom, umDum(e), 1, dfr(m.date)]));
    feuille(
      `BRD LM ${p.l}`,
      ['SITUATION DES SALARIES EN LONGUE MALADIE', `AU REGARD DES AVANCEMENTS AU CHOIX AU ${premJanv}`, 'POUR INFORMATION'],
      p.k,
      COLS.brdLM,
      lm.map((e) => [e.nni, e.nom, umDum(e), e.gf, e.nr, dfr(e.dnr), dfr(e.lmal), e.lmal ? dfr(plus3ans(e.lmal)) : '', mesure(e.nni, 'nr') ? 'Oui' : 'Non']),
    );
  });
  return { feuilles, n };
}

/* ---------- faits générateurs numérotés (B8) ---------- */

/** Code de l'unité pour le nom des fichiers (« Unité (Code) » de l'extraction). */
export const codeUM = (emps: Employee[] = scopeEmps()) => (emps.find((e) => e.uniteCode)?.uniteCode || ENTITE).replace(/[^\p{L}\p{N}-]+/gu, '_');
const num2 = (n: number) => String(n).padStart(2, '0');
export const numFG = (k: 'ariel' | 'jdd') => camp().numFG?.[k] || 1;

export interface FaitGenerateur {
  /** Nom du fichier sans extension : « ACR_03_4310M ». */
  fichier: string;
  cols: string[];
  rows: Cell[][];
}
/** ACR et ACRNS d'une session de CSP : avancements au choix et reclassements ADP, augmentations des non statutaires (RG-160). */
export function fgAriel(session: string, emps: Employee[] = scopeEmps()): FaitGenerateur[] {
  const no = num2(numFG('ariel')),
    um = codeUM(emps),
    dans = emps.filter((e) => sessionOf(e) === session);
  const acr: Cell[][] = [];
  dans
    .filter((e) => !e.ns)
    .forEach((e) => {
      const nr = mesure(e.nni, 'nr'),
        gf = mesure(e.nni, 'gf');
      if (estAC(nr)) acr.push([e.nni, regle(nr!).code || 'N03', e.gf || 99, e.nr, e.gf || 99, lvl(e.nr, +nr!.val || 0), nr!.date || `${Y()}-01-01`]);
      if (estADP(gf)) acr.push([e.nni, regle(gf!).code || 'G22', e.gf || 99, e.nr, e.gf ? e.gf + 1 : 99, lvl(e.nr, 2), gf!.date]);
    });
  // tri du fichier Excel : NNI, date d'effet, motif
  acr.sort((a, b) => String(a[0]).localeCompare(String(b[0])) || String(a[6]).localeCompare(String(b[6])) || String(a[1]).localeCompare(String(b[1])));
  const ns = dans
    .filter((e) => e.ns)
    .flatMap((e) => {
      const m = mesure(e.nni, 'ai');
      if (!m) return [];
      const k = e.coeff || 1;
      return [[e.nni, e.nom, regle(m).code || motOf(m)?.v || 'AI', Math.round(e.fixe / k), Math.round((e.fixe + +m.val) / k), dfr(m.date)]];
    });
  return [
    { fichier: `ACR_${no}_${um}`, cols: ['NNI - N° de Contrat', 'MOTIF SPRINT A PASSER', 'ANCIEN GF', 'ANCIEN NR', 'NOUVEAU GF', 'NOUVEAU NR', 'DATE D’EFFET'], rows: acr },
    { fichier: `ACRNS_${no}_${um}`, cols: ['NNI', 'Nom - Prénom', 'Motif', 'Salaire de base ETP au 31/12', 'Nouveau Salaire de base ETP', 'Date d’effet'], rows: ns },
  ];
}

/** Nombre d'heures d'un JDD dans le fait générateur (7 h par jour, 15 jours au plus, comme le fichier Excel). */
export const JDD_HEURES = 7;
export const JDD_MAX_JOURS = 15;
const finMois = (d: string) => {
  const [y, m] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};
/**
 * EVIC (RVI et PVPA) et JDD : période de rattachement DSN de l'extraction (date d'effet = fin de période), à défaut le
 * mois de la date d'effet ; rien pour un salarié parti, blanchi, aux primes neutralisées ou en longue maladie O1 (RG-160).
 */
export function fgEvicJdd(emps: Employee[] = scopeEmps()): FaitGenerateur[] {
  const no = num2(numFG('jdd')),
    um = codeUM(emps),
    D = refC().disp,
    y = Y();
  const evic: Cell[][] = [],
    jdd: Cell[][] = [];
  [...emps]
    .sort((a, b) => a.nni.localeCompare(b.nni))
    .forEach((e) => {
      (['pp', 'pe'] as const).forEach((t) => {
        const m = mesure(e.nni, t);
        if (!m || bloqueData(e.nni, t)) return;
        const deb = e.dsnDeb || (m.date ? m.date.slice(0, 8) + '01' : `${y}-01-01`),
          fin = e.dsnFin || finMois(m.date || `${y}-01-01`);
        const rub = regle(m).code || (t === 'pp' ? D[dispRVI(e.nni)]?.rub || '312' : D[primePV(e.nni) || PVPA]?.rub || '34F');
        evic.push([e.nni, deb, fin, fin, rub, +m.val]);
      });
      const j = mesure(e.nni, 'jd');
      if (j && !bloqueData(e.nni, 'jd'))
        jdd.push([e.nni, `04/01/${y}`, `04/01/${y}`, regle(j).code || '9Z14', Math.round(Math.min(+j.val, JDD_MAX_JOURS) * JDD_HEURES * 100) / 100, `RECO ${y}- Attribution JDD A-1`]);
    });
  return [
    { fichier: `EVIC_${no}_${um}`, cols: ['NNI - N° de Contrat', 'Date de début de la période de rattachement DSN', 'Date de fin de la période de rattachement DSN', 'Date d’effet', 'Rubrique de paie', 'Montant'], rows: evic },
    { fichier: `JDD_${no}_${um}`, cols: ['NNI', 'Début', 'Fin', 'Code', 'Nombre', 'Commentaire'], rows: jdd },
  ];
}

/** Passe au numéro suivant après une édition (RH seulement), avec une trace dans l'historique. */
export function numeroterFG(k: 'ariel' | 'jdd', fichiers: string[]): boolean {
  if (!canAdm()) return false;
  snap();
  const c = camp();
  c.numFG = { ...c.numFG, [k]: numFG(k) + 1 };
  trace(`Faits générateurs · édition de ${fichiers.join(', ')}`);
  save();
  return true;
}
/** Nom et date des CSP, forclusion des cadres (RH seulement). */
export function setCsp(pop: 'em' | 'cadre', f: 'nom' | 'date' | 'forclusion', v: string): boolean {
  if (!canAdm() || camp().statut === 'cloturee') return false;
  if (f === 'forclusion' && pop !== 'cadre') return false;
  snap();
  const c = camp(),
    s = { ...(c.csp?.[pop] || {}), [f]: v.trim() };
  c.csp = { ...c.csp, [pop]: s };
  trace(`Bordereaux · CSP ${pop === 'em' ? 'exécution-maîtrise' : 'cadres'} · ${f === 'nom' ? 'nom' : f === 'date' ? 'date de session' : 'forclusion'} : ${f === 'nom' ? v.trim() : fD(v)}`);
  save();
  return true;
}
