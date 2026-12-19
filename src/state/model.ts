/*
 * Modèle de l'application : référentiels, état persistant, règles de calcul et mutations.
 * Port fidèle de la maquette HTML (même logique, mêmes libellés), typé.
 * Les données restent dans le navigateur (localStorage) pour cette première version.
 */
import {
  CAMP0,
  EMPLOYEES_DEMO,
  ENTITE_DEMO,
  NAIS,
  RC_LIB,
  GL_LIB,
  RS_LIB,
  SEXE_DEMO,
  TEAMS_DEMO,
  USERS_DEMO,
} from '../domain/demo';
import { ANNEE_DONNEES as AD, today } from '../domain/calendar';
import { CLE_ETAT, DEMO_PUBLIQUE } from './storage';
import { fD, fE, fP, frDec, now, nrm, pd } from '../domain/format';
import { echFromAge, echNextDemo, ECH_SEUILS, lvl, MOIS, sal, setGrid } from '../domain/grille';
import {
  gridFromRef,
  envPrime,
  libPrime,
  MAJ0,
  normEmploi,
  PVPA,
  ref0,
  trancheOf,
  type IntercoStat,
  type LectureParametres,
  type Referentiel,
  type TrancheAge,
} from '../domain/referentiel';
import { pretty } from '../domain/importRH';
import { decodeData, nomProfilCode, primesDuCode, signalementsData, type Autonomie, type CodeData } from '../domain/codeData';
import { buildTree, cascade, findNode, type Cascade, type RNode } from '../domain/repartition';
import type {
  AppState,
  Campaign,
  CampStatus,
  Delegation,
  Employee,
  EnvKey,
  EnvTotals,
  ImportData,
  ResponsableImport,
  ManagerImport,
  ImportedEmployee,
  Jalon,
  JalonAction,
  LogEntry,
  Measure,
  Measures,
  RepCfg,
  MType,
  MontantType,
  SeuilKey,
  Plage,
  Profil,
  Regle,
  RegleProfil,
  Team,
  User,
} from '../domain/types';

/* ---------- référentiels ---------- */

export let ENTITE = ENTITE_DEMO;
export const E: Employee[] = [];
export const TEAMS: Team[] = [];
export const USERS: User[] = [];
export const EMP: Record<string, Employee> = {};
export const TEAM: Record<string, Team> = {};

export const TYPES: Record<MType, { lib: string; env: EnvKey | null; code: string }> = {
  nr: { lib: 'NR individuel', env: 'nr', code: 'AVNR' },
  gf: { lib: 'Changement de GF', env: 'nr', code: 'CHGF' },
  pp: { lib: 'RVI', env: 'pp', code: 'RVI' },
  pe: { lib: 'PVPA', env: 'pe', code: 'PVPA' },
  ai: { lib: 'Augmentation individuelle', env: 'rc', code: 'AIREC' },
  rs: { lib: 'NR stratégique', env: 'rs', code: 'AVNR' },
  jd: { lib: 'JDD', env: 'pe', code: 'JDD' },
};
export const ENVS: Record<EnvKey, { lib: string; u: 'nr' | 'eur' }> = {
  nr: { lib: 'Enveloppe NR', u: 'nr' },
  pp: { lib: 'RVI', u: 'eur' },
  pe: { lib: 'PVPA', u: 'eur' },
  rc: { lib: RC_LIB, u: 'eur' },
  gl: { lib: GL_LIB, u: 'eur' },
  rs: { lib: RS_LIB, u: 'nr' },
};
/**
 * Types de mesure, repris des listes de la colonne « Mesure à attribuer » de l'extraction.
 * Statutaires : NR au choix ou mobilité, GF ADP ou mobilité. Non statutaires : AI reconnaissance
 * (effet au 1er janvier, imposé) ou AI professionnalisation (date d'effet libre).
 * Leurs règles (date d'effet, saisie, enveloppe, code de paie) sont dans REGLES0, réglables par les RH.
 */
export const MOTIFS: Partial<Record<MType, { v: string; l: string }[]>> = {
  nr: [
    { v: 'NR avt choix', l: 'Au choix' },
    { v: 'NR mobilité', l: 'Mobilité' },
  ],
  gf: [
    { v: 'GF ADP', l: 'ADP' },
    { v: 'GF mobilité', l: 'Mobilité' },
  ],
  ai: [
    { v: 'AI Reconnaissance', l: 'Reconnaissance' },
    { v: 'AI Professionnalisation', l: 'Professionnalisation' },
  ],
};
/** Type d'une mesure (le premier de la liste par défaut). */
export const motOf = (m: { t: MType; mot?: string }) => {
  const l = MOTIFS[m.t];
  return l ? l.find((x) => x.v === m.mot) || l[0] : undefined;
};
/** Libellé d'une mesure avec son type : « NR individuel (mobilité) ». */
export const mLib = (m: { t: MType; mot?: string }) => {
  const o = motOf(m);
  return TYPES[m.t].lib + (o ? ` (${o.l.charAt(0).toLowerCase() + o.l.slice(1)})` : '');
};
/* ---------- règles par type de mesure (paramétrables) ---------- */

/**
 * Règles par défaut : le comportement historique de l'application. Les RH les modifient par campagne
 * dans Paramètres > Mesures salariales ; un nouveau cas devient un réglage, sans toucher au code.
 */
export const REGLES0: Record<string, Regle> = {
  'NR avt choix': { date: 'libre', saisie: false, env: true, code: 'AVC' },
  'NR mobilité': { date: 'mois', saisie: true, env: true, code: 'AVC' },
  'GF ADP': { date: 'mois', saisie: true, env: true, code: 'REC' },
  'GF mobilité': { date: 'mois', saisie: true, env: true, code: 'REC' },
  'AI Reconnaissance': { date: 'imposee', jour: '01-01', saisie: false, env: true, code: 'AI REC' },
  'AI Professionnalisation': { date: 'libre', saisie: false, env: true, code: 'AI PROF' },
  pp: { date: 'libre', saisie: false, env: true, code: '' },
  pe: { date: 'libre', saisie: false, env: true, code: '34F' },
  jd: { date: 'libre', saisie: false, env: true, code: 'JDD' },
  rs: { date: 'libre', saisie: false, env: true, code: 'AVC' },
};
/** Les règles dans l'ordre de l'écran : clé, type de mesure, libellé. */
export const REGLE_KEYS: { k: string; t: MType; l: string }[] = [
  { k: 'NR avt choix', t: 'nr', l: 'NR individuel au choix' },
  { k: 'NR mobilité', t: 'nr', l: 'NR individuel de mobilité' },
  { k: 'GF ADP', t: 'gf', l: 'Changement de GF (ADP)' },
  { k: 'GF mobilité', t: 'gf', l: 'Changement de GF (mobilité)' },
  { k: 'AI Reconnaissance', t: 'ai', l: 'Augmentation individuelle (reconnaissance)' },
  { k: 'AI Professionnalisation', t: 'ai', l: 'Augmentation individuelle (professionnalisation)' },
  { k: 'pp', t: 'pp', l: 'RVI' },
  { k: 'pe', t: 'pe', l: 'PVPA' },
  { k: 'jd', t: 'jd', l: 'JDD' },
  { k: 'rs', t: 'rs', l: 'NR stratégique' },
];
/** Clé de règle d'une mesure : son type (« NR mobilité ») ou, sans liste de types, sa nature (pp, pe, jd, rs). */
export const regleKey = (m: { t: MType; mot?: string }) => (MOTIFS[m.t] ? motOf(m)!.v : m.t);
/** Règle par clé, avec les réglages de la campagne par-dessus les valeurs par défaut. */
export function regleOf(k: string): Regle {
  const o = S?.camps?.length ? camp().regles?.[k] : undefined;
  return { ...(REGLES0[k] || REGLES0['NR avt choix']), ...(o || {}) };
}
export const regle = (m: { t: MType; mot?: string }) => regleOf(regleKey(m));
/** Modifie la règle d'un type de mesure. Une date imposée s'applique aussi aux mesures non validées de ce type. */
export function setRegle(k: string, patch: Partial<Regle>, notify: Notify) {
  if (!canAdm() || !REGLES0[k]) return;
  snap();
  const c = camp();
  c.regles = c.regles || {};
  const r = { ...(c.regles[k] || {}), ...patch };
  // on ne garde que ce qui diffère du défaut
  (Object.keys(r) as (keyof Regle)[]).forEach((f) => {
    if (r[f] === REGLES0[k][f]) delete r[f];
  });
  if (Object.keys(r).length) c.regles[k] = r;
  else delete c.regles[k];
  const R = regleOf(k);
  const lib = REGLE_KEYS.find((x) => x.k === k)?.l || k;
  if (Object.keys(patch).length === 1 && 'code' in patch) trace(`Codes d’export · ${lib} : ${R.code || 'selon le dispositif'}`);
  else trace(`Mesures salariales · ${lib} : ${regleTxt(R, k)}`);
  let n = 0;
  Object.values(S.m).forEach((m) => {
    if (regleKey(m) !== k || m.st === 'validee' || !m.val) return;
    let d = m.date;
    if (R.date === 'imposee') d = `${Y()}-${R.jour || '01-01'}`;
    else if (R.date === 'mois' && d) d = d.slice(0, 8) + '01';
    if (d !== m.date) {
      logM(m, 'Date d’effet modifiée (règle du type de mesure)', fD(m.date), fD(d));
      m.date = d;
      n++;
    }
  });
  save();
  notify(n ? `Règle enregistrée. ${n} date${n > 1 ? 's' : ''} d’effet mise${n > 1 ? 's' : ''} à jour.` : 'Règle enregistrée.', true);
}
/** Rétablit toutes les règles par défaut de la campagne. */
export function resetRegles(notify: Notify) {
  if (!canAdm()) return;
  snap();
  delete camp().regles;
  trace('Mesures salariales : règles par défaut rétablies');
  save();
  notify('Règles par défaut rétablies.', true);
}
/** La règle en clair, pour l'historique. */
export function regleTxt(r: Regle, k: string): string {
  const j = r.jour ? fD(`${Y()}-${r.jour}`) : '';
  const d =
    r.date === 'imposee'
      ? `date imposée au ${j || fD(`${Y()}-01-01`)}`
      : r.saisie
        ? `date à saisir par le manager${r.date === 'mois' ? ', un 1er du mois' : ''}`
        : `date proposée${j ? ` au ${j}` : ''}${r.date === 'mois' ? ', toujours un 1er du mois' : ', modifiable'}`;
  const e = TYPES[REGLE_KEYS.find((x) => x.k === k)?.t || 'nr'].env;
  return d + (e ? (r.env ? ', compte dans l’enveloppe' : ', hors enveloppe') : '');
}
/** Mode de date d'une règle, tel que les RH le choisissent : un seul réglage au lieu de trois. */
export type DateMode = 'defaut' | 'defautMois' | 'imposee' | 'saisie' | 'saisieMois';
export const dateMode = (r: Regle): DateMode =>
  r.date === 'imposee' ? 'imposee' : r.saisie ? (r.date === 'mois' ? 'saisieMois' : 'saisie') : r.date === 'mois' ? 'defautMois' : 'defaut';
export const DATE_MODES: { v: DateMode; l: string }[] = [
  { v: 'defaut', l: 'Proposée, modifiable' },
  { v: 'defautMois', l: 'Proposée, un 1er du mois' },
  { v: 'imposee', l: 'Imposée à tous' },
  { v: 'saisieMois', l: 'À saisir, un 1er du mois' },
  { v: 'saisie', l: 'À saisir, date libre' },
];
/** Réglage d'une règle correspondant à un mode de date. */
export const modePatch = (m: DateMode): Partial<Regle> =>
  ({
    defaut: { date: 'libre', saisie: false },
    defautMois: { date: 'mois', saisie: false },
    imposee: { date: 'imposee', saisie: false },
    saisie: { date: 'libre', saisie: true },
    saisieMois: { date: 'mois', saisie: true },
  })[m] as Partial<Regle>;
/** Date proposée ou imposée d'un type (aaaa-mm-jj), avec les dates de la campagne quand la règle n'en fixe pas. */
export function regleDate(k: string): string {
  const r = regleOf(k),
    t = REGLE_KEYS.find((x) => x.k === k)?.t || 'nr';
  if (r.jour) return `${Y()}-${r.jour}`;
  if (r.date === 'imposee') return `${Y()}-01-01`;
  return t === 'pp' || t === 'pe' || t === 'jd' ? camp().effetPrime : t === 'ai' ? `${Y()}-01-01` : camp().effet;
}
/** Le type impose-t-il la date d'effet (ex. AI reconnaissance au 1er janvier) ? */
export const dateFixe = (m: { t: MType; mot?: string } | undefined) => !!(m && regle(m).date === 'imposee');
/** La date d'effet est-elle toujours un 1er du mois (NR mobilité, GF) ? */
export const dateMois = (m: { t: MType; mot?: string } | undefined) =>
  !!(m && regle(m).date === 'mois');
/** Le type demande une date saisie par le manager, sans valeur par défaut (NR mobilité, changement de GF) ? */
export const dateVide = (m: { t: MType; mot?: string } | undefined) =>
  !!(m && regle(m).saisie && regle(m).date !== 'imposee');
/** Le manager ne peut pas changer la date : imposée par la règle. */
export const dateBloquee = (m: Measure | undefined) => !!m && dateFixe(m);
/** Date d'effet d'une nouvelle mesure : imposée, à saisir, ou la date par défaut de la campagne. */
export function dateDefaut(_nni: string, t: MType, mot?: string): string {
  const r = regle({ t, mot });
  if (r.date === 'imposee') return `${Y()}-${r.jour || '01-01'}`;
  if (r.saisie) return '';
  const d = regleDate(regleKey({ t, mot }));
  return r.date === 'mois' ? d.slice(0, 8) + '01' : d;
}
/** Sous-titre du champ de date d'une mesure. */
export function dateNote(m: Measure | undefined): string {
  if (!m) return 'après une proposition';
  const r = regle(m);
  if (r.date === 'imposee') return `imposée au ${fD(`${Y()}-${r.jour || '01-01'}`)}`;
  if (r.date === 'mois') return r.saisie ? 'à saisir, toujours le 1er du mois' : 'toujours le 1er du mois';
  return r.saisie ? 'à saisir, proratisée au jour' : 'proratisée au jour dans l’année';
}
/** Avancement sans date d'effet alors qu'elle est obligatoire. */
export const dateManque = (m: Measure) => !!m.val && !m.date;

/** Priorités des avancements (colonne « Priorité » de l'extraction). */
export const PRIOS: { v: 'P1' | 'P2' | 'P3'; l: string }[] = [
  { v: 'P1', l: 'P1' },
  { v: 'P2', l: 'P2 (indicatif)' },
  { v: 'P3', l: 'P3 (indicatif)' },
];
/** Types de mesure qui portent une priorité : les avancements, pas les primes. */
export const needsPri = (t: MType) => t === 'nr' || t === 'gf' || t === 'ai';
/** Mesure retenue dans la campagne : tout sauf les avancements classés P2 ou P3. */
export const inCamp = (m: Measure) => !needsPri(m.t) || !m.pri || m.pri === 'P1';
/** Valeur d'une mesure comptée dans la campagne (P2 et P3 exclues). */
export const vc = (nni: string, t: MType) => {
  const m = gm(nni, t);
  return m && inCamp(m) && visible(m) ? m.val : t === 'gf' ? false : 0;
};

export const STATUTS: Record<CampStatus, string> = {
  preparation: 'En préparation',
  ouverte: 'Ouverte',
  cloturee: 'Clôturée',
};
export const MTYPES: MType[] = ['nr', 'gf', 'ai', 'pp', 'pe', 'jd', 'rs'];
/** Réserve CODIR et NR stratégiques : visible et attribuable par les RH et la Direction seulement (pas par les autres membres du CODIR). */
export const canRes = () => {
  const r = S && USERS.find((u) => u.id === S.user)?.role;
  return r === 'rh' || (r === 'dir' && S.user === directorId());
};
/** Mesure visible par l'utilisateur courant (les NR stratégiques sont réservés aux RH et à la direction). */
export const visible = (m: { t: MType }) => m.t !== 'rs' || canRes();

/* ---------- âge, ancienneté, échelon ---------- */

export const age = (n: string) => {
  const e = EMP[n];
  return e && e.age != null ? e.age : AD - (NAIS[n] || 1985);
};
const lastEv = (e: Employee, re: RegExp) => {
  const y = (e.hist || []).filter((h) => re.test(h[1])).map((h) => +h[0]);
  return y.length ? Math.max(...y) : null;
};
/** Ancienneté dans le GF, en années. null pour un non statutaire. */
export const ancGF = (n: string): number | null => {
  const e = EMP[n];
  if (e.ns) return null;
  if (e.ancgf != null) return e.ancgf;
  const y = lastEv(e, /^Changement de GF/);
  if (y) return AD + 0.5 - y;
  const h = [...n].reduce((a, c) => a + c.charCodeAt(0), 0);
  return Math.max(1, Math.min(age(n) - 22, 3 + (h % 9))) + 0.5;
};
/** Ancienneté dans le NR, en années. null pour un non statutaire. */
export const ancNR = (n: string): number | null => {
  const e = EMP[n];
  if (e.ns) return null;
  if (e.ancnr != null) return e.ancnr;
  const y = lastEv(e, /^(\+\d+ NR|Changement de GF)/);
  return y ? AD + 0.5 - y : Math.min(ancGF(n)!, 2.5);
};
export const ANC: [string, string][] = [
  ['', 'Toutes'],
  ['a', 'Moins de 3 ans'],
  ['b', '3 à 6 ans'],
  ['c', '6 ans et plus'],
];
export const ancK = (y: number) => (y < 3 ? 'a' : y < 6 ? 'b' : 'c');
const echOfImport = (e: { ech0?: number | null; age?: number | null }) =>
  e.ech0 ? Math.max(4, Math.min(12, Math.round(e.ech0))) : echFromAge(e.age || 40);

/** Recalcule le fixe des statutaires sans masse salariale réelle (après changement de grille). */
export const refix = () =>
  E.forEach((e) => {
    if (!e.masse && !e.ns) e.fixe = Math.round(sal(e.nr, e.ech) * kSal(e));
  });
/**
 * Facteur à appliquer au barème pour un salarié : temps de travail × majoration résidentielle propre
 * (colonne de l'extraction, sinon 25 % comme le barème). RG-133.
 */
export const kSal = (e: { coeff?: number; maj?: number | null }) =>
  (e.coeff || 1) * (e.maj != null ? (1 + e.maj) / (1 + MAJ0) : 1);
/** Coût annuel moyen d'un NR dans l'unité. */
export const nrCost = () => {
  const v = E.filter((e) => !e.ns).map((e) => sal(lvl(e.nr, 1), e.ech) - sal(e.nr, e.ech));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
};

/**
 * Code DATA fictif d'un salarié de démonstration : au forfait jours RPC et PVPA, sinon RPEM et JDD, rien pour un non statutaire ;
 * NR des trois dernières années d'après l'historique ; aucun indicateur particulier.
 */
function codeDemo(e: Employee): string {
  const fj = e.ns || e.gf >= 12;
  const nr3 = e.hist
    .filter(([y]) => +y >= AD - 2)
    .reduce((n, [, t]) => n + (+(t.match(/^\+(\d+) NR/)?.[1] || 0)), 0);
  return `OO${e.ns ? 'N0' : fj ? '42' : '21'}N1${e.ns ? '3' : '1'}02${Math.min(5, nr3)}NNNNNNN`;
}
function buildDemo(): { E: Employee[]; T: Team[]; U: User[]; ENT: string } {
  const emps: Employee[] = EMPLOYEES_DEMO.map((d) => ({ ...d, hist: d.hist.map((h) => [...h]) as Employee['hist'], ech: 4 }));
  // échelon et historique dépendent de l'âge et de la grille
  const tmp: Record<string, Employee> = {};
  emps.forEach((e) => (tmp[e.nni] = e));
  emps.forEach((e) => {
    e.ech = echFromAge(AD - (NAIS[e.nni] || 1985));
    e.sexe = SEXE_DEMO[e.nni] || '';
    if (!e.ns) e.echNext = echNextDemo(AD - (NAIS[e.nni] || 1985), AD, e.nni);
    e.hist = e.hist.map(([y, t]) => {
      const m = t.match(/^\+(\d+) NR \(NR \d+ à (\d+)\)/);
      return m ? [y, `+${m[1]} NR (NR ${lvl(+m[2], -m[1])} à ${m[2]})`] : [y, t];
    });
    if (!e.ns) e.fixe = Math.round(sal(e.nr, e.ech) * kSal(e));
    e.code = codeDemo(e);
  });
  return {
    E: emps,
    T: TEAMS_DEMO.map((t) => ({ ...t })),
    U: USERS_DEMO.map((u) => ({ ...u })),
    ENT: ENTITE_DEMO,
  };
}
const DEMO = buildDemo();

/* ---------- headcounts, masses, campagne ---------- */

export const heads = (t: string) => E.filter((e) => e.team === t).length;
export const headsSt = (t: string) => E.filter((e) => e.team === t && !e.ns).length;
export const masse = (t: string) => E.filter((e) => e.team === t).reduce((a, e) => a + e.fixe, 0);
export const masseNS = (t: string) =>
  E.filter((e) => e.team === t && e.ns).reduce((a, e) => a + e.fixe, 0);
export const hasNS = (ids: string[]) => E.some((e) => e.ns && ids.includes(e.team));
export const envKeys = (ids: string[]): EnvKey[] =>
  (['nr', 'pp', 'pe'] as EnvKey[]).concat(hasNS(ids) ? ['rc'] : []);

export let S: AppState;

export const camp = (): Campaign => {
  const c = S.camps.find((c) => c.id === S.cur) || S.camps[0];
  if (c && !c.cfg.rc) {
    c.cfg.rc = { mode: 'pct', pct: 2.5, v: {} };
    c.lib.rc = c.lib.rc || RC_LIB;
  }
  if (c && !c.cfg.gl) {
    c.cfg.gl = { mode: 'pct', pct: 3, v: {} };
    c.lib.gl = c.lib.gl || GL_LIB;
  }
  if (c && !c.cfg.rs) {
    c.cfg.rs = { mode: 'u', v: { '*': 0 } };
    c.lib.rs = c.lib.rs || RS_LIB;
  }
  return c;
};
export const Y = () => camp().annee;

/** Dotation d'une équipe pour un dispositif. */
/** Dotation d'une équipe selon le paramétrage RH seul (montant par équipe ou % de la masse). */
function baseDot(t: string, k: EnvKey) {
  const c = camp().cfg[k];
  if (k === 'rs') return 0;
  if (k === 'nr') return c.mode === 'ratio' ? Math.round(headsSt(t) * (c.ratio || 0)) : +c.v[t] || 0;
  return c.mode === 'pct'
    ? Math.round((((k === 'rc' ? masseNS(t) : masse(t)) * (c.pct || 0)) / 100 / 100)) * 100
    : +c.v[t] || 0;
}
export const PRIME_KEYS: EnvKey[] = ['pe', 'rc', 'gl'];
const groupTeams = (group: string) => TEAMS.filter(t => gOf(t.id) === group).map(t => t.id).sort();
/** Total d'une enveloppe de primes pour une direction, selon le paramétrage RH. */
export const dirPrimeTotal = (k: EnvKey, group: string) => groupTeams(group).reduce((a, id) => a + baseDot(id, k), 0);
/** Répartition du CODIR encore valable (mêmes équipes qu'à l'enregistrement), sinon undefined. */
function primeSplitOf(k: EnvKey, group: string) {
  const s = camp().primeSplit?.[k]?.[group];
  if (!s || JSON.stringify(Object.keys(s.v).sort()) !== JSON.stringify(groupTeams(group))) return undefined;
  return s;
}
/**
 * Dotation RVI d'une équipe pour un dispositif : la masse RVI de ses salariés du dispositif au taux du dispositif,
 * arrondie à l'euro (RG-149).
 */
/**
 * Taux de RVI d'un salarié pour la dotation, en % : son taux individuel lu dans l'extraction (« Taux individuel »),
 * à défaut le taux de son dispositif réglé dans le catalogue des primes (RG-149, RG-156).
 */
export function tauxRviDot(nni: string, d: string): number {
  const x = EMP[nni]?.txind;
  if (x != null && isFinite(x) && x >= 0) return x > 0 && x < 1 ? x * 100 : x;
  return rviTaux(d);
}
export function dotRviDisp(t: string, d: string): number {
  const m = E.filter((e) => e.team === t && dispRVI(e.nni) === d).reduce((a, e) => a + primeBase(e.nni, 'pp') * tauxRviDot(e.nni, d), 0);
  return Math.round(m / 100);
}
/** Les salariés ont-ils des dispositifs de RVI ? Sinon, l'enveloppe RVI reste celle réglée à l'ancienne. */
const rviParPrimes = () => E.some((e) => dispRVI(e.nni));
export function dotOf(t: string, k: EnvKey): number {
  // RVI : somme des primes de l'équipe, chacune à son taux réglé par les RH (RG-149)
  if (k === 'pp' && TEAM[t] && rviParPrimes())
    return [...new Set(E.filter((e) => e.team === t).map((e) => dispRVI(e.nni)).filter(Boolean))].reduce(
      (a, d) => a + dotRviDisp(t, d),
      0,
    );
  if (camp().rep?.[k] && TEAM[t]) return repState(k).c.v[teamKey(t)] ?? 0;
  if (PRIME_KEYS.includes(k) && TEAM[t]) {
    const g = gOf(t), s = primeSplitOf(k, g);
    if (s) {
      const b = dirPrimeTotal(k, g), v = +s.v[t] || 0;
      // la base a changé (taux ou montants RH) : la répartition du CODIR suit, au prorata
      return b === s.base ? v : s.base ? Math.floor((v * b) / s.base) : 0;
    }
  }
  return baseDot(t, k);
}
/* ---------- répartition automatique depuis l'unité ---------- */

/** Enveloppes réparties automatiquement depuis l'unité. */
/** La RVI n'est plus répartie : elle est la somme des primes réglées par les RH (RG-149). */
export const REP_KEYS: EnvKey[] = ['nr', 'pe', 'rc', 'gl'];
/** Pas d'arrondi : 1 NR, 100 €. */
export const repStep = (k: EnvKey) => (k === 'nr' ? 1 : 100);
/** Base du prorata d'une équipe : effectif statutaire pour les NR, masse salariale pour les primes. */
export const repWeight = (k: EnvKey, t: string) =>
  k === 'nr' ? headsSt(t) : k === 'rc' ? masseNS(t) : masse(t);
export const teamKey = (t: string) => JSON.stringify(['team', t]);
/** Chemin d'une équipe dans l'arbre de répartition : direction, sous-direction, service, puis l'équipe. */
const repPath = (t: string) => {
  const h = hierarchy(t);
  return [...h.slice(0, -1).map(({ key, name }) => ({ key, name })), { key: teamKey(t), name: TEAM[t].nom }];
};
let repRev = 0;
const repCache = new Map<string, { tree: RNode; total: number; base: number; c: Cascade }>();
/** Total de l'unité : le taux cible s'il est fixé (appliqué à la base de l'unité), sinon le total saisi. */
function repTotalOf(k: EnvKey, r: RepCfg, base: number) {
  if (r.taux === undefined) return Math.max(0, Math.round(r.total || 0));
  return fromTaux(k, r.taux, base);
}
/** Montant tiré d'un taux appliqué à une base : arrondi à l'entier du dessous (au pas du dessous pour les euros). */
export const fromTaux = (k: EnvKey, taux: number, base: number) => {
  const step = repStep(k);
  return Math.floor((base * taux) / 100 / step + 1e-9) * step;
};
/** Taux d'un montant sur une base : % des statutaires en NR, ou % de la masse. */
export const tauxOf = (v: number, base: number) => (base ? Math.round((v / base) * 10000) / 100 : 0);
/** Arbre, total et valeurs de la répartition d'une enveloppe (calculés une fois par état). */
/** NR non distribués par l'arrondi à l'entier du dessous (RG-150) : total de l'unité moins les dotations des équipes. */
export function repReste(k: EnvKey): number {
  const st = repState(k);
  const teams = (n: RNode): number => (n.team ? (st.c.v[n.key] ?? 0) : n.kids.reduce((a, x) => a + teams(x), 0));
  return st.total - teams(st.tree);
}
export function repState(k: EnvKey): { tree: RNode; total: number; base: number; c: Cascade } {
  const r = camp().rep?.[k] ?? { fix: {} };
  const c0 = camp();
  const key = [repRev, S.cur, k, JSON.stringify(c0.rep?.[k] ? r : [c0.cfg[k], c0.primeSplit?.[k]]), TEAMS.length, E.length].join('|');
  let st = repCache.get(key);
  if (!st) {
    const tree = buildTree(TEAMS.map((t) => ({ id: t.id, path: repPath(t.id) })), (t) => repWeight(k, t));
    const base = tree.w;
    const total: number = camp().rep?.[k] ? repTotalOf(k, r, base) : TEAMS.reduce((a: number, t) => a + dotOf(t.id, k), 0);
    st = { tree, total, base, c: cascade(tree, total, camp().rep?.[k] ? r.fix : {}, repStep(k), k === 'nr') };
    if (repCache.size > 50) repCache.clear();
    repCache.set(key, st);
  }
  return st;
}
/** La personne peut-elle changer le total de l'unité (DRH) ou la valeur d'un nœud (DRH partout, CODIR sous sa direction) ? */
export function canRep(k: EnvKey, node = '*') {
  const u = user();
  if (camp().statut === 'cloturee' || !REP_KEYS.includes(k)) return false;
  if (canEnv() && !isDum(u)) return true;
  if (!isDum(u) || node === '*') return false;
  const f = findNode(repState(k).tree, node);
  // le membre du CODIR ajuste sous sa direction, pas la part de la direction elle-même
  return !!f && f.up.length >= 2 && grps().some((g) => dumOwner(g) === u.id && f.up[1] === JSON.stringify(['DUM', g]));
}
const repCfg = (k: EnvKey): RepCfg => {
  const c = camp();
  // première modification : on part du total actuel, et tout se répartit au prorata
  return ((c.rep ??= {})[k] ??= { total: repState(k).total, fix: {} });
};
const repLib = (k: EnvKey, v: number) => (k === 'nr' ? `${v} NR` : fE(v));
/** Total de l'unité saisi par la DRH. */
export function setRepTotal(k: EnvKey, v: number) {
  if (!canRep(k) || !Number.isFinite(v) || v < 0) return false;
  snap();
  const r = repCfg(k);
  r.total = k === 'nr' ? Math.round(v) : Math.round(v);
  delete r.taux;
  trace(`Enveloppes · ${ENVS[k].lib}, unité : ${repLib(k, r.total)}`);
  save();
  return true;
}
/** Valeur saisie à la main pour un nœud : elle reste figée, le reste du parent se répartit entre les autres.
 *  null rend le nœud au calcul automatique. Refusé si les valeurs figées dépassent la part du parent. */
export function setRepNode(k: EnvKey, node: string, v: number | null) {
  if (node === '*' || !canRep(k, node)) return false;
  const st = repState(k), f = findNode(st.tree, node);
  if (!f) return false;
  if (v !== null) {
    if (!Number.isSafeInteger(v) || v < 0) return false;
    // refusé si la valeur fait dépasser un niveau au-dessus (valeurs figées supérieures à sa part)
    const fix = { ...(camp().rep?.[k]?.fix || {}), [node]: v };
    const after = cascade(st.tree, st.total, fix, repStep(k), k === 'nr').over;
    if ([...after].some((x) => !st.c.over.has(x))) return false;
  }
  snap();
  const r = repCfg(k);
  if (v === null) delete r.fix[node];
  else r.fix[node] = v;
  trace(`Enveloppes · ${ENVS[k].lib}, ${f.n.name} : ${v === null ? 'au prorata' : repLib(k, v)}`);
  save();
  return true;
}
/** Remet au prorata tout ce qui est sous un nœud (toute l'unité par défaut). */
export function resetRep(k: EnvKey, node = '*') {
  if (!canRep(k, node === '*' ? '*' : node)) return false;
  const f = findNode(repState(k).tree, node);
  if (!f) return false;
  snap();
  const r = repCfg(k);
  const drop = (n: RNode) => n.kids.forEach((x) => { delete r.fix[x.key]; drop(x); });
  drop(f.n);
  trace(`Enveloppes · ${ENVS[k].lib}${node === '*' ? '' : ', ' + f.n.name} : tout au prorata`);
  save();
  return true;
}

export function applyCamp() {
  const c = camp();
  setGrid(gridFromRef(refC(c)));
  refix();
  (['nr', 'pp', 'pe', 'rc', 'gl', 'rs'] as EnvKey[]).forEach((k) => (ENVS[k].lib = c.lib[k] || ENVS[k].lib));
  TYPES.pp.lib = c.lib.pp;
  TYPES.pe.lib = c.lib.pe;
}

/* ---------- règles ---------- */

export const user = (): User => USERS.find((u) => u.id === S.user) || USERS[0];
export const delAct = (d: Delegation) => {
  const t = today();
  return (!d.du || d.du <= t) && (!d.au || d.au >= t);
};
const myDel = (u: User, typ?: string) =>
  (S.del || [])
    .filter((d) => d.a === u.id && delAct(d) && (!typ || d.t === typ) && TEAM[d.team])
    .map((d) => d.team);
const equipesManager = (u: User) =>
  [...new Set([u.team!, ...TEAMS.filter((t) => dansPerimetre(t, u.perim)).map((t) => t.id), ...myDel(u, 'saisie')])].filter((t) => !!TEAM[t]);
/**
 * Équipes où la personne saisit comme manager. Une personne a un seul profil (son NNI) : membre du
 * CODIR ou chef de service, elle saisit aussi pour les équipes qu'elle manage.
 */
export const myTeams = (u: User): string[] => {
  if (u.role === 'rh' || u.role === 'lecteur') return [];
  // ses autres profils de manager (même NNI) : toutes les équipes qu'elle manage
  const autres = profilsDe(u).filter((x) => x !== u && x.role === 'manager' && !x.perim);
  return [...new Set([...(u.role === 'manager' ? equipesManager(u) : []), ...(u.equipes || []), ...autres.flatMap(equipesManager)])].filter((t) => !!TEAM[t]);
};
/** L'écran suit-il la saisie du manager ? Oui pour un manager, ou pour une personne qui regarde seulement ses équipes. */
export const enSaisie = (u: User = user(), ids: string[] = scopeTeams()) =>
  u.role === 'manager' || (ids.length > 0 && ids.every((t) => myTeams(u).includes(t)));
/** L'équipe est-elle dans le périmètre (libellé ou code d'équipe, de service, de SDUM ou de direction) ? */
export const dansPerimetre = (t: Team, perim?: string) => {
  const p = (perim || '').trim().toLowerCase();
  return !!p && [t.id, t.nom, t.service, t.sdum, t.grp || ENTITE].some((x) => !!x && x.toLowerCase() === p);
};
export const allowedTeams = () => {
  const u = user();
  if (isDum(u) || u.role === 'mdm') {
    const mes = myTeams(u);
    return TEAMS.filter(t => {
      const route = locked(t.id) ? dossier(t.id)!.route : reviewRoute(t.id);
      return route.includes(u.id) || mes.includes(t.id);
    }).map(t => t.id);
  }
  if (u.role === 'lecteur') return TEAMS.filter((t) => dansPerimetre(t, u.perim)).map((t) => t.id);
  return u.role === 'manager'
    ? [...new Set([...myTeams(u), ...myDel(u, 'lecture')])]
    : TEAMS.map((t) => t.id);
};
export type Level = { kind:string; name:string; key:string };
export function hierarchy(id:string):Level[] {
  const t=TEAM[id];
  const parts:Level[]=[];
  function add(kind:string,name?:string,key=name) {
    if(name && key) parts.push({kind,name,key:JSON.stringify([kind,key])});
  }
  add('DUM',gOf(id));
  add('SDUM',t.sdum,t.parentCode || t.sdum);
  add('Service',t.service);
  add(t.leaf || 'Équipe',t.nom,t.leaf==='SDUM' ? t.parentCode || id : id);
  return parts;
}
export const teamPath=(id:string)=>hierarchy(id).map(n=>n.name).join(' › ');
let currentPath:string[]=[];
export const matchesPath=(id:string,path:string[])=>{
  const nodes=hierarchy(id);
  return path.every((k,i)=>nodes[i]?.key===k);
};
/**
 * Niveaux communs à toutes les équipes visibles (ex. COPM › CPO pour le chef de service de CPO) :
 * ils ne laissent aucun choix, le périmètre affiché part donc d'en dessous.
 */
export function fixedPath(): string[] {
  const ids=allowedTeams();
  if(ids.length<2) return [];
  const hs=ids.map(hierarchy), out:string[]=[];
  for(let i=0;;i++){
    const k=hs[0][i]?.key;
    // on garde toujours au moins un niveau à choisir sous le préfixe
    if(!k || hs.some(h=>h[i]?.key!==k || h.length<=i+1)) return out;
    out.push(k);
  }
}
export function selectedPath() {
  const ids=allowedTeams();
  if(currentPath.length && !ids.some(id=>matchesPath(id,currentPath))) currentPath=[];
  const fixe=fixedPath();
  return currentPath.length>fixe.length ? currentPath : fixe;
}
export function selectPath(path:string[]) {
  currentPath=path;
}
export function selectTeam(id:string) {
  selectPath(hierarchy(id).map(n=>n.key));
}
export function scopeTeams() {
  const ids=allowedTeams();
  if(!currentPath.length) return ids;
  const filtered=ids.filter(t=>matchesPath(t,currentPath));
  if(filtered.length) return filtered;
  currentPath=[]; return ids;
}
export function scopeName(){
  const path=selectedPath(),id=scopeTeams()[0];
  return id && path.length ? hierarchy(id).slice(0,path.length).map(n=>n.name).join(' › ') : '';
}

/** Dans le nuage GF/NR, manager et manager de managers voient des points anonymes. */
export const anonPts = () => ['manager', 'mdm', 'lecteur'].includes(user().role);
export const canSee = (n: string) => !!EMP[n] && scopeTeams().includes(EMP[n].team);
export const scopeEmps = () => {
  const t = scopeTeams();
  return E.filter((e) => t.includes(e.team));
};
export const inScope = (nni: string) => !!EMP[nni] && scopeTeams().includes(EMP[nni].team);
export const gm = (nni: string, t: MType): Measure | undefined => S.m[nni + ':' + t];
export const vv = (nni: string, t: MType) => {
  const m = gm(nni, t);
  return m ? m.val : t === 'gf' ? false : 0;
};
export const units = (m: { t: MType; val: number | boolean | undefined }) =>
  m.t === 'nr' || m.t === 'rs' ? +(m.val || 0) || 0 : m.t === 'gf' ? (m.val ? 2 : 0) : 0;
export const amount = (m: Measure) =>
  TYPES[m.t].env === 'nr' ? units(m) : m.t === 'jd' ? jddEur(m.nni, +m.val) : +m.val || 0;
/**
 * Assiette du taux d'une prime : la RVI se calcule sur la « Masse salariale RVI » et la PVPA sur la « Masse
 * salariale PVPA » de l'extraction, projetées sur l'année. Sans ces colonnes (démo, NS), on prend le fixe.
 */
export function primeBase(nni: string, t?: MType): number {
  const e = EMP[nni],
    b = t === 'pp' ? e.msrvi : t === 'pe' ? e.mspv : null;
  return b && b > 0 ? Math.round((b * 12) / moisMasse()) : e.fixe;
}
/**
 * L'extraction est faite avant la fin de l'année : ses masses RVI et PVPA ne couvrent que les premiers mois.
 * On les projette sur 12 mois (× 12 / mois couverts). 10 mois par défaut, réglable dans Paramètres > Référentiels.
 */
export const moisMasse = () => camp().moisMasse || 10;
/** Libellé de l'assiette, pour l'unité affichée à côté du taux. */
export function baseLib(nni: string, t?: MType): string {
  const e = EMP[nni];
  if (t === 'pp' && e.msrvi && e.msrvi > 0) return 'de la masse RVI';
  if (t === 'pe' && e.mspv && e.mspv > 0) return 'de la masse PVPA';
  return 'du fixe';
}
/** Taux en % : sur le fixe pour une augmentation, sur l'assiette de la prime pour la RVI et la PVPA. */
export const rate = (nni: string, eur: number, t?: MType) => (eur / primeBase(nni, t)) * 100;
/* ---------- JDD (salariés hors forfait jours) ---------- */

/**
 * Le salarié est-il au forfait jours ? Correction des RH d'abord, puis la colonne de l'extraction,
 * sinon le collège : les cadres sont au forfait jours, la maîtrise et l'exécution non. Sans collège
 * (démo), un GF de 12 ou plus vaut cadre ; un non statutaire est compté au forfait jours.
 */
export function forfait(nni: string): boolean {
  return forfaitBase(nni);
}
/** Forfait jours sans la correction des RH : colonne de l'extraction, sinon collège, sinon GF. */
function forfaitBase(nni: string): boolean {
  const e = EMP[nni];
  if (!e) return true;
  if (e.fj != null) return e.fj;
  // code DATA, position 4 : PVPA = forfait jours, JDD = hors forfait
  const a = dataOf(nni)?.autonomie;
  if (a === 'pvpa' || a === 'jdd') return a === 'pvpa';
  const c = (e.college || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (c) return c.startsWith('cadre');
  return e.ns || e.gf >= 12;
}
/** Libellé du forfait jours hors correction RH, avec sa source. */
export function forfaitSrc(nni: string): string {
  const e = EMP[nni];
  const a = dataOf(nni)?.autonomie;
  const src = e?.fj != null ? '' : a === 'pvpa' || a === 'jdd' ? ', code DATA' : e?.college ? `, collège ${e.college}` : ', estimé';
  return (forfaitBase(nni) ? 'forfait jours' : 'hors forfait') + src;
}
/** Les JDD ne concernent que les salariés qui ne sont pas au forfait jours, sauf si la règle des JDD les ouvre à tous. */
export const jddOk = (nni: string) => primeOk(nni, 'jd');
/** Nombre de jours de la division du salaire mensuel pour valoriser un JDD. */
export const jddDiv = () => (S?.camps?.length ? camp().jddDiv : 0) || 21.67;
/** Valeur d'un JDD : salaire mensuel brut (fixe annuel ÷ 13) ÷ jddDiv(). */
export const jddJour = (nni: string) => EMP[nni].fixe / MOIS / jddDiv();
/** Montant en euros d'un nombre de JDD. */
export const jddEur = (nni: string, j: number) => {
  return Math.round(jddJour(nni) * (+j || 0));
};

export const isMod = (m: Measure) => m.st === 'transmise' && m.sent !== undefined && m.sent !== m.val;
export function disp(t: MType, v: number | boolean | undefined, nni: string) {
  if (t === 'nr') return '+' + (+(v || 0) || 0) + ' NR';
  if (t === 'rs') return '+' + (+(v || 0) || 0) + ' NR stratégique' + ((+(v || 0) || 0) > 1 ? 's' : '');
  if (t === 'jd') {
    const j = +(v || 0) || 0;
    return `${frDec(j)} JDD (${fE(jddEur(nni, j))})`;
  }
  if (t === 'gf') {
    const g = EMP[nni].gf;
    return v ? `GF ${g} à ${g + 1}, +2 NR` : 'Aucun changement de GF';
  }
  return fE(+(v || 0) || 0) + ' (' + fP(rate(nni, +(v || 0) || 0, t)) + ')';
}
export function alerts(m: Measure) {
  const a: string[] = [];
  if (m.t === 'nr' && +m.val >= 3) a.push('3 NR individuels ou plus : justification attendue.');
  if (m.t === 'gf' && m.val && !m.rhOk) {
    const p = plageChg(m.nni);
    if (p) a.push(`Changement de plage (${p.de.m3e} vers ${p.a.m3e}) : à valider par les RH.`);
  }
  if (m.rh) a.push(m.rh);
  return a;
}
export const alertOpen = (m: Measure) => alerts(m).length > 0 && !m.ovr;
/** Alerte RH à traiter : mesure envoyée (ni brouillon ni validée) avec une alerte non levée. */
export const alerteATraiter = (m: Measure) => m.st !== 'brouillon' && m.st !== 'validee' && alertOpen(m);
export const measuresOf = (nni: string) =>
  MTYPES.map((t) => gm(nni, t)).filter((m): m is Measure => !!m && visible(m));
export const scopeMeasures = () => {
  const t = scopeTeams();
  return Object.values(S.m).filter((m) => EMP[m.nni] && t.includes(EMP[m.nni].team) && visible(m));
};
/** La mesure compte-t-elle dans son enveloppe ? Non si la règle de son type l'en sort. */
export const compte = (m: Measure) => regle(m).env;
/** Dotation, proposé et validé d'un dispositif sur un ensemble d'équipes. */
export function env(teamIds: string[], k: EnvKey): EnvTotals {
  let dot = 0,
    prop = 0,
    val = 0;
  teamIds.forEach((id) => (dot += dotOf(id, k)));
  if (k === 'rs') {
    // réserve de l'unité : la même quel que soit le périmètre affiché
    if (!canRes()) return { dot: 0, prop: 0, val: 0 };
    dot = +camp().cfg.rs.v['*'] || 0;
    Object.values(S.m).forEach((m) => {
      if (m.t !== 'rs' || !m.val || !EMP[m.nni] || !compte(m)) return;
      prop += units(m);
      if (m.st === 'validee') val += units(m);
    });
    return { dot, prop, val };
  }
  if (k === 'gl') {
    // en année pleine : NR et GF des statutaires, augmentations des non statutaires
    Object.values(S.m).forEach((m) => {
      if (!['nr', 'gf', 'ai'].includes(m.t) || !m.val || !EMP[m.nni] || !teamIds.includes(EMP[m.nni].team)) return;
      if (!compte(m)) return;
      const a = deltaFull(m);
      prop += a;
      if (m.st === 'validee') val += a;
    });
    return { dot, prop, val };
  }
  Object.values(S.m).forEach((m) => {
    if (TYPES[m.t].env !== k || !EMP[m.nni] || !teamIds.includes(EMP[m.nni].team) || !inCamp(m) || !compte(m)) return;
    const a = amount(m);
    prop += a;
    if (m.st === 'validee') val += a;
  });
  return { dot, prop, val };
}
export function canEdit(nni: string, t: MType) {
  const u = user(),
    m = gm(nni, t);
  if (camp().statut !== 'ouverte') return false;
  // la réserve CODIR est attribuée directement : elle reste modifiable par la Direction et les RH
  if (t === 'rs') return canRes() && !EMP[nni].ns;
  if (m && m.st === 'validee') return false;
  // code DATA (RG-153) : une mesure interdite ne peut plus qu'être retirée
  if (bloqueData(nni, t) && !(m && m.val)) return false;
  // primes : seules celles du profil ; une prime déjà saisie hors profil reste visible et peut être retirée
  if ((t === 'pp' || t === 'pe' || t === 'jd') && !primeOk(nni, t) && !(m && m.val)) return false;
  if (myTeams(u).includes(EMP[nni].team))
    return !!m && m.st === 'renvoyee' ? true : !saisieBloquee(EMP[nni].team);
  if (u.role === 'manager') return false;
  // la personne qui a le dossier de l'équipe en main peut ajuster une mesure avant de valider le dossier
  return pendingFor(EMP[nni].team) === u.id && !!m && m.st === 'transmise';
}
/** Part de l'année restant après la date d'effet (proratisation au jour). */
export const yearFrac = (d: string) => {
  if (!d) return 0;
  const x = pd(d),
    end = new Date(Y(), 11, 31),
    st = new Date(Y(), 0, 1);
  if (x < st) return 1;
  if (x > end) return 0;
  return (Math.round((end.getTime() - x.getTime()) / 864e5) + 1) / 365;
};
/** Surcoût annuel brut en année pleine d'une mesure pérenne. */
export const deltaFull = (m: Measure) => {
  const e = EMP[m.nni],
    k = kSal(e);
  if (!inCamp(m)) return 0;
  if (m.t === 'ai') return Math.round(+m.val || 0);
  if (m.t === 'gf') return m.val ? Math.round((sal(lvl(e.nr, 2), e.ech) - sal(e.nr, e.ech)) * k) : 0;
  if (m.t === 'rs') {
    const b2 = lvl(vc(m.nni, 'gf') ? lvl(e.nr, 2) : e.nr, units({ t: 'nr', val: vc(m.nni, 'nr') }));
    return Math.round((sal(lvl(b2, units(m)), e.ech) - sal(b2, e.ech)) * k);
  }
  if (m.t !== 'nr') return 0;
  const b = vc(m.nni, 'gf') ? lvl(e.nr, 2) : e.nr;
  return Math.round((sal(lvl(b, units(m)), e.ech) - sal(b, e.ech)) * k);
};
/* ---------- SNB, échelon et projection de l'année ---------- */

/** Taux de revalorisation du SNB de la campagne, en %. */
export const snb = () => camp().snb || 0;
/** Date d'effet du SNB : à défaut, celle des avancements. */
export const snbEffet = () => camp().snbEffet || camp().effet;

export interface EchPass {
  de: number;
  a: number;
  date: string;
}
/** Passage d'échelon prévu pendant l'année de la campagne, d'après la date du prochain échelon. */
export function echPass(nni: string): EchPass | null {
  const e = EMP[nni];
  if (!e || e.ns || !e.echNext || e.ech >= 12) return null;
  const y = Y();
  if (e.echNext < `${y}-01-01` || e.echNext > `${y}-12-31`) return null;
  return { de: e.ech, a: e.ech + 1, date: e.echNext };
}

export interface Projection {
  /** Fixe annuel brut actuel. */
  base: number;
  /** Effet en année pleine de chaque élément, au 31 décembre. */
  ech: number;
  mes: number;
  snb: number;
  /** Fixe annuel brut au 31 décembre, tous éléments appliqués. */
  fin: number;
  /** Salaire fixe réellement versé sur l'année, au prorata des dates d'effet. */
  an: number;
  pass: EchPass | null;
}
/**
 * Projection du fixe sur l'année de la campagne : passage d'échelon, mesures de la campagne
 * (à leur date d'effet) et revalorisation du SNB. valOnly : ne compte que les mesures validées.
 * Le SNB s'applique à la grille, donc aux statutaires seulement.
 */
export function projection(nni: string, valOnly = false): Projection {
  const e = EMP[nni],
    y = Y(),
    k = kSal(e),
    K = 1 + snb() / 100,
    d0 = `${y}-01-01`;
  const pick = (t: MType) => {
    const m = gm(nni, t);
    return m && m.val && inCamp(m) && visible(m) && (!valOnly || m.st === 'validee') ? m : undefined;
  };
  const pass = echPass(nni);
  const at = (d: string) => (x: string | undefined) => !!x && x <= d;
  if (e.ns) {
    const m = pick('ai'),
      a = m ? Math.round(+m.val || 0) : 0;
    const an = e.fixe + a * yearFrac(m ? m.date : d0);
    return { base: e.fixe, ech: 0, mes: a, snb: 0, fin: e.fixe + a, an: Math.round(an), pass: null };
  }
  const mn = pick('nr'),
    mg = pick('gf'),
    mr = pick('rs'),
    se = snbEffet();
  const rate = (d: string) => {
    const on = at(d);
    const u = (mn && on(mn.date) ? units(mn) : 0) + (mg && on(mg.date) ? 2 : 0) + (mr && on(mr.date) ? units(mr) : 0);
    const ech = pass && on(pass.date) ? pass.a : e.ech;
    const r = e.fixe + (sal(lvl(e.nr, u), ech) - sal(e.nr, e.ech)) * k;
    return on(se) ? r * K : r;
  };
  // découpage de l'année aux dates de changement
  const cuts = [d0, se, pass?.date, mn?.date, mg?.date, mr?.date]
    .filter((d): d is string => !!d && d >= d0 && d <= `${y}-12-31`)
    .sort();
  const pts = [...new Set(cuts)];
  let an = 0;
  pts.forEach((d, i) => {
    const f = yearFrac(d) - (i + 1 < pts.length ? yearFrac(pts[i + 1]) : 0);
    an += rate(d) * f;
  });
  const fin = rate(`${y}-12-31`);
  const u = (mn ? units(mn) : 0) + (mg ? 2 : 0) + (mr ? units(mr) : 0),
    ech = pass ? pass.a : e.ech;
  const r1 = e.fixe + (sal(e.nr, ech) - sal(e.nr, e.ech)) * k,
    r2 = e.fixe + (sal(lvl(e.nr, u), ech) - sal(e.nr, e.ech)) * k;
  return {
    base: e.fixe,
    ech: Math.round(r1 - e.fixe),
    mes: Math.round(r2 - r1),
    snb: Math.round(fin - r2),
    fin: Math.round(fin),
    an: Math.round(an),
    pass,
  };
}

/** Somme des projections du périmètre : masse fixe actuelle, effets et masse au 31 décembre. */
export function masseProj(valOnly = false, team = '') {
  const t = { base: 0, ech: 0, mes: 0, snb: 0, fin: 0, an: 0, nPass: 0 };
  scopeEmps().filter(e => !team || e.team === team).forEach((e) => {
    const p = projection(e.nni, valOnly);
    t.base += p.base;
    t.ech += p.ech;
    t.mes += p.mes;
    t.snb += p.snb;
    t.fin += p.fin;
    t.an += p.an;
    if (p.pass) t.nPass++;
  });
  return t;
}

/* ---------- tableau de bord de l'accueil ---------- */

/* ---------- primes de l'an dernier ---------- */

/**
 * Prime versée l'an dernier (RVI ou PVPA) : montant et taux lus dans l'extraction (RVI A-1, PVPA A-1),
 * sinon retrouvés dans l'historique de la démo. null si rien n'est connu.
 */
export function primeA1(nni: string, t: 'pp' | 'pe'): { eur: number; pct: number } | null {
  const e = EMP[nni];
  if (!e) return null;
  const eur0 = t === 'pp' ? e.rvim : e.pvm,
    tx0 = t === 'pp' ? e.rvit : e.pvt;
  const pctOf = (x: number) => (x > 0 && x < 1 ? x * 100 : x);
  if (eur0 != null || tx0 != null) {
    const b = primeBase(nni, t),
      eur = eur0 ?? (b * pctOf(tx0 || 0)) / 100;
    return { eur: Math.round(eur), pct: tx0 != null ? pctOf(tx0) : b ? (eur / b) * 100 : 0 };
  }
  const re = t === 'pp' ? /^(?:Prime de performance|RVI) ([\d\s\u202f\u00a0]+) €/ : /^(?:Prime exceptionnelle|PVPA) ([\d\s\u202f\u00a0]+) €/;
  const h = e.hist.find((x) => +x[0] === Y() - 1 && re.test(x[1]));
  if (!h) return null;
  const eur = +h[1].match(re)![1].replace(/\D/g, '');
  return { eur, pct: rate(nni, eur, t) };
}

/* ---------- plages de GF ---------- */

/** Plages de GF par position M3E, reprises de la feuille Data de l'outil Excel actuel. */
export const PLAGES0: Plage[] = [
  { m3e: 'A', min: 17, max: 19 },
  { m3e: 'B', min: 15, max: 17 },
  { m3e: 'C', min: 13, max: 15 },
  { m3e: 'D', min: 11, max: 13 },
  { m3e: 'E', min: 10, max: 12 },
  { m3e: 'F', min: 9, max: 11 },
  { m3e: 'G', min: 7, max: 9 },
  { m3e: 'H', min: 3, max: 7 },
  { m3e: 'I', min: 1, max: 4 },
];
export const plages = () => camp().plages || PLAGES0;
export function setPlage(m3e: string, f: 'min' | 'max', v: number) {
  snap();
  const c = camp();
  c.plages = plages().map((p) => (p.m3e === m3e ? { ...p, [f]: Math.max(1, Math.min(25, Math.round(v))) } : p));
  trace(`Référentiels · plage ${m3e}, GF ${f === 'min' ? 'mini' : 'maxi'} : ${c.plages.find((p) => p.m3e === m3e)![f]}`);
  save();
}
/**
 * Plage d'un salarié : sa position M3E si l'extraction la donne, sinon la plage la plus basse qui contient
 * son GF (cas de la démo).
 */
export function plageOf(nni: string): Plage | null {
  const e = EMP[nni];
  if (!e || e.ns) return null;
  const L = plages(),
    k = (e.m3e || '').trim().toUpperCase().charAt(0);
  const p = L.find((x) => x.m3e === k);
  if (p) return p;
  const c = L.filter((x) => e.gf >= x.min && e.gf <= x.max).sort((a, b) => a.max - b.max);
  return c[0] || null;
}
/** Plages possibles pour le GF visé par un changement de GF (deux quand le GF est à cheval). */
export const plagesCibles = (nni: string) => {
  const g = EMP[nni].gf + 1;
  return plages()
    .filter((x) => g >= x.min && g <= x.max)
    .sort((a, b) => a.max - b.max);
};
/** Plage visée : celle choisie par le manager, sinon la plage actuelle si elle contient le nouveau GF. */
export function plageCible(nni: string): Plage | null {
  const L = plagesCibles(nni),
    m = gm(nni, 'gf'),
    cur = plageOf(nni);
  return L.find((x) => x.m3e === m?.plage) || L.find((x) => x.m3e === cur?.m3e) || L[0] || null;
}
/** Le changement de GF fait-il changer de plage ? Renvoie la plage actuelle et la plage visée. */
export function plageChg(nni: string): { de: Plage; a: Plage } | null {
  const de = plageOf(nni),
    a = plageCible(nni);
  return de && a && de.m3e !== a.m3e ? { de, a } : null;
}
/** Le manager choisit la plage visée par le changement de GF. */
export function setPlageCible(nni: string, m3e: string, notify: Notify) {
  if (!canEdit(nni,'gf')) return;
  const m = gm(nni, 'gf');
  if (!m || m.st === 'validee' || !plagesCibles(nni).some((x) => x.m3e === m3e)) return;
  snap();
  const b = plageCible(nni)?.m3e || '';
  m.plage = m3e;
  m.rhOk = false;
  logM(m, 'Plage visée modifiée', b, m3e);
  save();
  notify(plageChg(nni) ? 'Changement de plage, à valider par les RH.' : 'Plage enregistrée.', true);
}

/* ---------- référentiel de l'année : onglet Data du fichier Paramètre (spec 003) ---------- */

const REF_DEF = ref0();
/** Référentiel d'une campagne : le sien s'il a été importé ou modifié, sinon les valeurs du fichier 2026. */
export const refC = (c: Campaign | undefined = S ? camp() : undefined): Referentiel => c?.ref || REF_DEF;
/** L'administrateur et les RH modifient le référentiel, campagne non clôturée (RG-131). */
export const canRef = () => canAdm() && camp().statut !== 'cloturee';
/** Référentiel modifiable de la campagne en cours (copie des valeurs par défaut au premier changement). */
function refMut(): Referentiel {
  const c = camp();
  if (!c.ref) c.ref = structuredClone(REF_DEF);
  return c.ref;
}
/** Applique un changement du référentiel : contrôle des droits, annulation, historique, barème recalculé. */
function refSet(txt: string, f: (r: Referentiel) => void): boolean {
  if (!canRef()) return false;
  snap();
  f(refMut());
  trace(`Référentiels · ${txt}`);
  applyCamp();
  save();
  return true;
}
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, isFinite(v) ? v : a));
export const setRefSnb = (v: number) => refSet(`SNB de base : ${frDec(v)} €`, (r) => (r.snb = borne(v, 1, 10000)));
export const setCoeffNR = (nr: number, v: number) =>
  refSet(`coefficient du NR ${nr} : ${frDec(v)}`, (r) => (r.coeffNR[nr] = borne(v, 1, 10000)));
export const setCoeffEch = (e: number, v: number) =>
  refSet(`coefficient de l’échelon ${e} : ${frDec(v)}`, (r) => (r.coeffEch[e] = borne(v, 0.1, 10)));
export const setNrGF = (gf: number, f: 'min' | 'max', v: number) =>
  refSet(`GF ${gf}, NR ${f === 'min' ? 'mini' : 'maxi'} : ${Math.round(v)}`, (r) => {
    r.nrGF[gf] = { ...(r.nrGF[gf] || { min: 0, max: 370 }), [f]: borne(Math.round(v), 0, 1000) };
  });
export const setDisp = (d: string, f: 'taux' | 'max' | 'rub', v: string | number) =>
  refSet(`${d}, ${f === 'taux' ? 'taux' : f === 'max' ? 'taux maximum' : 'rubrique de paie'} : ${typeof v === 'number' ? frDec(v) : v}`, (r) => {
    const x = (r.disp[d] = r.disp[d] || { taux: 0, max: 15, rub: '' });
    if (f === 'rub') x.rub = String(v).trim();
    else x[f] = borne(+v, 0, 100);
    // le taux du référentiel remplace l'ancien réglage par campagne
    if (f === 'taux' && camp().rvi) delete camp().rvi![d];
  });
export const setPasNR = (v: number) => refSet(`pas NR moyen : ${frDec(v)} %`, (r) => (r.pasNR = borne(v, 0, 100)));
export const setBasSalaire = (v: number) =>
  refSet(`plafond bas salaire : ${v > 0 ? fE(v) : 'non renseigné'}`, (r) => (r.basSalaire = borne(Math.round(v), 0, 1e7)));
export const setAge = (code: string, f: 'min' | 'lib', v: string | number) =>
  refSet(`tranche d’âge ${code} : ${v}`, (r) => {
    const t = r.ages.find((a) => a.code === code);
    if (!t) return;
    if (f === 'lib') t.lib = String(v).trim() || t.lib;
    else t.min = borne(Math.round(+v), 0, 100);
  });
export const setCsp = (k: 'em' | 'cadre', unite: string, v: string) =>
  !DEMO_PUBLIQUE &&
  refSet(`CSP ${k === 'em' ? 'exécution-maîtrise' : 'cadres'} de l’unité ${unite} : ${v.trim() || 'aucun'}`, (r) => {
    r.csp = r.csp || { em: {}, cadre: {} };
    if (v.trim()) r.csp[k][unite] = v.trim();
    else delete r.csp[k][unite];
  });
export const setMotifs = (l: string[]) =>
  refSet('motifs d’anomalie', (r) => (r.motifs = [...new Set(l.map((x) => x.trim()).filter(Boolean))]));
export const setTuto = (i: number, f: 'lib' | 'url', v: string) =>
  !DEMO_PUBLIQUE &&
  !(f === 'url' && v.trim() && !/^https:\/\//i.test(v.trim())) &&
  refSet(`lien d’aide ${i + 1}`, (r) => {
    r.tutos = r.tutos || [];
    const t = (r.tutos[i] = r.tutos[i] || { lib: '', url: '' });
    t[f] = v.trim();
    r.tutos = r.tutos.filter((x) => x.lib || x.url);
  });

/** Bilan d'un import du fichier Paramètre : une ligne par partie qui change, avant et après. */
export function bilanParametres(l: LectureParametres): string[] {
  const r = refC(),
    out: string[] = [];
  const nb = (o: object | undefined) => Object.keys(o || {}).length;
  const diff = <T,>(a: Record<string, T>, b: Record<string, T>) =>
    Object.keys({ ...a, ...b }).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).length;
  if (l.snb != null)
    out.push(l.snb === r.snb && l.annee === r.annee ? `SNB ${l.annee} : ${frDec(l.snb)} €, inchangé.` : `SNB : ${frDec(r.snb)} € (${r.annee}) devient ${frDec(l.snb)} € (${l.annee ?? r.annee}).`);
  if (l.coeffNR) out.push(`Coefficients par NR : ${nb(l.coeffNR)} niveaux, ${diff(r.coeffNR, l.coeffNR)} modifié(s).`);
  if (l.coeffEch) out.push(`Coefficients par échelon : ${nb(l.coeffEch)} échelons, ${diff(r.coeffEch, l.coeffEch)} modifié(s).`);
  if (l.nrGF) out.push(`NR mini et maxi : ${nb(l.nrGF)} GF, ${diff(r.nrGF, l.nrGF)} modifié(s).`);
  if (l.disp)
    out.push(
      `Taux des primes : ${Object.entries(l.disp)
        .map(([d, x]) => `${d} ${frDec(x.taux)} % (max. ${frDec(x.max)} %)${r.disp[d] && r.disp[d].taux !== x.taux ? `, avant ${frDec(r.disp[d].taux)} %` : ''}`)
        .join(' ; ')}.`,
    );
  if (l.plages) out.push(`Plages M3E : ${l.plages.length} positions, ${l.plages.filter((p) => !plages().some((q) => q.m3e === p.m3e && q.min === p.min && q.max === p.max)).length} modifiée(s).`);
  if (l.pasNR != null) out.push(`Pas NR moyen : ${frDec(l.pasNR)} %.`);
  if (l.basSalaire != null) out.push(`Plafond bas salaire : ${l.basSalaire > 0 ? fE(l.basSalaire) : 'non renseigné dans le fichier'}.`);
  if (l.ages) out.push(`Tranches d’âge : ${l.ages.length}.`);
  if (l.csp) out.push(`Unités et CSP : ${new Set([...Object.keys(l.csp.em), ...Object.keys(l.csp.cadre)]).size} unités.`);
  if (l.motifs) out.push(`Motifs d’anomalie : ${l.motifs.length}.`);
  if (l.tutos) out.push(`Liens d’aide : ${l.tutos.length}.`);
  if (l.interco) out.push(`Intercomparaison des salaires : ${Object.keys(l.interco).length} profils (plage M3E × tranche d’âge).`);
  if (l.ich) out.push(`Macro-emplois ICH : ${Object.keys(l.ich).length} emplois.`);
  return out;
}

/** Remplace les parties lues du référentiel par celles du fichier (RG-132). Les salariés et les mesures ne changent pas. */
export function commitParametres(file: string, l: LectureParametres): boolean {
  if (DEMO_PUBLIQUE || !canRef()) return false;
  snap();
  const r = refMut(),
    c = camp();
  const { plages: pl, ...rest } = l;
  Object.assign(r, structuredClone(rest));
  if (pl) c.plages = pl;
  // les taux du fichier font foi : les anciens réglages par campagne sont abandonnés
  if (l.disp) delete c.rvi;
  r.src = { file, at: now() };
  trace(`Référentiels · fichier Paramètre importé (${file})`);
  applyCamp();
  save();
  return true;
}

/** Dispositifs de RVI du référentiel (hors PVPA), complétés par ceux rencontrés dans l'extraction. */
export const dispositifsRVI = () =>
  [...new Set([...Object.keys(refC().disp).filter((d) => d !== PVPA), ...E.map((x) => rviEff(x)).filter(Boolean)])].sort();
/** Taux d'enveloppe de RVI par dispositif : le taux réglementaire du référentiel. */
export const RVI_TAUX: Record<string, number> = Object.fromEntries(
  Object.entries(REF_DEF.disp).filter(([d]) => d !== PVPA).map(([d, x]) => [d, x.taux]),
);
export const rviTaux = (d: string) => camp().rvi?.[d] ?? refC().disp[d]?.taux ?? 0;
export function setRviTaux(d: string, v: number) {
  setDisp(d, 'taux', Math.max(0, Math.min(30, v)));
}
/** Taux maximum d'une prime pour un salarié : celui de son dispositif de RVI, ou celui de la PVPA (RG-135). */
export function tauxMax(nni: string, t: MType): { max: number; d: string } | null {
  const e = EMP[nni];
  if (!e) return null;
  const d = t === 'pp' ? dispRVI(nni) : t === 'pe' ? primePV(nni) || PVPA : '';
  const x = d ? refC().disp[d] : undefined;
  return x && x.max > 0 ? { max: x.max, d: libPrime(d) } : null;
}

/* ---------- profils de primes (spec 004) ---------- */

/** Prime « JDD » des profils : les jours de déplacement, comptés dans l'enveloppe PVPA. */
export const JDD = 'JDD';
/** Profils fictifs de la démonstration (aucun profil n'est livré en entreprise). */
export const PROFILS_DEMO = (): Profil[] => [
  { id: 'p-fj', nom: 'Cadre au forfait jours', regle: { statut: 'st', fj: true }, primes: ['RPC', PVPA], demo: true },
  { id: 'p-c99', nom: 'Cadre 99', regle: { statut: 'st', college: 'cadre', fj: false }, primes: ['RPEM', PVPA, JDD], demo: true },
  { id: 'p-em', nom: 'Exécution-maîtrise', regle: { statut: 'st', fj: false }, primes: ['RPEM', PVPA, JDD], demo: true },
];
export const profils = (): Profil[] => S?.profils || [];

/* ---------- codification DATA de l'extraction ---------- */

/** Code DATA décodé d'un salarié (null sans code de 17 caractères). */
export const dataOf = (nni: string): CodeData | null => decodeData(EMP[nni]?.code);
/** Valeur « sans RVI » du critère dispositif d'un profil. */
export const SANS_RVI = 'AUCUN';
/** Dispositif de RVI d'un salarié d'après l'extraction : position 3 du code DATA, sinon la colonne « Dispositif de RVI ». */
export function rviEff(e: Employee): string {
  const d = decodeData(e.code)?.rvi;
  if (d != null) return d;
  const x = (e.rvid || '').trim();
  return /^non\s*[ée]ligible$|^aucun/i.test(x) ? '' : x;
}
/** Autonomie d'un salarié (position 4 du code DATA) ; null sans code. */
export const autonomieOf = (e: Employee): Autonomie | null => decodeData(e.code)?.autonomie ?? null;
/**
 * Pourquoi le code DATA interdit cette mesure au salarié (RG-153), ou null : parti ou blanchi, rien ;
 * position 2 à N, ni NR, ni GF, ni augmentation ; longue maladie O1, ni RVI ni PVPA ; position 13, aucune prime.
 */
export function bloqueData(nni: string, t: MType): string | null {
  const d = dataOf(nni);
  if (!d) return null;
  if (d.parti) return 'salarié parti ou blanchi';
  if (!d.mesures && (t === 'nr' || t === 'gf' || t === 'ai' || t === 'rs')) return 'non éligible aux mesures salariales';
  if (d.primesNeutres && (t === 'pp' || t === 'pe' || t === 'jd')) return 'RVI, JDD et PVPA neutralisés';
  if (d.lmNeutre && (t === 'pp' || t === 'pe')) return 'longue maladie : RVI et PVPA neutralisées';
  return null;
}
/**
 * Profils pré-créés à l'import d'après les codes DATA (RG-152) : un par couple dispositif de RVI et autonomie trouvé
 * dans le fichier, primes déjà cochées. Un profil qui a déjà la même règle n'est pas recréé.
 */
function creerProfilsData(emps: { code?: string }[]): string[] {
  const D = refC().disp,
    vus = new Map<string, { rvi: string; aut: Autonomie }>();
  emps.forEach((x) => {
    const d = decodeData(x.code);
    if (!d || d.rvi == null || !d.autonomie) return;
    vus.set(`${d.rvi}|${d.autonomie}`, { rvi: d.rvi, aut: d.autonomie });
  });
  const crees: string[] = [];
  const l = profils().map((p) => ({ ...p, regle: { ...p.regle }, primes: [...p.primes] }));
  [...vus.values()]
    .sort((a, b) => (a.rvi || 'ZZ').localeCompare(b.rvi || 'ZZ') || a.aut.localeCompare(b.aut))
    .forEach(({ rvi, aut }) => {
      const rv = rvi || SANS_RVI;
      const meme = l.some((p) => {
        const k = Object.keys(p.regle).filter((x) => p.regle[x as keyof RegleProfil] != null);
        return k.length === 2 && p.regle.rvid === rv && p.regle.autonomie === aut;
      });
      if (meme) return;
      const nom = nomProfilCode(rvi, aut);
      l.push({
        id: `p-data-${rvi || 'sans'}-${aut}`.toLowerCase(),
        nom,
        regle: { rvid: rv, autonomie: aut },
        primes: primesDuCode(rvi, aut).filter((d) => d === JDD || D[d]),
        data: true,
      });
      crees.push(nom);
    });
  if (crees.length) S.profils = l;
  return crees;
}
const sansAccent = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Le salarié répond-il à la règle d'un profil ? Chaque critère renseigné doit correspondre (RG-142). */
export function regleOk(e: Employee, r: RegleProfil): boolean {
  if (r.statut && (r.statut === 'ns') !== !!e.ns) return false;
  if (r.fj != null && forfait(e.nni) !== r.fj) return false;
  if (r.college) {
    const c = e.college ? sansAccent(e.college).startsWith('cadre') : forfait(e.nni);
    if ((r.college === 'cadre') !== c) return false;
  }
  if (r.rvid && sansAccent(rviEff(e)) !== (r.rvid === SANS_RVI ? '' : sansAccent(r.rvid))) return false;
  if (r.autonomie && autonomieOf(e) !== r.autonomie) return false;
  return true;
}
/** Profil d'un salarié : la correction des RH, sinon le premier profil dont la règle correspond (RG-142). */
export function profilOf(nni: string): Profil | null {
  const e = EMP[nni];
  if (!e) return null;
  const c = S?.profEmp?.[nni];
  if (c != null) return profils().find((p) => p.id === c) || null;
  return profils().find((p) => regleOk(e, p.regle)) || null;
}
/** Le profil du salarié vient-il d'une correction des RH ? */
export const profilCorrige = (nni: string) => S?.profEmp?.[nni] != null;
/** Primes du profil d'un salarié qui existent dans le catalogue (et « JDD »). */
export const primesOf = (nni: string): string[] => {
  const p = profilOf(nni),
    D = refC().disp;
  return p ? p.primes.filter((d) => d === JDD || D[d]) : [];
};
const primeEnv = (nni: string, env: 'rvi' | 'pvpa') =>
  primesOf(nni).find((d) => d !== JDD && envPrime(d, refC().disp[d]) === env) || '';
/** Prime de RVI du salarié selon son profil. */
export const primeRVI = (nni: string) => primeEnv(nni, 'rvi');
/** Prime de l'enveloppe PVPA du salarié selon son profil. */
export const primePV = (nni: string) => primeEnv(nni, 'pvpa');
/** Dispositif de RVI d'un salarié : celui de son profil, qui fait foi, sinon celui de l'extraction. */
export const dispRVI = (nni: string) => (profilOf(nni) ? primeRVI(nni) : EMP[nni] ? rviEff(EMP[nni]) : '');
/** Le manager peut-il proposer cette prime au salarié ? Seules les primes de son profil (RG-143). */
export function primeOk(nni: string, t: MType): boolean {
  if (t === 'pp') return !!primeRVI(nni);
  if (t === 'pe') return !!primePV(nni);
  if (t === 'jd') return primesOf(nni).includes(JDD);
  return true;
}
/** Libellé de la prime d'un salarié : le dispositif (« RPC », « PVPA »), sinon l'enveloppe. */
export function primeLib(nni: string, t: MType): string {
  const d = t === 'pp' ? primeRVI(nni) || EMP[nni]?.rvid : t === 'pe' ? primePV(nni) : '';
  return d ? libPrime(d) : TYPES[t].lib;
}
/** Les RH et l'administrateur gèrent les profils et les primes, campagne non clôturée (RG-141). */
export const canProf = () => canRef();
function profMut(txt: string, f: (l: Profil[]) => void): boolean {
  if (!canProf()) return false;
  snap();
  S.profils = profils().map((p) => ({ ...p, regle: { ...p.regle }, primes: [...p.primes] }));
  f(S.profils);
  trace(`Profils · ${txt}`);
  save();
  return true;
}
export function addProfil(nom: string): string | null {
  const n = nom.trim();
  if (!n) return null;
  const id = 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  return profMut(`création du profil « ${n} »`, (l) => l.push({ id, nom: n, regle: {}, primes: [] })) ? id : null;
}
export const renameProfil = (id: string, nom: string) =>
  !!nom.trim() && profMut(`profil renommé « ${nom.trim()} »`, (l) => l.forEach((p) => p.id === id && (p.nom = nom.trim())));
export const setRegleProfil = <K extends keyof RegleProfil>(id: string, k: K, v: RegleProfil[K] | undefined) =>
  profMut(`règle du profil « ${profils().find((p) => p.id === id)?.nom} »`, (l) => {
    const p = l.find((x) => x.id === id);
    if (!p) return;
    if (v == null || v === '') delete p.regle[k];
    else p.regle[k] = v;
  });
export const togglePrime = (id: string, d: string, on: boolean) =>
  profMut(`profil « ${profils().find((p) => p.id === id)?.nom} » : ${libPrime(d)} ${on ? 'cochée' : 'décochée'}`, (l) => {
    const p = l.find((x) => x.id === id);
    if (!p) return;
    p.primes = on ? [...new Set([...p.primes, d])] : p.primes.filter((x) => x !== d);
  });
export const moveProfil = (id: string, dir: -1 | 1) =>
  profMut('ordre des profils', (l) => {
    const i = l.findIndex((p) => p.id === id),
      j = i + dir;
    if (i < 0 || j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
  });
export const delProfil = (id: string) =>
  profMut(`suppression du profil « ${profils().find((p) => p.id === id)?.nom} »`, (l) => {
    const i = l.findIndex((p) => p.id === id);
    if (i >= 0) l.splice(i, 1);
    if (S.profEmp) for (const n in S.profEmp) if (S.profEmp[n] === id) delete S.profEmp[n];
  });
/** Correction RH du profil d'un salarié (null : retour à la règle ; '' : aucun profil). Conservée au réimport. */
export function setProfilEmp(nnis: string[], id: string | null): boolean {
  const l = nnis.filter((n) => EMP[n]);
  if (!l.length || (id && !profils().some((p) => p.id === id))) return false;
  const nom = id == null ? 'selon la règle' : id ? `« ${profils().find((p) => p.id === id)!.nom} »` : 'aucun profil';
  if (!canProf()) return false;
  snap();
  S.profEmp = S.profEmp || {};
  l.forEach((n) => (id == null ? delete S.profEmp![n] : (S.profEmp![n] = id)));
  trace(`Profils · ${l.length === 1 ? EMP[l[0]].nom : l.length + ' salariés'} : ${nom}`);
  save();
  return true;
}
/** Ajoute une prime au catalogue (RH) : enveloppe RVI ou PVPA, taux et taux maximum (RG-140). */
export function addPrime(nom: string, env: 'rvi' | 'pvpa', taux: number, max: number, rub: string): boolean {
  const d = nom.trim();
  if (!d || d === JDD || refC().disp[d]) return false;
  return refSet(`prime « ${d} » créée`, (r) => {
    r.disp[d] = { taux: borne(taux, 0, 100), max: borne(max || 15, 0, 100), rub: rub.trim(), env, rh: true };
  });
}
/** Retire une prime créée par les RH (les primes du fichier restent). */
export function delPrime(d: string): boolean {
  if (!refC().disp[d]?.rh) return false;
  return refSet(`prime « ${d} » retirée`, (r) => {
    delete r.disp[d];
  });
}
/** Salariés sans profil, à rattacher par les RH (RG-143). */
export const sansProfil = (ids?: string[]) => E.filter((e) => (!ids || ids.includes(e.team)) && !profilOf(e.nni));

/**
 * Bornes du NR par GF (RG-134) : refuse une mesure dont le NR obtenu dépasse le NR maxi du GF obtenu, ou dont le
 * changement de GF laisse le NR sous le NR mini du nouveau GF. Renvoie le message de refus, ou null.
 */
export function horsBornes(nni: string, t: MType, v: number | boolean): string | null {
  if (!v || (t !== 'nr' && t !== 'gf' && t !== 'rs')) return null;
  const e = EMP[nni];
  if (!e || e.ns) return null;
  const val = (x: MType) => (x === t ? v : vc(nni, x));
  const gfOn = !!val('gf'),
    gfA = e.gf + (gfOn ? 1 : 0),
    nrA = lvl(lvl(gfOn ? lvl(e.nr, 2) : e.nr, +val('nr') || 0), +val('rs') || 0),
    b = refC().nrGF[gfA];
  if (!b) return null;
  if (nrA > b.max && nrA > e.nr) return `Mesure refusée : le NR ${nrA} dépasse le NR maxi du GF ${gfA} (${b.max}).`;
  if (gfOn && nrA < b.min) return `Mesure refusée : le NR ${nrA} reste sous le NR mini du GF ${gfA} (${b.min}).`;
  return null;
}

/** Tranche d'âge d'un salarié (RG-137). */
export const trancheEmp = (nni: string): TrancheAge | null => (EMP[nni] ? trancheOf(refC().ages, age(nni)) : null);
/* ---------- intercomparaison des salaires (spec 005, B5) ---------- */

/** En dessous de cet effectif, l'échantillon n'est pas montré (comme le Zoom salarié de l'outil Excel). */
export const INTERCO_MIN = 10;
/**
 * Première lettre de la clé d'intercomparaison : macro-emploi ICH (K à O) pour un cadre ICH du code DATA dont
 * l'emploi est dans le référentiel ; sinon la plage M3E (A à I) ; J sans plage (non statutaires compris).
 */
export function intercoPlage(nni: string): { code: string; lib: string } {
  const e = EMP[nni];
  const ich = dataOf(nni)?.ich ? refC().ich?.[normEmploi(e?.poste)] : undefined;
  if (ich) return { code: ich, lib: `macro-emploi ICH ${ich}` };
  const m = (e?.m3e || '').trim().toUpperCase().charAt(0);
  const p = /^[A-I]$/.test(m) ? m : plageOf(nni)?.m3e;
  return p ? { code: p, lib: `plage ${p}` } : { code: 'J', lib: 'sans plage M3E' };
}
/** Clé à deux lettres : plage (ou macro-emploi ICH) puis tranche d'âge, « Z » pour tout âge. */
export function intercoCle(nni: string, parAge = true): string {
  const t = parAge ? trancheEmp(nni) : null;
  return intercoPlage(nni).code + (t ? t.code : 'Z');
}
/** Salaire fixe annuel en équivalent temps plein. */
const fixeETP = (e: Employee, v: number) => Math.round(v / (e.coeff && e.coeff > 0 ? e.coeff : 1));
export interface Interco {
  cle: string;
  /** « plage C, 40 à 44 ans ». */
  lib: string;
  /** Référentiel EDF SA importé, salariés de l'unité à défaut ; table fictive dans la démonstration. */
  source: 'ref' | 'unite' | 'demo';
  stat: IntercoStat;
  /** Échantillon trop petit (moins de 10) : rien n'est montré. */
  masque: boolean;
  /** Fixe annuel ETP actuel et au 31 décembre, mesures de la campagne comprises. */
  avant: number;
  apres: number;
}
/** Quantile d'une liste triée (interpolation linéaire, comme CENTILE d'Excel). */
export function quantile(v: number[], q: number): number {
  if (!v.length) return 0;
  const i = (v.length - 1) * q,
    a = Math.floor(i);
  return Math.round(v[a] + (v[Math.min(a + 1, v.length - 1)] - v[a]) * (i - a));
}
/**
 * Intercomparaison du salaire fixe : déciles, quartiles et médiane de l'échantillon de même plage M3E (et même
 * tranche d'âge si parAge), lus dans la table EDF SA du fichier Paramètre ; sans table, calculés sur les
 * salariés de l'unité (RG-157).
 */
export function interco(nni: string, parAge = true): Interco | null {
  const e = EMP[nni];
  if (!e) return null;
  const cle = intercoCle(nni, parAge),
    t = parAge ? trancheEmp(nni) : null,
    lib = intercoPlage(nni).lib + (t ? `, ${t.lib}` : ', tout âge');
  const table = refC().interco;
  let stat: IntercoStat, source: Interco['source'];
  if (table && Object.keys(table).length) {
    source = 'ref';
    stat = table[cle] || { n: 0, d1: 0, q1: 0, med: 0, q3: 0, d9: 0 };
  } else if (!S.imp) {
    // démonstration : table EDF SA fictive, tirée de la médiane des salariés fictifs de la même plage
    source = 'demo';
    const v = E.filter((x) => intercoPlage(x.nni).code === cle[0] && x.fixe > 0)
      .map((x) => fixeETP(x, x.fixe))
      .sort((a, b) => a - b);
    const m0 = quantile(v.length ? v : E.map((x) => fixeETP(x, x.fixe)).sort((a, b) => a - b), 0.5),
      m = Math.round(m0 * (cle[1] === 'Z' ? 1 : 0.9 + 0.02 * Math.max(0, 'ABCDEFGHIJK'.indexOf(cle[1]))));
    stat = { n: cle[1] === 'Z' ? 240 : 30, d1: Math.round(m * 0.82), q1: Math.round(m * 0.9), med: m, q3: Math.round(m * 1.1), d9: Math.round(m * 1.22) };
  } else {
    source = 'unite';
    const v = E.filter((x) => intercoCle(x.nni, parAge) === cle && x.fixe > 0)
      .map((x) => fixeETP(x, x.fixe))
      .sort((a, b) => a - b);
    stat = { n: v.length, d1: quantile(v, 0.1), q1: quantile(v, 0.25), med: quantile(v, 0.5), q3: quantile(v, 0.75), d9: quantile(v, 0.9) };
  }
  const p = projection(nni);
  return { cle, lib, source, stat, masque: stat.n < INTERCO_MIN, avant: fixeETP(e, p.base), apres: fixeETP(e, p.fin) };
}
/** Position d'un salaire dans l'échantillon : « entre le 1er quartile et la médiane ». */
export function positionInterco(v: number, s: IntercoStat): string {
  const b: [number, string][] = [
    [s.d1, 'le 1er décile'],
    [s.q1, 'le 1er quartile'],
    [s.med, 'la médiane'],
    [s.q3, 'le 3e quartile'],
    [s.d9, 'le 9e décile'],
  ];
  if (v < b[0][0]) return 'sous le 1er décile';
  if (v >= b[4][0]) return v === b[4][0] ? 'au 9e décile' : 'au-dessus du 9e décile';
  for (let i = 0; i < 4; i++) if (v < b[i + 1][0]) return v === b[i][0] ? `au niveau ${b[i][1].replace(/^le /, 'du ').replace(/^la /, 'de la ')}` : `entre ${b[i][1]} et ${b[i + 1][1]}`;
  return '';
}

/** Salaire annuel calculé d'un statutaire (barème × 13, temps de travail et majoration compris). */
export const salCalc = (e: Employee) => (e.ns ? e.fixe : Math.round(sal(e.nr, e.ech) * kSal(e)));
/** Bas salaire : statutaire dont le salaire annuel calculé est sous le plafond des RH (RG-136). */
export const basSalaire = (nni: string) => {
  const e = EMP[nni],
    p = refC().basSalaire;
  return !!e && !e.ns && p > 0 && salCalc(e) < p;
};
/** CSP d'un salarié : selon son unité et son collège (cadre ou exécution-maîtrise). Null sans table (RG-138). */
export function cspOf(nni: string): string | null {
  const t = refC().csp,
    e = EMP[nni];
  if (!t || !e) return null;
  const cadre = e.college ? /^cadre/i.test(e.college.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) : forfaitBase(nni);
  return (cadre ? t.cadre : t.em)[(e.uniteCode || '').toUpperCase()] || null;
}
/** Colonnes attendues pour le repérage « Champ manquant », avec leur libellé dans l'extraction. */
const CHAMPS: [keyof Employee, string][] = [
  ['rvid', 'Dispositif de RVI'],
  ['college', 'Collège'],
  ['age', 'Âge'],
  ['uniteCode', 'Unité (Code)'],
];
let champsCache: { n: number; first: string; set: Set<string> } | null = null;
/** Colonnes renseignées pour au moins un salarié : une colonne absente de l'extraction ne signale personne. */
function champsPresents(): Set<string> {
  if (!champsCache || champsCache.n !== E.length || champsCache.first !== E[0]?.nni) {
    const set = new Set<string>();
    CHAMPS.forEach(([k]) => E.some((e) => e[k] != null && e[k] !== '') && set.add(k as string));
    champsCache = { n: E.length, first: E[0]?.nni || '', set };
  }
  return champsCache.set;
}
/**
 * Motifs repérés seuls d'après l'extraction (RG-139), visibles des RH seulement : champ manquant, non statutaire,
 * butée de plage, bas salaire, longue maladie.
 */
export function motifsRH(nni: string): string[] {
  const e = EMP[nni];
  if (!e) return [];
  const out: string[] = [];
  if (S.imp) {
    const p = champsPresents(),
      miss = CHAMPS.filter(([k]) => p.has(k as string) && (e[k] == null || e[k] === '')).map(([, l]) => l);
    if (miss.length) out.push(`Champ manquant : ${miss.join(', ')}`);
  }
  if (e.ns) out.push('Non statutaire');
  else {
    const p = plageOf(nni);
    if (p && e.gf >= p.max) out.push(`Butée de plage (GF ${e.gf}, plage ${p.m3e})`);
    if (basSalaire(nni)) out.push('Bas salaire');
  }
  if (e.lmal) out.push(`Long malade (depuis le ${fD(e.lmal)})`);
  out.push(...signalementsData(dataOf(nni)).filter((x) => !(e.lmal && x.startsWith('Longue maladie (code'))));
  // profils de primes (RG-143)
  const p = profilOf(nni);
  if (!p) out.push('Sans profil de primes');
  else {
    const d = primeRVI(nni);
    const x = rviEff(e);
    if (d && x && sansAccent(x) !== sansAccent(d)) out.push(`Dispositif ${d} du profil, ${x} dans l’extraction`);
  }
  (['pp', 'pe'] as const).forEach((t) => {
    const b = baisseMaternite(nni, t, +vv(nni, t) || 0);
    if (b) out.push(libMaternite(nni, t, b));
  });
  const hors = (['pp', 'pe', 'jd'] as MType[]).filter((t) => vc(nni, t) && !primeOk(nni, t));
  if (hors.length) out.push(`Prime hors profil : ${hors.map((t) => (t === 'jd' ? 'JDD' : TYPES[t].lib)).join(', ')}`);
  return out;
}
/** Les repérages sont réservés aux RH et à l'administrateur. */
export const voitMotifs = () => canAdm();

/** Mesures et bénéficiaires par tranche d'âge, sur le périmètre affiché (reporting RH). */
export function parTranche(): { code: string; lib: string; n: number; ben: number; full: number; pr: number }[] {
  const rows = refC()
    .ages.slice()
    .sort((a, b) => a.min - b.min)
    .map((a) => ({ code: a.code, lib: a.lib, n: 0, ben: 0, full: 0, pr: 0 }));
  const sans = { code: '', lib: 'Âge inconnu', n: 0, ben: 0, full: 0, pr: 0 };
  scopeEmps().forEach((e) => {
    const t = trancheEmp(e.nni),
      row = rows.find((r) => r.code === t?.code) || sans;
    row.n++;
    const ms = measuresOf(e.nni).filter((m) => inCamp(m) && m.val);
    if (ms.length) row.ben++;
    ms.forEach((m) => {
      if (m.t === 'pp' || m.t === 'pe' || m.t === 'jd') row.pr += amount(m);
      else row.full += deltaFull(m);
    });
  });
  return [...rows, ...(sans.n ? [sans] : [])].filter((r) => r.n);
}

/** F, H ou '' à partir de la colonne Sexe. */
export const sexeOf = (e: Employee) => {
  const x = (e.sexe || '').trim().toLowerCase();
  return /^f/.test(x) ? 'F' : /^(m|h)/.test(x) ? 'H' : '';
};

export interface Dash {
  st: { masse: number; dotNR: number; dotEur: number; consNR: number; consEur: number };
  ns: { n: number; dot: number; cons: number };
  masse: { tot: number; hausse: number; dot: number };
  rvi: { k: string; lib: string; masse: number; taux: number; dot: number; cons: number }[];
  pv: { dot: number; taux: number; cons: number };
  /** JDD : salariés hors forfait jours, bénéficiaires, jours et montant proposés (P1 compris). */
  jdd: { elig: number; ben: number; jours: number; eur: number };
  eg: { f: number; h: number; bf: number; bh: number };
}
/** Part de la RVI d'un dispositif (RPC, RPEM…) sur un périmètre : dotation, proposé et validé. */
export interface RviPart extends EnvTotals {
  /** Dispositif (clé du catalogue des primes), '' pour les salariés sans dispositif. */
  d: string;
  lib: string;
  /** Masse RVI des salariés du dispositif (assiette du taux). */
  masse: number;
}
/**
 * RVI par dispositif (RG-148) : la RPC, la RPEM… sont des éléments de la RVI, dont la dotation est leur somme
 * (RG-149). Dotation d'un dispositif : la masse RVI de ses salariés au taux du dispositif, équipe par équipe ;
 * proposé et validé : les RVI de ses salariés. Sans aucun dispositif, une seule part, l'enveloppe RVI.
 */
export function rviParts(ids: string[]): RviPart[] {
  const tot = env(ids, 'pp'),
    emps = E.filter((e) => ids.includes(e.team)),
    pp = Object.values(S.m).filter(
      (m) => m.t === 'pp' && EMP[m.nni] && ids.includes(EMP[m.nni].team) && inCamp(m) && compte(m),
    );
  const keys = [...new Set([...emps.map((e) => dispRVI(e.nni)), ...pp.filter((m) => +m.val).map((m) => dispRVI(m.nni))])]
    .filter((d) => d || emps.some((e) => !dispRVI(e.nni) && pp.some((m) => m.nni === e.nni && +m.val)))
    .sort((a, b) => (!a ? 1 : !b ? -1 : a.localeCompare(b, 'fr')));
  const parts = keys.map((d) => {
    const es = emps.filter((e) => dispRVI(e.nni) === d),
      ms = pp.filter((m) => dispRVI(m.nni) === d);
    return {
      d,
      lib: d ? libPrime(d) : keys.length > 1 ? 'Sans dispositif' : ENVS.pp.lib,
      masse: es.reduce((a, e) => a + primeBase(e.nni, 'pp'), 0),
      dot: 0,
      prop: ms.reduce((a, m) => a + amount(m), 0),
      val: ms.filter((m) => m.st === 'validee').reduce((a, m) => a + amount(m), 0),
    };
  });
  // dotation du dispositif : sa masse RVI au taux individuel de chaque salarié, à défaut au taux du dispositif (RG-74, RG-156) ; une seule part sans dispositif : l'enveloppe RVI
  if (parts.length === 1 && !parts[0].d) parts[0].dot = tot.dot;
  else parts.forEach((p) => (p.dot = p.d ? ids.reduce((a, t) => a + (TEAM[t] ? dotRviDisp(t, p.d) : 0), 0) : 0));
  return parts;
}
/** Libellé d'une mesure pour un salarié : son dispositif pour la RVI (« RPC »), sinon le type. */
export const libMesure = (nni: string, t: MType) => (t === 'pp' || t === 'pe' ? primeLib(nni, t) : TYPES[t].lib);

/**
 * Indicateurs de l'accueil pour un périmètre d'équipes : avancements des statutaires et des non statutaires
 * (P1 et sans priorité), hausse de la masse salariale, RVI par dispositif, PVPA et égalité professionnelle.
 */
export function dash(ids: string[]): Dash {
  const emps = E.filter((e) => ids.includes(e.team)),
    st = emps.filter((e) => !e.ns),
    ms = Object.values(S.m).filter((m) => m.val && EMP[m.nni] && ids.includes(EMP[m.nni].team) && visible(m) && inCamp(m));
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  const masseSt = sum(st.map((e) => e.fixe)),
    nr = env(ids, 'nr'),
    rc = env(ids, 'rc'),
    gl = env(ids, 'gl');
  const consEur = sum(ms.filter((m) => m.t === 'nr' || m.t === 'gf').map(deltaFull));
  // RVI : une part par dispositif (RG-148), dont la somme fait l'enveloppe RVI
  const masseRvi = sum(emps.map((e) => primeBase(e.nni, 'pp'))),
    masse = sum(emps.map((e) => e.fixe)),
    massePv = sum(emps.map((e) => primeBase(e.nni, 'pe')));
  const parts = rviParts(ids);
  const rvi = parts.length
    ? parts.map((p) => ({ k: p.d || 'pp', lib: p.lib, masse: p.masse, taux: p.masse ? (p.dot / p.masse) * 100 : 0, dot: p.dot, cons: p.prop }))
    : [
        (() => {
          const d = env(ids, 'pp');
          return { k: 'pp', lib: ENVS.pp.lib, masse: masseRvi, taux: masseRvi ? (d.dot / masseRvi) * 100 : 0, dot: d.dot, cons: d.prop };
        })(),
      ];
  const pe = env(ids, 'pe'),
    jd = ms.filter((m) => m.t === 'jd');
  const ben = new Set(ms.filter((m) => m.t === 'nr' || m.t === 'gf' || m.t === 'ai' || m.t === 'rs').map((m) => m.nni));
  const cnt = (l: Employee[], s: string) => l.filter((e) => sexeOf(e) === s).length;
  const bl = emps.filter((e) => ben.has(e.nni));
  return {
    st: { masse: masseSt, dotNR: nr.dot, dotEur: Math.round(nr.dot * nrCost()), consNR: nr.prop, consEur },
    ns: { n: emps.length - st.length, dot: rc.dot, cons: rc.prop },
    masse: { tot: masse, hausse: gl.prop, dot: gl.dot },
    rvi,
    pv: { dot: pe.dot, taux: massePv ? (pe.dot / massePv) * 100 : 0, cons: pe.prop },
    jdd: {
      elig: emps.filter((e) => jddOk(e.nni)).length,
      ben: jd.length,
      jours: sum(jd.map((m) => +m.val)),
      eur: sum(jd.map((m) => jddEur(m.nni, +m.val))),
    },
    eg: { f: cnt(emps, 'F'), h: cnt(emps, 'H'), bf: cnt(bl, 'F'), bh: cnt(bl, 'H') },
  };
}

export interface NewSit {
  gf: number | null;
  nr: number | null;
  u: number;
  ai?: number;
  fixe: number;
}
/** Situation après les mesures de la campagne. */
export function newSit(nni: string): NewSit {
  const e = EMP[nni];
  if (e.ns) {
    const a = Math.round(+vc(nni, 'ai') || 0);
    return { gf: null, nr: null, u: 0, ai: a, fixe: e.fixe + a };
  }
  const u = units({ t: 'nr', val: vc(nni, 'nr') }) + (vc(nni, 'gf') ? 2 : 0) + units({ t: 'rs', val: vc(nni, 'rs') });
  const nr = lvl(e.nr, u);
  return {
    gf: e.gf + (vc(nni, 'gf') ? 1 : 0),
    nr,
    u,
    fixe: e.fixe + Math.round((sal(nr, e.ech) - sal(e.nr, e.ech)) * kSal(e)),
  };
}
export interface Pill {
  l: string;
  c: '' | 'rv' | 'mo' | 'va' | 'tr' | 'rev';
}
/** Clé de filtre d'un salarié dans le tableau des propositions. */
export type RowKey = 'todo' | 'none' | 'draft' | 'sent' | 'back' | 'mod' | 'val';
/** Où en est un salarié : à examiner, sans mesure, brouillon, en validation, renvoyé, validé. */
export function stEmp(nni: string): Pill & { k: RowKey } {
  const ms = liveMeasures(nni);
  if (!ms.length) return isRev(nni) ? { l: 'Sans mesure', c: 'rev', k: 'none' } : { l: 'À examiner', c: '', k: 'todo' };
  if (ms.some((m) => m.st === 'renvoyee')) return { l: 'À corriger', c: 'rv', k: 'back' };
  // une mesure modifiée après envoi est aussi « transmise » : la tester d'abord, sinon l'état n'apparaît jamais
  if (ms.some(isMod)) return { l: 'Modifié après envoi', c: 'mo', k: 'mod' };
  if (ms.some((m) => m.st === 'transmise')) return { l: 'En validation', c: 'tr', k: 'sent' };
  if (ms.some((m) => m.st === 'brouillon')) return { l: 'Brouillon', c: '', k: 'draft' };
  if (ms.every((m) => m.st === 'validee')) return { l: 'Validé', c: 'va', k: 'val' };
  const n = ms.filter((m) => m.st === 'validee').length;
  return { l: `${n} sur ${ms.length} validées`, c: 'tr', k: 'sent' };
}
export const stM = (m: Measure): Pill =>
  m.st === 'validee'
    ? { l: 'Validée', c: 'va' }
    : m.st === 'renvoyee'
      ? { l: 'À corriger', c: 'rv' }
      : isMod(m)
        ? { l: 'Modifiée après envoi', c: 'mo' }
        : m.st === 'transmise'
          ? { l: 'En validation', c: 'tr' }
          : { l: 'Brouillon', c: '' };

/* ---------- état initial ---------- */

function seed(): AppState {
  const m: Record<string, Measure> = {},
    L = (d: string, who: string, a: string, b: string, af: string, j?: string): LogEntry => ({
      d,
      who,
      a,
      b,
      af,
      j,
    });
  type Opt = { c?: string; s?: string; sent?: number | boolean; ret?: string; rh?: string; ok?: 1; pri?: 'P1' | 'P2' | 'P3' };
  const add = (nni: string, t: MType, val: number | boolean, date: string, st: Measure['st'], o: Opt = {}) => {
    const k = nni + ':' + t;
    const tm = TEAM[EMP[nni].team];
    const who = t === 'rs' ? 'Inès Gauthier' : tm.mgr;
    const log = [L(o.c || '2 déc. 09:10', who, 'Proposition créée', '', disp(t, val, nni))];
    const x: Measure = { t, nni, val, date, st, log };
    if (needsPri(t) && st !== 'brouillon') x.pri = o.pri || 'P1';
    if (st !== 'brouillon') {
      x.sent = o.sent !== undefined ? o.sent : val;
      log.push(L(o.s || '5 déc. 16:20', who, 'Transmise à la direction', '', disp(t, x.sent, nni)));
    }
    if (o.sent !== undefined && o.sent !== val)
      log.push(L('8 déc. 11:05', tm.mgr, 'Modifiée après transmission', disp(t, o.sent, nni), disp(t, val, nni)));
    if (st === 'validee') log.push(L('9 déc. 17:40', 'Philippe Arnaud', 'Validée', '', ''));
    if (o.ret) {
      x.ret = o.ret;
      log.push(L('9 déc. 17:52', 'Philippe Arnaud', 'Renvoyée au manager', '', '', o.ret));
    }
    if (o.rh) {
      x.rh = o.rh;
      log.push(L('8 déc. 14:30', 'Inès Gauthier', 'Anomalie signalée par les RH', '', '', o.rh));
    }
    if (o.ok) x.rhOk = true;
    m[k] = x;
  };
  const J = '2027-01-01',
    P = '2027-03-01',
    s3 = '3 déc. 10:02';
  add('H40218', 'pp', 2000, P, 'transmise', { ok: 1 });
  add('H40218', 'jd', 3, P, 'transmise');
  add('H70533', 'jd', 2, P, 'validee', { ok: 1 });
  add('H45190', 'jd', 1.5, P, 'transmise');
  add('H40218', 'nr', 1, J, 'transmise');
  add('H51377', 'nr', 1, J, 'transmise', { ok: 1 });
  add('H51377', 'pp', 1600, P, 'transmise');
  add('H33902', 'gf', true, J, 'transmise');
  add('H33902', 'nr', 1, J, 'transmise');
  add('H33902', 'pp', 1500, P, 'transmise');
  add('H62045', 'nr', 1, J, 'transmise');
  add('H62045', 'pp', 1800, P, 'transmise');
  add('H28761', 'nr', 2, '2027-04-01', 'validee', { ok: 1 });
  add('H70533', 'pp', 1200, P, 'validee', { ok: 1 });
  add('H45190', 'nr', 1, '2027-07-01', 'transmise');
  add('H45190', 'pe', 1000, P, 'transmise');
  add('H45190', 'pp', 1700, P, 'transmise');
  add('H39624', 'gf', true, J, 'transmise');
  add('H39624', 'pp', 1100, P, 'transmise');
  add('H58812', 'nr', 2, J, 'transmise');
  add('H58812', 'pp', 4800, P, 'transmise');
  add('H58812', 'pe', 2000, P, 'transmise', { rh: 'Motif de la PVPA non renseigné.' });
  add('H41907', 'nr', 1, J, 'brouillon');
  add('H41907', 'pp', 1500, P, 'brouillon');
  add('H36254', 'pp', 3600, P, 'brouillon');
  add('H67318', 'gf', true, J, 'brouillon');
  add('H52480', 'nr', 1, J, 'brouillon');
  add('H52480', 'pp', 2000, P, 'brouillon');
  add('H29935', 'nr', 2, J, 'brouillon');
  add('H29935', 'pe', 1200, P, 'brouillon');
  add('H44871', 'pp', 3000, P, 'brouillon');
  add('H60592', 'nr', 1, J, 'brouillon');
  add('H38440', 'nr', 1, J, 'transmise', { s: s3 });
  add('H55127', 'nr', 2, J, 'transmise', { s: s3, sent: 1 });
  add('H47763', 'pp', 2600, P, 'transmise', { s: s3, sent: 2200 });
  add('H47763', 'pe', 1000, P, 'validee', { s: s3, ok: 1 });
  add('H69018', 'gf', true, J, 'transmise', { s: s3 });
  add('H69018', 'pp', 1400, P, 'validee', { s: s3, ok: 1 });
  add('H31586', 'nr', 1, J, 'transmise', { s: s3 });
  add('H64239', 'nr', 1, J, 'transmise', { s: s3, pri: 'P2' });
  add('H36254', 'rs', 1, J, 'validee', { s: s3 });
  add('H58812', 'rs', 1, J, 'validee', { s: s3, ok: 1 });
  add('H50974', 'nr', 1, '2027-04-01', 'validee', { s: s3, ok: 1 });
  add('H50974', 'pp', 1500, P, 'transmise', { s: s3 });
  // Une mesure n'est transmise qu'avec le dossier de son équipe, et validée qu'à la fin du circuit.
  // Maintenance mécanique est en cours de saisie ; Conduite et exploitation, renvoyée une fois par son N+1,
  // attend le CODIR.
  const retour = 'Merci de préciser le lien avec l’entretien annuel avant validation.';
  Object.values(m).forEach((x) => {
    if (x.t === 'rs' || x.st === 'brouillon') return;
    x.log = x.log.filter((l) => l.a !== 'Validée');
    if (EMP[x.nni].team === 'expl') {
      x.st = 'transmise';
      // ajustement fait par le N+1 quand il avait le dossier en main, avant de le valider
      x.log.forEach((l) => l.a === 'Modifiée après transmission' && Object.assign(l, { d: '8 déc. 09:10', who: 'Nicolas Morel' }));
      return;
    }
    x.st = 'brouillon';
    delete x.sent;
    x.log = x.log.filter((l) => l.a === 'Proposition créée' || l.a.startsWith('Anomalie'));
  });
  m['H31586:nr'].log.push(
    L('4 déc. 11:20', 'Nicolas Morel', 'Renvoyée au manager', '', '', retour),
    L('5 déc. 09:45', 'Bastien Leroux', 'Propositions transmises par le manager', '', disp('nr', 1, 'H31586')),
  );
  const camp0 = structuredClone(CAMP0);
  camp0.reviews = {
    expl: {
      route: ['nm', 'jl', 'pa'],
      step: 1,
      history: [
        { by: 'Bastien Leroux', at: '3 déc. 10:02', action: 'Dossier transmis' },
        { by: 'Nicolas Morel', at: '4 déc. 11:20', action: 'Correction demandée · ' + retour },
        { by: 'Bastien Leroux', at: '5 déc. 09:45', action: 'Dossier transmis' },
        { by: 'Nicolas Morel', at: '8 déc. 09:30', action: 'Dossier validé' },
      ],
    },
  };
  return {
    v: 4,
    grid: null,
    user: 'kb',
    cur: 'c2027',
    camps: [camp0],
    store: {},
    del: [{ team: 'expl', a: 'sf', t: 'saisie', du: '2026-12-07', au: '2027-01-22', m: 'Congés de Bastien Leroux' }],
    m,
    profils: PROFILS_DEMO(),
    com: {
      H40218: 'Pilote la révision des pompes du circuit secondaire. Très bons retours des équipes de quart.',
      H58812:
        'A repris en cours d’année le portefeuille d’affaires de l’arrêt de tranche, avec une charge nettement supérieure.',
      H33902:
        'Prise de poste de référent machines tournantes en septembre : le changement de GF accompagne ce nouveau périmètre.',
    },
  };
}

/* ---------- import, organisation, démo ---------- */

function reindex() {
  for (const k in EMP) delete EMP[k];
  E.forEach((e) => (EMP[e.nni] = e));
  for (const k in TEAM) delete TEAM[k];
  TEAMS.forEach((t) => (TEAM[t.id] = t));
}

/** Équipe d'un salarié importé : clé unique, nom affiché, rattachement direct à la SDUM ou non. */
function importTeamOf(emps: ImportedEmployee[]) {
  const parent = (e: ImportedEmployee) => JSON.stringify([e.dumCode || e.dum, e.sdumCode || e.sdum]);
  const nested = new Set(emps.filter((e) => e.fsdum || e.teamLabel).map(parent));
  return (e: ImportedEmployee) => {
    const direct = !!e.sdum && !e.teamLabel && !e.fsdum && nested.has(parent(e));
    const name = direct ? 'Rattachement direct' : e.teamLabel || e.fsdum || e.sdum || e.dum || e.mgrRaw || 'Sans équipe';
    return { direct, name, key: JSON.stringify([parent(e), e.fsdumCode || e.fsdum, name]) };
  };
}

/** Construit équipes, salariés et profils à partir de l'import enregistré. */
export function applyImport() {
  const d = S.imp;
  if (!d) return;
  type TK = { parentCode?:string; pathCode?:string; sdum?:string; leaf?:string; service?: string; id: string; key: string; mg: Record<string, number>; gp: Record<string, number>; mgr?: string; mgrNni?: string; nom?: string; grp?: string };
  const teams: TK[] = [],
    tk: Record<string, TK> = {},
    top = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0] || '',
    inc = (o: Record<string, number>, k?: string) => {
      if (k) o[k] = (o[k] || 0) + 1;
    };
  const teamOf = importTeamOf(d.emps);
  d.emps.forEach((e) => {
    const { direct, name, key } = teamOf(e);
    if (!tk[key]) {
      tk[key] = { id: 't' + (teams.length + 1), key:name, parentCode:e.sdumCode, pathCode:e.fsdumCode, sdum:direct || e.fsdum || e.teamLabel ? e.sdum : undefined, service:e.teamLabel ? e.fsdum : undefined, leaf:direct ? "Direct" : e.teamLabel ? "Équipe" : e.fsdum ? "FSDUM" : e.sdum ? "SDUM" : "Équipe", mg: {}, gp: {} };
      teams.push(tk[key]);
    }
    const t = tk[key];
    inc(t.mg, e.mgrRaw);
    inc(t.gp, e.dum || e.unite);
    e.team = t.id;
  });
  teams.forEach((t) => {
    const m = top(t.mg);
    t.mgr = m ? pretty(m.replace(/[-\s]*[A-Z]\d{5}.*/i, '')) || m : 'Manager à préciser';
    // « NOM Prénom X00001AB » ou « NOM Prénom - X00001 » : même NNI que la colonne des salariés (lettre + 5 chiffres)
    t.mgrNni = m ? /([A-Z]\d{5})/i.exec(m)?.[1]?.toUpperCase() : undefined;
    t.nom = t.key;
    t.grp = top(t.gp) || '';
  });
  E.length = 0;
  d.emps.forEach((x) => {
    const e: Employee = {
      ...x,
      team: x.team!,
      ns: !!x.ns,
      hist: x.last ? [[String(x.last), '+1 NR (dernier avancement, date du fichier RH)']] : [],
      ech: echOfImport(x),
      fixe: 0,
    };
    e.fixe = e.masse ? Math.round(e.masse) : Math.round(sal(e.nr, e.ech) * kSal(e));
    E.push(e);
  });
  TEAMS.length = 0;
  teams.forEach((t) => TEAMS.push({ id: t.id, nom: t.nom!, mgr: t.mgr!, mgrNni: t.mgrNni, grp: t.grp!, service:t.service, sdum:t.sdum, leaf:t.leaf, pathCode:t.pathCode, parentCode:t.parentCode }));
  reindex();
  ENTITE =
    d.emps[0] && d.emps[0].unite
      ? d.emps[0].unite.charAt(0) + d.emps[0].unite.slice(1).toLowerCase()
      : 'Unité importée';
  USERS.length = 0;
  TEAMS.forEach((t, i) => USERS.push({ id: 'm' + (i + 1), nom: t.mgr, role: 'manager', team: t.id, nni: t.mgrNni }));
  // Profils de simulation neutres hors de l'organigramme importé ; pas de noms ni de
  // périmètres fictifs de l'ancien jeu de données. Le SSO remplace le profil actif.
  USERS.push({id:'ig',nom:'RH (simulation)',role:'rh'}, {id:'md',nom:'RH 2 (simulation)',role:'rh'},
    {id:'ad',nom:'Administrateur (simulation)',role:'rh',admin:true});
  USERS.push({id:'pa',nom:'Direction',role:'dir'});
  for(const group of grps()) USERS.push({id:'dum:'+group,nom:group,role:'dir'});
  const sections=new Set<string>();
  for(const t of TEAMS){
    const id=sectionId(t);
    if(!id || sections.has(id)) continue;
    sections.add(id);
    USERS.push({id,nom:t.sdum!,role:'mdm'});
  }
  applyOrg();
}

/** Réapplique les changements d'organisation des RH par-dessus les données. */
export function applyOrg() {
  const o = (S && S.org) || {};
  for (const n in o.mv || {}) if (EMP[n] && TEAM[o.mv![n]]) EMP[n].team = o.mv![n];
  for (const t in o.tg || {}) if (TEAM[t]) TEAM[t].grp = o.tg![t];
  for (const t in o.mg || {})
    if (TEAM[t]) {
      TEAM[t].mgr = o.mg![t];
      // NNI du manager choisi ; à défaut, le seul salarié qui porte ce nom
      const memes = E.filter((e) => e.nom === o.mg![t]);
      TEAM[t].mgrNni = o.mgNni?.[t] ?? (memes.length === 1 ? memes[0].nni : undefined);
      USERS.filter((u) => u.role === 'manager' && u.team === t).forEach((u) => {
        u.nom = o.mg![t];
        u.nni = TEAM[t].mgrNni;
      });
    }
  for (const g in o.dumNom || {}) {
    const dum = USERS.find(u => u.id === 'dum:' + g);
    if (dum) dum.nom = o.dumNom![g];
  }
  for (const [id, p] of Object.entries(o.pers || {})) {
    const u = USERS.find((x) => x.id === id);
    if (u) u.nom = p.nom;
    else USERS.push({ id, nom: p.nom, role: p.role });
  }
  fusionnerCodir();
}
/** NNI d'un profil : un même NNI = une même personne, quels que soient ses périmètres. */
export function nniProfil(u: User): string {
  if (u.nni) return u.nni.toUpperCase();
  const m = /^(?:dir|mdm):(.+)$/.exec(u.id);
  if (m) return m[1].toUpperCase();
  if (u.role === 'manager' && !u.perim && u.team && TEAM[u.team]?.mgrNni) return TEAM[u.team].mgrNni!.toUpperCase();
  // profil connu par son seul nom (manager lu sans NNI, ancien responsable de direction) :
  // le NNI du seul salarié du fichier qui porte ce nom ; deux homonymes restent deux personnes
  if (SIMU.includes(u.id) || u.perim || aAffecter(u)) return '';
  return nniParNom(u.nom || '');
}
let nomsCache: { rev: number; n: number; m: Map<string, string> } | null = null;
function nniParNom(nom: string) {
  if (!nomsCache || nomsCache.rev !== repRev || nomsCache.n !== E.length) {
    const m = new Map<string, string>();
    for (const e of E) m.set(e.nom, m.has(e.nom) ? '' : e.nni.toUpperCase());
    nomsCache = { rev: repRev, n: E.length, m };
  }
  return nomsCache.m.get(nom) || '';
}
/**
 * Anciennes données : responsable de direction enregistré par son seul nom (poste « dum: »).
 * Si un seul salarié du fichier porte ce nom, la direction revient à son profil nommé par NNI.
 */
export function fusionnerCodir() {
  const o = S?.org;
  if (!o?.dumNom || !S.imp) return;
  const vers: Record<string, string> = {};
  for (const [g, nom] of Object.entries(o.dumNom)) {
    if (!o.dum?.[g]?.startsWith('dum:') || !nom || nom === g) continue;
    const memes = E.filter((e) => e.nom === nom);
    if (memes.length !== 1 || memes[0].nni.toUpperCase() === (directorId() || '').replace(/^dir:/, '')) continue;
    const id = personne('dir', memes[0].nni, nom);
    o.dum = { ...o.dum, [g]: id };
    delete o.dumNom[g];
    vers['dum:' + g] = id;
    const u = USERS.find((x) => x.id === 'dum:' + g);
    if (u) u.nom = g;
  }
  if (!Object.keys(vers).length) return;
  for (const c of S.camps || []) {
    for (const a of c.nrGroups || []) if (vers[a.owner]) a.owner = vers[a.owner];
    for (const r of Object.values(c.reviews || {}))
      if (r?.route) r.route = [...new Set(r.route.map((x: string) => vers[x] || x))];
  }
}
const SIMU = ['ig', 'md', 'ad', 'srv'];
/** Tous les profils d'une même personne (même NNI), du principal au moins élevé. */
export function profilsDe(u: User): User[] {
  const k = nniProfil(u);
  if (!k || SIMU.includes(u.id) || aAffecter(u)) return [u];
  const l = USERS.filter((x) => !SIMU.includes(x.id) && !aAffecter(x) && nniProfil(x) === k);
  return (l.includes(u) ? l : [u, ...l]).sort((a, b) => rangProfil(a) - rangProfil(b));
}
const rangProfil = (u: User) => (u.role === 'dir' ? (isDum(u) ? 1 : 0) : u.role === 'mdm' ? 2 : 3);
/** Profil principal d'une personne : Direction, puis CODIR, chef de service, manager. C'est sa seule connexion. */
export const profilPrincipal = (u: User) => profilsDe(u)[0];
export function restoreDemo(avecOrganisation = true) {
  E.length = 0;
  DEMO.E.forEach((e) => E.push({ ...e, hist: e.hist.map((h) => [...h]) as Employee['hist'] }));
  TEAMS.length = 0;
  DEMO.T.forEach((t) => TEAMS.push({ ...t }));
  USERS.length = 0;
  DEMO.U.forEach((u) => USERS.push({ ...u }));
  reindex();
  ENTITE = DEMO.ENT;
  if (avecOrganisation) applyOrg();
}

/* ---------- persistance ---------- */

/** Avec le serveur d'entreprise, la personne connectée reste sélectionnée après un import ou une remise à zéro. */
let fixeIdentite: (() => void) | null = null;
export const surIdentite = (f: () => void) => {
  fixeIdentite = f;
};
export const save = () => {
  repRev++;
  try {
    localStorage.setItem(CLE_ETAT, JSON.stringify(S));
  } catch {
    /* stockage plein ou indisponible : on continue en mémoire */
  }
};

/** Recharge les référentiels qui dépendent de S (import, grille, organisation). */
export function hydrate() {
  // l'ancienne grille collée à la main n'est plus utilisée : le barème vient du référentiel de la campagne
  S.grid = null;
  setGrid(gridFromRef(refC(camp())));
  if (S.imp) applyImport();
  else restoreDemo();
  refix();
  applyCamp();
  if (!USERS.some((u) => u.id === S.user)) S.user = 'ig';
  else S.user = profilPrincipal(user()).id;
  fixeIdentite?.();
}

export function load() {
  let s: AppState | null = null;
  try {
    s = JSON.parse(localStorage.getItem(CLE_ETAT) || 'null');
  } catch {
    s = null;
  }
  // Ni migration depuis les anciennes clés, ni ouverture d’un import dans un build public.
  if (DEMO_PUBLIQUE && s?.imp) s = null;
  const legacy = s as unknown as { v?: number } | null;
  if (legacy && (legacy.v === 2 || legacy.v === 3)) {
    (s as AppState).v = 4;
    (s as AppState).grid = null;
  }
  if (!(s && s.v === 4)) {
    // la démo s'appuie sur les référentiels fictifs
    setGrid(null);
    restoreDemo(false);
    s = seed();
  }
  S = s;
  // spec 004 : les exceptions et les corrections de forfait jours sont effacées, les profils les remplacent
  delete S.exc;
  delete S.fj;
  if (!S.profils) S.profils = S.imp ? [] : PROFILS_DEMO();
  S.camps.forEach((c) => {
    if (c.lib?.pp === 'Prime de performance') c.lib.pp = 'RVI';
    if (c.lib?.pe === 'Prime exceptionnelle') c.lib.pe = 'PVPA';
  });
  hydrate();
  // un dossier validé jusqu'au bout valide toutes ses mesures (données d'avant ce fonctionnement)
  TEAMS.forEach((t) => {
    if (!dossierValide(t.id)) return;
    teamMeasures(t.id).forEach((m) => {
      if (m.st !== 'transmise') return;
      m.st = 'validee';
      m.sent = m.val;
    });
  });
}

/** Remet la démo à zéro (et efface les données importées). */
export function resetDemo() {
  selectPath([]);
  setGrid(null);
  restoreDemo(false);
  S = seed();
  clearUndo();
  hydrate();
  save();
}

/* ---------- annulation ---------- */

/* ---------- historique des changements de paramétrage ---------- */

/** Note un changement de paramétrage dans l'historique de la campagne en cours (à appeler avant save). */
export function trace(txt: string) {
  S.jp = S.jp || [];
  S.jp.push({ c: S.cur, at: now(), by: user().nom, txt });
  if (S.jp.length > 2000) S.jp = S.jp.slice(-2000);
}
/** Historique des changements de la campagne en cours, du plus récent au plus ancien. */
export const journal = () => (S.jp || []).filter((x) => x.c === S.cur).reverse();

let undo: string | null = null;
export const snap = () => {
  undo = JSON.stringify(S);
};
export const canUndo = () => !!undo;
export const clearUndo = () => {
  undo = null;
};
export function restoreUndo() {
  if (!undo) return false;
  S = JSON.parse(undo);
  undo = null;
  hydrate();
  save();
  return true;
}

/* ---------- mutations ---------- */

function logM(m: Measure, a: string, b?: string, af?: string, j?: string) {
  m.log.push({ d: now(), who: user().nom, a, b: b || '', af: af || '', j: j || '' });
}

export type Notify = (msg: string, undoable?: boolean) => void;

/** Saisie d'une valeur dans le tableau. */
export function setVal(nni: string, t: MType, v: number | boolean, notify: Notify) {
  if (!canEdit(nni,t)) return false;
  // NR mini et maxi du GF (RG-134) : contrôle dans le modèle, pas seulement à l'écran
  const hb = horsBornes(nni, t, v);
  if (hb) {
    notify(hb);
    return false;
  }
  const bd = v ? bloqueData(nni, t) : null;
  if (bd) {
    notify(`${EMP[nni].nom} : ${bd} (code DATA), seule la suppression est possible.`);
    return false;
  }
  // prime hors du profil du salarié : on peut seulement la retirer (RG-143)
  if (v && (t === 'pp' || t === 'pe' || t === 'jd') && !primeOk(nni, t)) {
    notify(`${t === 'jd' ? 'JDD' : primeLib(nni, t)} hors du profil de ${EMP[nni].nom} : seule la suppression est possible.`);
    return false;
  }
  const k = nni + ':' + t;
  let m = S.m[k];
  const before = m ? m.val : t === 'gf' ? false : 0;
  if (before === v) return false;
  const u = user();
  let msg = 'Modification enregistrée.';
  if (!m) {
    if (!v) return false;
    snap();
    m = S.m[k] = {
      t,
      nni,
      val: v,
      // selon la règle du type de mesure : imposée, à saisir (vide) ou date de la campagne
      date: dateDefaut(nni, t),
      st: 'brouillon',
      log: [],
    };
    logM(m, 'Proposition créée', '', disp(t, v, nni));
    if (t === 'rs') {
      // attribuée par la Direction ou les RH : validée d'office, sans circuit
      m.st = 'validee';
      m.sent = v;
    }
  } else {
    snap();
    if (!v && ((m.st === 'brouillon' && m.sent === undefined) || t === 'rs')) {
      delete S.m[k];
      save();
      notify('Mesure retirée.');
      return true;
    }
    m.val = v;
    delete m.ovr;
    delete m.def;
    m.rhOk = false;
    if (t === 'rs') m.sent = v;
    if (u.role !== 'manager' && t !== 'rs') {
      if (m.st === 'transmise') m.sent = v;
      logM(m, 'Modifiée pendant la validation du dossier', disp(t, before, nni), disp(t, v, nni));
      msg = 'Proposition modifiée.';
    } else if (t === 'rs') logM(m, 'Modifiée', disp(t, before, nni), disp(t, v, nni));
    else if (m.st === 'transmise') {
      logM(m, 'Modifiée après transmission', disp(t, m.sent, nni), disp(t, v, nni));
      msg = 'Modification enregistrée et signalée à la direction et aux RH.';
    } else logM(m, 'Modifiée', disp(t, before, nni), disp(t, v, nni));
  }
  save();
  notify(msg, true);
  return true;
}

/** Fixe la priorité d'un avancement. P2 et P3 sortent la mesure de l'enveloppe. */
export function setPri(nni: string, t: MType, v: string, notify: Notify) {
  if (!canEdit(nni,t)) return;
  const m = gm(nni, t),
    o = PRIOS.find((x) => x.v === v);
  if (!m || !o || m.st === 'validee' || m.pri === o.v) return;
  snap();
  const b = m.pri || 'non renseignée';
  m.pri = o.v;
  logM(m, 'Priorité modifiée', b, o.v);
  save();
  notify(o.v === 'P1' ? 'Priorité enregistrée.' : `Priorité ${o.v} : mesure indicative, hors enveloppe.`, true);
}

/** Change le type d'une mesure. AI reconnaissance remet la date d'effet au 1er janvier. */
export function setMot(nni: string, t: MType, v: string, notify: Notify) {
  if (!canEdit(nni,t)) return;
  const m = gm(nni, t),
    o = MOTIFS[t]?.find((x) => x.v === v);
  if (!m || !o || m.st === 'validee' || motOf(m)?.v === v) return;
  snap();
  const b = motOf(m)!.l;
  m.mot = v;
  logM(m, 'Type de mesure modifié', b, o.l);
  const r = regle(m),
    d0 = m.date;
  if (r.date === 'imposee') m.date = `${Y()}-${r.jour || '01-01'}`;
  else if (r.saisie && m.date) m.date = ''; // pas de date par défaut, le manager la saisit
  else if (!m.date && !r.saisie) m.date = dateDefaut(nni, t, v);
  else if (r.date === 'mois' && m.date) m.date = m.date.slice(0, 8) + '01';
  if (m.date !== d0) logM(m, m.date ? 'Date d’effet modifiée' : 'Date d’effet à saisir', fD(d0), m.date ? fD(m.date) : '');
  save();
  notify(!m.date ? 'Type enregistré. Saisissez la date d’effet.' : 'Type de mesure enregistré.', true);
}

export function setDate(nni: string, types: MType[], d: string, notify: Notify) {
  types = types.filter(t => canEdit(nni,t)); if (!types.length) return;
  if (!d) return;
  snap();
  types.forEach((t) => {
    const m = gm(nni, t);
    const d1 = m && dateMois(m) ? d.slice(0, 8) + '01' : d;
    if (m && m.st !== 'validee' && m.date !== d1 && !dateBloquee(m)) {
      const b = m.date;
      m.date = d1;
      logM(m, 'Date d’effet modifiée', fD(b), fD(d1));
    }
  });
  save();
  notify('Date d’effet enregistrée.', true);
}

/** Dossier d'équipe : sa validation finale valide toutes ses mesures. */
export const dossier = (id: string) => camp().reviews?.[id];
export const locked = (id: string) => !!dossier(id) && !dossier(id)?.reason;
export const directorId = () => camp().director || USERS.find(u => u.role === 'dir')?.id;
export const isDum = (u: User) => u.role === 'dir' && u.id !== directorId();
const sectionId=(t:Team)=> t.sdum ? 'sdum:'+JSON.stringify([t.grp,t.parentCode || t.sdum]) : '';
export const dumOwner = (group:string) => camp().nrGroups?.find(a=>a.group===group)?.owner || S.org?.dum?.[group] ||
  (!S.imp ? ({COPM:'cl',Maintenance:'cl',Exploitation:'jl'} as Record<string,string>)[group] : 'dum:'+group);
/** N+1 d'une équipe : le rattachement de l'organisation (Administration), sinon la hiérarchie importée. */
export const supervisorId = (id:string) => S.org?.tm?.[id] ??
  (S.imp ? sectionId(TEAM[id]) : id === 'expl' ? 'nm' : id === 'vas' ? 'vp' : 'hm');
export function roleLabel(u:User) {
  if (u.role === 'dir') return isDum(u) ? 'Manager' : 'Direction';
  if (u.role === 'mdm') return 'Manager';
  if (u.admin) return 'Administrateur';
  if (u.role === 'manager' && u.perim) return 'Saisie sur un périmètre';
  return {manager:'Manager',rh:'RH',lecteur:'Vue sur un périmètre'}[u.role];
}
export const reviewerName = (id: string) => {
  const u = USERS.find(u => u.id === id);
  return u ? u.nom : 'Non affecté';
};
export function reviewRoute(id: string) {
  const first = supervisorId(id), last = directorId(), owner = dumOwner(gOf(id));
  return [...new Set([first, owner, last].filter((x): x is string => !!x))];
}
/* ---------- salariés nommés responsables ---------- */

/** Valeur d'un choix de salarié dans l'organigramme : « nni:XXXX ». */
export const NNI = 'nni:';
const nniDe = (value: string) => (value.startsWith(NNI) ? value.slice(NNI.length).trim().toUpperCase() : '');
/** Nom d'un salarié choisi par son NNI, ou d'un profil existant. */
const nomChoisi = (value: string) => {
  const n = nniDe(value);
  return n ? EMP[n]?.nom || '' : USERS.find((u) => u.id === value)?.nom || '';
};
/**
 * Profil d'un salarié nommé Direction ou chef de service, créé au besoin.
 * Il vit dans S.org.pers pour suivre les annulations, imports et remises à zéro.
 */
export function personne(role: 'dir' | 'mdm', nni: string, nom: string) {
  const id = role + ':' + nni.trim().toUpperCase();
  const o = (S.org ??= {});
  o.pers = { ...o.pers, [id]: { nom, role } };
  const u = USERS.find((x) => x.id === id);
  if (u) u.nom = nom;
  else USERS.push({ id, nom, role });
  return id;
}
/** Retire les profils de salariés qui ne sont plus ni Direction ni chef de service d'une équipe. */
function nettoyerPersonnes() {
  const o = S.org;
  if (!o?.pers) return;
  const utiles = new Set<string>([...S.camps.map((c) => c.director || ''), ...Object.values(o.tm || {}), ...Object.values(o.dum || {})]);
  for (const id of Object.keys(o.pers))
    if (!utiles.has(id)) {
      delete o.pers[id];
      const i = USERS.findIndex((u) => u.id === id);
      if (i >= 0) USERS.splice(i, 1);
    }
  if (S.user && !USERS.some((u) => u.id === S.user)) S.user = 'ig';
}
/** Profil provisoire créé à l'import pour une unité sans responsable connu (nommé d'après l'unité). */
export function aAffecter(u: User) {
  if (!S.imp) return false;
  if (u.id === 'pa') return true;
  if (u.id.startsWith('dum:')) return u.nom === u.id.slice(4);
  return u.role === 'mdm' && u.id.startsWith('sdum:');
}
/** Libellé d'un profil dans la liste de simulation : rôle et périmètre, ou « à affecter ». */
export function profilLibelle(u: User) {
  if (u.role === 'dir' && u.id === directorId()) return aAffecter(u) ? 'Direction à affecter' : 'Direction';
  if (u.role === 'dir') {
    const g = grps().filter((x) => dumOwner(x) === u.id);
    return aAffecter(u) ? 'responsable à affecter' : g.length ? `Manager · ${g.join(', ')}` : roleLabel(u);
  }
  if (u.role === 'mdm') {
    if (aAffecter(u)) return 'chef de service à affecter';
    const l = [...new Set(TEAMS.filter((t) => supervisorId(t.id) === u.id).map((t) => t.sdum || t.service || t.nom))];
    return l.length ? `Manager · ${l.join(', ')}` : roleLabel(u);
  }
  if (u.role === 'manager' && !u.perim && u.team && TEAM[u.team]) return `Manager · ${TEAM[u.team].nom}`;
  return roleLabel(u);
}

/** Direction de l'entité : valide en dernier tous les dossiers. Valeur : profil de direction ou « nni:XXXX ». */
export function setDirector(value: string, notify: Notify) {
  const nni = nniDe(value), id = nni ? 'dir:' + nni : value, nom = nomChoisi(value);
  if (!canAdm() || camp().statut === 'cloturee' || id === directorId() || !nom) return false;
  if (!nni && !USERS.some(u => u.id === value && u.role === 'dir')) return false;
  if (grps().some(g => dumOwner(g) === id || (!!nni && dumOwnerName(g) === nom))) { notify(`${nom} est déjà manager d’une direction.`); return false; }
  if (TEAMS.some(t => locked(t.id))) { notify('Changement impossible : des dossiers sont en cours de validation.'); return false; }
  snap();
  if (nni) personne('dir', nni, nom);
  camp().director = id;
  nettoyerPersonnes();
  save();
  notify(`${nom} prend la Direction.`, true);
  return true;
}
/** Responsable d'une direction : n'importe quel salarié (« nni:XXXX ») ou un profil existant. */
export function setDumOwner(group: string, userId: string, notify: Notify) {
  const c = camp(), teams = TEAMS.filter(t => gOf(t.id) === group).map(t => t.id);
  const mgr = nomChoisi(userId) ? { nom: nomChoisi(userId) } : undefined;
  if (!canAdm() || c.statut === 'cloturee' || !mgr) return false;
  const dir = USERS.find(u => u.id === directorId());
  const choisi = USERS.find((u) => u.id === userId);
  const nni = nniDe(userId) || (choisi ? nniProfil(choisi) : '');
  if (dir && !aAffecter(dir) && (nni ? nniProfil(dir) === nni : dir.nom === mgr.nom)) {
    notify(`${mgr.nom} est déjà à la Direction.`);
    return false;
  }
  if (teams.some(locked)) { notify('Changement impossible pendant la validation de cette direction.'); return false; }
  snap();
  const o = (S.org ??= {});
  const dumId = nni ? personne('dir', nni, mgr.nom) : choisi && choisi.role === 'dir' && isDum(choisi) ? choisi.id : 'dum:' + group;
  const poste = USERS.find(u => u.id === 'dum:' + group);
  if (dumId !== 'dum:' + group) {
    // la même personne (même NNI ou profil CODIR existant) garde un seul profil, quelles que soient ses directions
    if (poste) poste.nom = group;
    if (o.dumNom?.[group]) delete o.dumNom[group];
  } else {
    if (poste) poste.nom = mgr.nom;
    o.dumNom = { ...o.dumNom, [group]: mgr.nom };
  }
  o.dum = { ...o.dum, [group]: dumId };
  c.nrGroups?.filter(g => g.group === group).forEach(g => (g.owner = dumId));
  nettoyerPersonnes();
  save();
  notify(`${mgr.nom} devient responsable de ${group}.`, true);
  return true;
}
/** Chef de service (N+1) des équipes d'une sous-direction, d'un service ou d'une équipe. */
export function setSupervisor(teams: string[], value: string, notify: Notify) {
  const nni = nniDe(value);
  if (!canAdm() || camp().statut === 'cloturee') return false;
  if (nni ? !EMP[nni] : !orgMdms().some(u => u.id === value)) return false;
  const free = teams.filter(t => TEAM[t] && !locked(t)), busy = teams.length - free.length;
  if (!free.length) { notify('Changement impossible pendant la validation de ces équipes.'); return false; }
  snap();
  if (nni) value = personne('mdm', nni, EMP[nni].nom);
  const o = (S.org ??= {});
  o.tm = { ...o.tm, ...Object.fromEntries(free.map(t => [t, value])) };
  nettoyerPersonnes();
  save();
  notify(`${reviewerName(value)} devient chef de service de ${free.length > 1 ? free.length + ' équipes' : TEAM[free[0]].nom}` +
    (busy ? ` ; ${busy} équipe${busy > 1 ? 's' : ''} en cours de validation inchangée${busy > 1 ? 's' : ''}.` : '.'), !busy);
  return true;
}
export const pendingFor = (id: string) => {
  const d = dossier(id);
  return d && !d.reason ? d.route[d.step] : undefined;
};
/** Dossier validé à toutes les étapes du circuit, jusqu'à la Direction. */
export function dossierValide(id: string) {
  const d = dossier(id);
  return !!d && !d.reason && d.step === d.route.length;
}
const teamMeasures = (id: string) => Object.values(S.m).filter(m => m.t !== 'rs' && EMP[m.nni]?.team === id);
/** Mesures qu'enverra « Transmettre mes propositions » : toutes les propositions non encore validées. */
export const aTransmettre = (id: string) => teamMeasures(id).filter((m) => m.val && m.st !== 'validee').length;
/** Empreinte des mesures d'une équipe : change dès qu'une proposition est ajoutée, retirée ou modifiée. */
type LigneRetour = [string, MType, Measure['val'], string, string, string, string?];
const lignesEquipe = (id: string): LigneRetour[] =>
  teamMeasures(id).filter(m => m.val).map((m): LigneRetour =>
    [m.nni, m.t, m.val, m.date, m.pri || '', m.plage || '', m.mot || '']).sort();
const sigTeam = (id: string) => JSON.stringify(lignesEquipe(id));

/** Les anciens dossiers ne mémorisaient pas le type détaillé de la mesure. */
export function bilanRetour(id: string) {
  const retour = dossier(id)?.retour;
  if (!retour) return null;
  const before = JSON.parse(retour.sig) as LigneRetour[];
  const after = lignesEquipe(id);
  const index = (rows: LigneRetour[]) => new Map(rows.map(row => [row[0] + ':' + row[1], row]));
  const old = index(before), current = index(after);
  const changes: string[] = [];
  const names = new Set<string>();
  for (const key of new Set([...old.keys(), ...current.keys()])) {
    const a = old.get(key), b = current.get(key);
    const [n, t] = (b ?? a)!;
    if (EMP[n]?.team !== id) continue;
    const name = EMP[n].nom;
    if (a) names.add(name);
    const fields: string[] = [];
    if (!a || !b || a[2] !== b[2])
      fields.push((a ? disp(t, a[2], n) : 'aucune mesure') + ' → ' + (b ? disp(t, b[2], n) : 'mesure retirée'));
    if (a && b) {
      ['Date', 'Priorité', 'Plage', 'Type'].forEach((label, i) => {
        const x = a[i+3], y = b[i+3];
        if (x !== undefined && x !== y) fields.push(label + ' ' + (x || '–') + ' → ' + (y || '–'));
      });
    }
    if (fields.length) changes.push(name + ' · ' + TYPES[t].lib + ' · ' + fields.join(', '));
  }
  return { names: [...names], changes };
}

/**
 * Ce que doit rappeler une fenêtre de validation de dossier : dépassements d'enveloppe,
 * montants à vérifier, et motif du dernier renvoi avec ce qui a changé depuis.
 */
export function rappelsValidation(id: string): string[] {
  const l: string[] = [];
  const dep = (['nr', 'pp', 'pe', 'rc', 'gl'] as EnvKey[])
    .map((k) => ({ k, d: env([id], k) }))
    .filter(({ d }) => d.prop > d.dot)
    .map(({ k, d }) => `${ENVS[k].lib} ${ENVS[k].u === 'nr' ? '+' + frDec(d.prop - d.dot) + ' NR' : '+' + fE(d.prop - d.dot)}`);
  if (dep.length) l.push(`Dépassement d'enveloppe : ${dep.join(' ; ')}.`);
  const chk = montantsAVerifier(id);
  if (chk.length)
    l.push(
      `${chk.length > 1 ? chk.length + ' montants à vérifier' : '1 montant à vérifier'} : ${chk.map((c) => `${EMP[c.nni].nom} (${TYPES[c.t].lib.toLowerCase()}, ${fP(Math.round(c.pct))}${c.maternite ? ', congé maternité : sous le taux de l’an dernier' : ''})`).join(' ; ')}.`,
    );
  const r = dossier(id)?.retour;
  if (r) {
    const changes = bilanRetour(id)!.changes;
    l.push(`Renvoyé au manager pour : « ${r.reason.replace(/[.\s]+$/, '')} ». ${!changes.length ? 'Rien n’a changé depuis le renvoi.' : 'Des propositions ont été modifiées depuis.'}`);
    l.push(...changes);
  }
  return l;
}
export function blocagesTransmission(id: string): string[] {
  const errors: string[] = [];
  if (camp().statut !== 'ouverte' || !myTeams(user()).includes(id) || locked(id))
    return ['Ce dossier ne peut plus être transmis.'];
  const route = reviewRoute(id);
  if (!dumOwner(gOf(id))) errors.push('La DRH doit affecter un responsable à cette direction dans les enveloppes.');
  if (!route.length || !USERS.some(u => u.role === 'dir' && u.id === route.at(-1)))
    errors.push('La DRH doit désigner la direction finale.');
  const ms = teamMeasures(id);
  const missing = ms.filter(m => m.val && m.st !== 'validee' && needsPri(m.t) && !m.pri);
  if (missing.length) errors.push('Priorité à choisir pour ' + [...new Set(missing.map(m => EMP[m.nni].nom))].join(', ') + '.');
  const sansDate = ms.filter(m => m.st !== 'validee' && dateManque(m));
  if (sansDate.length) errors.push('Date d’effet à saisir pour ' + [...new Set(sansDate.map(m => EMP[m.nni].nom))].join(', ') + '.');
  return errors;
}

export function submitTeam(id: string, notify: Notify, confirmerSansChangement = false) {
  const errors = blocagesTransmission(id);
  if (errors.length) return notify(errors.join(' '));
  const unchanged = dossier(id)?.reason && bilanRetour(id)?.changes.length === 0;
  if (unchanged && !confirmerSansChangement) return notify('Confirmez la retransmission sans modification.');
  const ms = teamMeasures(id), route = reviewRoute(id);
  clearUndo();
  const c = camp();
  const prev = dossier(id), history = prev?.history || [];
  history.push({by:user().nom, at:now(), action:unchanged ? 'Retransmission sans modification' : 'Dossier transmis'});
  (c.reviews ??= {})[id] = {route, step:0, history, ...(prev?.retour ? { retour: prev.retour } : {})};
  for (const m of ms) {
    if (m.st === 'validee') continue;
    if (!m.val) { delete S.m[m.nni + ':' + m.t]; continue; }
    m.st = 'transmise';
    m.sent = m.val;
    delete m.ret;
    logM(m, 'Propositions transmises par le manager', '', disp(m.t,m.val,m.nni));
  }
  save();
  notify('Saisie verrouillée. Notification envoyée · ' + reviewerName(route[0]) + '.');
}

function returnTeam(id:string, reason:string) {
  const d = dossier(id);
  if (!d) return;
  d.reason = reason;
  d.retour = { reason, sig: sigTeam(id) };
  d.history.push({by:user().nom, at:now(), action:'Correction demandée · ' + reason});
  for (const m of teamMeasures(id)) {
    if (m.st === 'transmise') { m.st = 'renvoyee'; m.ret = reason; }
  }
}

export function reviewTeam(id:string, reason:string | null, notify:Notify) {
  const d = dossier(id);
  if (!d || pendingFor(id) !== user().id || camp().statut !== 'ouverte') return;
  clearUndo();
  if (reason !== null) {
    if (!reason.trim()) return;
    returnTeam(id,reason.trim());
    notify('Saisie rouverte. Le manager a été averti.');
  } else {
    d.step++;
    d.history.push({by:user().nom,at:now(),action:'Dossier validé'});
    const next = pendingFor(id);
    if (!next) {
      // validation finale : toutes les mesures de l'équipe sont validées avec le dossier
      for (const m of teamMeasures(id)) {
        if (m.st !== 'transmise') continue;
        m.st = 'validee';
        m.sent = m.val;
        logM(m, 'Validée avec le dossier de l’équipe');
      }
    }
    notify(next ? 'Dossier transmis à ' + reviewerName(next) + '.' : 'Dossier validé : les mesures de l’équipe sont validées.');
  }
  save();
}

/** Les RH valident un changement de plage (seul contrôle RH sur une mesure). */
export function rhOk(k: string, notify: Notify) {
  const m = S.m[k];
  snap();
  m.rhOk = true;
  logM(m, 'Changement de plage validé par les RH');
  save();
  notify('Changement de plage validé.', true);
}
export function rhFlag(k: string, txt: string, notify: Notify) {
  const m = S.m[k];
  snap();
  m.rh = txt;
  m.rhOk = false;
  delete m.ovr;
  logM(m, 'Anomalie signalée par les RH', '', '', txt);
  save();
  notify('Anomalie signalée à la direction et au manager.', true);
}
export function setComment(n: string, txt: string, notify: Notify) {
  if (locked(EMP[n].team)) return;
  snap();
  S.com[n] = txt;
  save();
  notify('Commentaire enregistré.', true);
}

/* ---------- revue, avancement, annonces ---------- */

const perCamp = (k: 'rev' | 'ann') => {
  S[k] = S[k] || {};
  return (S[k]![S.cur] = S[k]![S.cur] || {});
};
/** Le manager a examiné ce salarié et ne propose rien cette année. */
export const isRev = (n: string) => !!(S.rev && S.rev[S.cur] && S.rev[S.cur][n]);
/** Examen du manager : « ok » = validé et prêt, « none » = sans mesure, « » = à examiner. */
export type RevMode = '' | 'none' | 'ok';
export const revMode = (n: string): RevMode => {
  const v = S.rev && S.rev[S.cur] && S.rev[S.cur][n];
  return !v ? '' : String(v).startsWith('ok:') ? 'ok' : 'none';
};
export function setRev(n: string, mode: RevMode | boolean, notify: Notify) {
  const md: RevMode = mode === true ? 'none' : mode === false ? '' : mode;
  if (saisieBloquee(EMP[n].team) || !myTeams(user()).includes(EMP[n].team) || camp().statut !== 'ouverte') return;
  snap();
  const r = perCamp('rev');
  if (md) r[n] = (md === 'ok' ? 'ok:' : 'none:') + now();
  else delete r[n];
  save();
  notify(
    md === 'ok'
      ? `${EMP[n].nom} : validé.`
      : md === 'none'
        ? `${EMP[n].nom} : examiné, sans mesure cette année.`
        : `${EMP[n].nom} : à examiner de nouveau.`,
    true,
  );
}
/** Mesures dont la valeur n'est pas nulle. */
export const liveMeasures = (n: string) => measuresOf(n).filter((m) => m.val);
/** Examiné : au moins une mesure proposée, ou marqué « sans mesure ». */
export const examined = (n: string) => liveMeasures(n).length > 0 || isRev(n);

export interface Progress {
  /** salariés */
  n: number;
  /** salariés examinés */
  exam: number;
  /** salariés avec au moins une mesure */
  withM: number;
  /** mesures en brouillon */
  draft: number;
  /** mesures transmises, en validation */
  sent: number;
  /** mesures renvoyées au manager */
  back: number;
  /** mesures validées */
  val: number;
}
/** Avancement de la campagne sur un ensemble d'équipes. */
export function progress(teamIds: string[]): Progress {
  const es = E.filter((e) => teamIds.includes(e.team));
  const p: Progress = { n: es.length, exam: 0, withM: 0, draft: 0, sent: 0, back: 0, val: 0 };
  es.forEach((e) => {
    const ms = liveMeasures(e.nni);
    if (ms.length) p.withM++;
    if (ms.length || isRev(e.nni)) p.exam++;
    ms.forEach((m) => {
      if (m.st === 'brouillon') p.draft++;
      else if (m.st === 'transmise') p.sent++;
      else if (m.st === 'renvoyee') p.back++;
      else p.val++;
    });
  });
  return p;
}

export const announced = (n: string) => (S.ann && S.ann[S.cur] && S.ann[S.cur][n]) || '';
export function setAnn(n: string, on: boolean, notify: Notify) {
  snap();
  const a = perCamp('ann');
  if (on) a[n] = now();
  else delete a[n];
  save();
  notify(on ? `Annonce enregistrée pour ${EMP[n].nom}.` : `Annonce à préparer de nouveau pour ${EMP[n].nom}.`, true);
}

export interface Hint {
  t: string;
  /** w : point d'attention (règle de la campagne) ; i : simple repère */
  k: 'i' | 'w';
}
/**
 * Repères pour aider le manager à décider : ils ne proposent rien d'eux-mêmes.
 * Dernier avancement ancien ou trop récent, ancienneté dans le GF au-delà de la médiane.
 */
export function hints(n: string): Hint[] {
  const e = EMP[n],
    out: Hint[] = [];
  if (!e) return out;
  // non statutaire : hors grille, rien à comparer
  if (e.ns) return out;
  const p = echPass(n);
  if (p) out.push({ t: `Échelon ${p.a} le ${fD(p.date)}`, k: 'i' });
  empAlerts(n).forEach((t) => out.push({ t, k: 'w' }));
  return out;
}

/* ---------- taux pré-remplis des primes (RH) ---------- */

/** Taux pré-rempli d'une prime pour un salarié, en %, ou 0 s'il n'y en a pas. */
export function tauxDefaut(nni: string, t: 'pp' | 'pe'): number {
  const d = camp().tauxDef || {},
    e = EMP[nni];
  const dr = e ? dispRVI(e.nni) : '';
  if (t === 'pp' && d.ppDisp && dr && rviTaux(dr)) return rviTaux(dr);
  return +(d[t] || 0);
}
export function setTauxDef(t: 'pp' | 'pe' | 'ppDisp', v: number | boolean) {
  if (!canAdm()) return;
  snap();
  const c = camp();
  c.tauxDef = { ...(c.tauxDef || {}), [t]: typeof v === 'boolean' ? v : Math.max(0, Math.min(100, Math.round(v * 100) / 100 || 0)) };
  trace(
    t === 'ppDisp'
      ? `Mesures salariales · ${TYPES.pp.lib} : ${v ? 'taux pré-rempli selon le dispositif de RVI' : 'taux pré-rempli unique'}`
      : `Mesures salariales · ${TYPES[t].lib} : taux pré-rempli ${frDec(c.tauxDef[t] as number)} %`,
  );
  save();
}
/** Salariés à qui le pré-remplissage d'une prime peut s'appliquer : prime de leur profil, pas encore saisie, équipe non verrouillée. */
export const aPreremplir = (t: 'pp' | 'pe') =>
  E.filter((e) => !gm(e.nni, t) && primeOk(e.nni, t) && !bloqueData(e.nni, t) && !locked(e.team) && tauxDefaut(e.nni, t) > 0);
/** Primes pré-remplies que le manager n'a pas encore ajustées. */
export const preremplies = (t: 'pp' | 'pe') =>
  Object.values(S.m).filter((m) => m.t === t && m.def && m.st === 'brouillon' && EMP[m.nni]);
/** Les RH pré-remplissent une prime au taux par défaut ; le manager l'ajuste dans la saisie. */
export function preremplir(t: 'pp' | 'pe', notify: Notify) {
  if (!canAdm() || camp().statut === 'cloturee') return 0;
  const l = aPreremplir(t);
  if (!l.length) {
    notify('Aucun salarié à pré-remplir.');
    return 0;
  }
  snap();
  l.forEach((e) => {
    const v = Math.round((primeBase(e.nni, t) * tauxDefaut(e.nni, t)) / 100);
    if (!v) return;
    const m: Measure = (S.m[e.nni + ':' + t] = { t, nni: e.nni, val: v, date: dateDefaut(e.nni, t), st: 'brouillon', log: [], def: true });
    logM(m, 'Pré-remplie par les RH', '', disp(t, v, e.nni));
  });
  trace(`Mesures salariales · ${TYPES[t].lib} pré-remplie pour ${l.length} salarié${l.length > 1 ? 's' : ''}`);
  save();
  notify(`${TYPES[t].lib} pré-remplie pour ${l.length} salarié${l.length > 1 ? 's' : ''}. Les managers l’ajustent dans la saisie.`, true);
  return l.length;
}
/** Retire les primes pré-remplies que les managers n'ont pas modifiées. */
export function retirerPreremplies(t: 'pp' | 'pe', notify: Notify) {
  if (!canAdm()) return 0;
  const l = preremplies(t);
  if (!l.length) return 0;
  snap();
  l.forEach((m) => delete S.m[m.nni + ':' + t]);
  trace(`Mesures salariales · ${TYPES[t].lib} : ${l.length} pré-remplissage${l.length > 1 ? 's' : ''} retiré${l.length > 1 ? 's' : ''}`);
  save();
  notify(`${l.length} prime${l.length > 1 ? 's' : ''} pré-remplie${l.length > 1 ? 's' : ''} retirée${l.length > 1 ? 's' : ''}.`, true);
  return l.length;
}

/* ---------- alertes sur les salariés (réglées par les RH) ---------- */

/** Seuils par défaut, en années : durée sans NR et temps dans le GF. */
export const ALERTES0 = { sansNR: 4, tempsGF: 6 };
export const alerteCfg = () => ({ ...ALERTES0, ...(camp().alertes || {}) });
export const ALERTE_LIB = { sansNR: 'Durée sans NR', tempsGF: 'Temps dans le GF' } as const;
/** Règle une alerte : seuil en années, 0 pour la désactiver. */
export function setAlerte(k: 'sansNR' | 'tempsGF', v: number) {
  if (!canAdm()) return;
  snap();
  const c = camp(),
    x = Math.max(0, Math.min(40, Math.round(v * 2) / 2 || 0));
  c.alertes = { ...(c.alertes || {}), [k]: x };
  trace(`Alertes · ${ALERTE_LIB[k]} : ${x ? `à partir de ${frDec(x)} ans` : 'désactivée'}`);
  save();
}
/* ---------- seuils sur les montants (réglés par les RH, comme les alertes) ---------- */

/** Seuils par défaut, en % : à vérifier au-delà ; plafond : refusé au-delà. */
export const SEUILS0: Record<SeuilKey, number> = { ai: 10, pp: 15, pe: 15, plafond: 50 };
export const MONTANTS: MontantType[] = ['ai', 'pp', 'pe'];
export const SEUIL_LIB: Record<SeuilKey, string> = {
  ai: TYPES.ai.lib,
  pp: TYPES.pp.lib,
  pe: TYPES.pe.lib,
  plafond: 'Plafond : montant refusé au-delà',
};
export const seuilCfg = (): Record<SeuilKey, number> => ({ ...SEUILS0, ...(camp().seuils || {}) });
/** Règle un seuil en %, 0 pour le désactiver. */
export function setSeuil(k: SeuilKey, v: number) {
  if (!canAdm()) return;
  snap();
  const c = camp(),
    x = Math.max(0, Math.min(1000, Math.round(v * 10) / 10 || 0));
  c.seuils = { ...(c.seuils || {}), [k]: x };
  trace(`Seuils · ${SEUIL_LIB[k]} : ${x ? `${frDec(x)} %` : 'désactivé'}`);
  save();
}
export interface VerifMontant {
  niveau: 'ok' | 'verifier' | 'refuse';
  /** Part du montant, en % du fixe ou de l'assiette de la prime. */
  pct: number;
  /** Seuil franchi, en %. */
  seuil: number;
  /** Refus au taux maximum d'un dispositif (RG-135) : son nom. */
  dispositif?: string;
}
/** Contrôle un montant en euros par rapport aux seuils des RH. */
export function verifMontant(nni: string, t: MontantType, eur: number): VerifMontant {
  const s = seuilCfg(),
    // sans fixe ni assiette connus (import incomplet), le montant ne peut pas être rapporté : pas de contrôle
    pct = eur > 0 && EMP[nni] && primeBase(nni, t) > 0 ? rate(nni, eur, t) : 0;
  const mx = t === 'pp' || t === 'pe' ? tauxMax(nni, t) : null;
  if (mx && pct > mx.max && (!s.plafond || mx.max <= s.plafond)) return { niveau: 'refuse', pct, seuil: mx.max, dispositif: mx.d };
  if (s.plafond && pct > s.plafond) return { niveau: 'refuse', pct, seuil: s.plafond };
  if (s[t] && pct > s[t]) return { niveau: 'verifier', pct, seuil: s[t] };
  return { niveau: 'ok', pct, seuil: 0 };
}
/**
 * Congé maternité ou adoption (code DATA, position 11) : RVI ou PVPA proposée à un taux inférieur à celui
 * de l'an dernier (RVI : taux modulé A-1, à défaut le taux réel ; PVPA : taux A-1). Avertissement seulement,
 * comme la mise en forme du fichier initial (RG-155). null si rien à signaler.
 */
export function baisseMaternite(nni: string, t: MontantType, eur: number): { pct: number; a1: number } | null {
  const e = EMP[nni];
  if (!e || (t !== 'pp' && t !== 'pe') || !(eur > 0) || !dataOf(nni)?.maternite || !(primeBase(nni, t) > 0)) return null;
  const tx = t === 'pp' ? (e.rvitm ?? e.rvit) : e.pvt;
  const a1 = tx != null ? (tx > 0 && tx < 1 ? tx * 100 : tx) : primeA1(nni, t)?.pct;
  if (!a1) return null;
  const pct = rate(nni, eur, t);
  return pct < a1 - 0.05 ? { pct, a1 } : null;
}
/** Texte de l'avertissement maternité : « Congé maternité : 5,2 % de la masse RVI, sous le taux de l'an dernier (8 %) ». */
export const libMaternite = (nni: string, t: MontantType, b: { pct: number; a1: number }) =>
  `Congé maternité : ${frDec(Math.round(b.pct * 10) / 10)}\u00a0% ${baseLib(nni, t)}, sous le taux de l’an dernier (${frDec(Math.round(b.a1 * 10) / 10)}\u00a0%)`;
/** Pas du curseur des primes, en euros. */
export const PAS_CURSEUR = 50;
/**
 * Bornes du curseur d'une prime dans la fiche : de 0 au seuil « à vérifier » des RH
 * (à défaut le plafond, sinon 15 %), arrondi au pas ; repère = montant de l'an dernier.
 * Null si l'assiette est inconnue : pas de curseur.
 */
export function curseurPrime(nni: string, t: 'pp' | 'pe'): { max: number; a1: number | null } | null {
  const b = EMP[nni] ? primeBase(nni, t) : 0;
  if (!(b > 0)) return null;
  const s = seuilCfg(),
    mx = tauxMax(nni, t)?.max,
    pct = Math.min(s[t] || s.plafond || 15, mx || Infinity),
    max = Math.max(PAS_CURSEUR, Math.floor((b * pct) / 100 / PAS_CURSEUR) * PAS_CURSEUR),
    a = primeA1(nni, t);
  return { max, a1: a && a.eur > 0 ? a.eur : null };
}
/** Texte d'un montant à vérifier : « 1 626 % du fixe : vérifiez le montant ». */
export const libVerif = (nni: string, t: MontantType, v: VerifMontant) =>
  `${fP(Math.round(v.pct))} ${baseLib(nni, t)} : vérifiez le montant`;
/** Montants au-delà des seuils dans une équipe, ou en baisse pour un congé maternité, pour les rappeler avant la transmission. */
export function montantsAVerifier(team: string): { nni: string; t: MontantType; pct: number; maternite?: boolean }[] {
  const out: { nni: string; t: MontantType; pct: number; maternite?: boolean }[] = [];
  E.filter((e) => e.team === team).forEach((e) =>
    MONTANTS.forEach((t) => {
      const eur = +vv(e.nni, t) || 0,
        v = verifMontant(e.nni, t, eur),
        b = v.niveau === 'ok' ? baisseMaternite(e.nni, t, eur) : null;
      if (v.niveau !== 'ok' || b) out.push({ nni: e.nni, t, pct: v.niveau !== 'ok' ? v.pct : b!.pct, ...(b ? { maternite: true } : {}) });
    }),
  );
  return out;
}
/**
 * Enregistre un montant saisi en euros (ou en % si pct) : refuse un texte, un montant négatif
 * ou un montant au-delà du plafond, avec un message ; un champ vidé retire la mesure.
 */
export function saisirMontant(nni: string, t: MontantType, raw: string, notify: Notify, pct = false): boolean {
  const s = String(raw).replace(/[\s€%]/g, '').replace(',', '.');
  if (!s) return setVal(nni, t, 0, notify);
  const x = Number(s);
  if (!isFinite(x) || x < 0) {
    notify(pct ? 'Taux positif, en pourcentage.' : 'Montant positif, en euros.');
    return false;
  }
  const eur = Math.round(pct ? (primeBase(nni, t) * x) / 100 : x),
    v = verifMontant(nni, t, eur);
  if (v.niveau === 'refuse') {
    notify(
      v.dispositif
        ? `Montant refusé : ${frDec(Math.round(v.pct * 10) / 10)} % ${baseLib(nni, t)}, au-delà du taux maximum de ${frDec(v.seuil)} % (${v.dispositif}).`
        : `Montant refusé : ${fP(Math.round(v.pct))} ${baseLib(nni, t)}, au-delà du plafond de ${frDec(v.seuil)} % fixé par les RH.`,
    );
    return false;
  }
  // un montant saisi avec des centimes (ou un pourcentage qui en donne) est arrondi à l'euro : le dire
  const brut = pct ? (primeBase(nni, t) * x) / 100 : x;
  const arrondi = Math.abs(brut - eur) > 1e-9;
  const mat = baisseMaternite(nni, t, eur);
  const pre = (arrondi ? `Montant arrondi à l’euro : ${fE(eur)}. ` : '') + (mat ? `${libMaternite(nni, t, mat)}. ` : '');
  return setVal(nni, t, eur, pre ? (msg, u) => notify(`${pre}${msg}`, u) : notify);
}

/** Alertes d'un salarié statutaire : sans NR ou dans le même GF depuis au moins le seuil réglé. */
export function empAlerts(n: string): string[] {
  const e = EMP[n];
  if (!e || e.ns) return [];
  const a = alerteCfg(),
    out: string[] = [],
    nr = ancNR(n),
    gf = ancGF(n);
  if (a.sansNR && nr != null && nr >= a.sansNR) out.push(`Sans NR depuis ${Math.floor(nr)} ans`);
  if (a.tempsGF && gf != null && gf >= a.tempsGF) out.push(`${Math.floor(gf)} ans en GF ${e.gf}`);
  return out;
}

export type Phase = 'preparation' | 'saisie' | 'validation' | 'annonces' | 'cloturee';
/** Étape de la campagne selon son statut et la date du jour. */
export function phase(c: Campaign = camp()): Phase {
  if (c.statut === 'preparation') return 'preparation';
  if (c.statut === 'cloturee') return 'cloturee';
  const t = today();
  if (t <= c.trans) return 'saisie';
  if (t <= c.arb) return 'validation';
  return 'annonces';
}

/** Mesures du manager à transmettre (brouillons et renvoyées, non nulles). */
export const toSend = () => {
  const u = user();
  if (u.role !== 'manager') return [];
  const ts = myTeams(u);
  return Object.values(S.m).filter(
    (m) => EMP[m.nni] && ts.includes(EMP[m.nni].team) && (m.st === 'brouillon' || m.st === 'renvoyee') && m.val,
  );
};

/* ---------- campagnes ---------- */

export const canAdm = () => user().role === 'rh';
/** La clôture appartient au rôle RH actif, y compris dans une session multirôle. */
export const canCloseCamp = () => canAdm() && !user().admin;
export const canEnv = () => ['rh', 'dir'].includes(user().role);

export function switchCamp(id: string) {
  if (id === S.cur || !S.camps.some((c) => c.id === id)) return;
  S.store[S.cur] = S.m;
  S.m = S.store[id] || {};
  delete S.store[id];
  selectPath([]);
  S.cur = id;
  undo = null;
  applyCamp();
  save();
}

export interface NewCampInput {
  nom: string;
  an: number;
  ouv: string;
  trans: string;
  arb: string;
  clo: string;
  copy: boolean;
}
/** Crée une campagne. Renvoie un message d'erreur, ou null si c'est fait. */
export function createCamp(x: NewCampInput, notify: Notify): string | null {
  const an = Math.round(x.an),
    nom = x.nom || 'Campagne ' + an;
  const d = { ouv: x.ouv, trans: x.trans, arb: x.arb, clo: x.clo };
  const err = checkNewCamp(x);
  if (err) return err;
  snap();
  const src = camp(),
    cp = x.copy;
  const c: Campaign = {
    id: 'c' + an + '-' + Date.now().toString(36),
    nom,
    annee: an,
    ...d,
    effet: an + '-01-01',
    effetPrime: an + '-03-01',
    snb: 0,
    snbEffet: an + '-01-01',
    statut: 'preparation',
    plafond: cp ? src.plafond : 8,
    delai: cp ? src.delai : 2,
    lib: cp ? { ...src.lib } : { ...CAMP0.lib },
    cfg: structuredClone(cp ? src.cfg : CAMP0.cfg),
    ...(cp && src.rep ? { rep: structuredClone(src.rep) } : {}),
    ...(cp && src.etapes ? { etapes: structuredClone(src.etapes) } : {}),
  };
  if (!cp) c.cfg.nr = { mode: 'u', v: {} };
  S.camps.push(c);
  S.jp = S.jp || [];
  S.jp.push({ c: c.id, at: now(), by: user().nom, txt: `Campagne créée : ${nom}${cp ? `, paramétrage repris de ${src.nom}` : ''}` });
  save();
  notify(`${nom} créée, en préparation. Cliquez sur « Afficher » dans la liste pour la paramétrer.`, true);
  return null;
}

/** Erreur de saisie d'une nouvelle campagne, ou null si elle peut être créée. */
export function checkNewCamp(x: NewCampInput): string | null {
  const an = Math.round(x.an);
  const d = { ouv: x.ouv, trans: x.trans, arb: x.arb, clo: x.clo };
  if (!an || an < 2020 || an > 2100) return 'Indiquez une année valide, par exemple ' + (Y() + 1) + '.';
  if (S.camps.some((c) => c.annee === an)) return `Une campagne existe déjà pour ${an}. Choisissez une autre année.`;
  if ([d.ouv, d.trans, d.arb].some((v) => !v)) return 'Renseignez les dates d’ouverture, de transmission et de validation finale.';
  if (!(d.ouv < d.trans && d.trans < d.arb && (!d.clo || d.arb <= d.clo)))
    return 'Les dates doivent se suivre : ouverture, transmission, validation finale puis clôture.';
  return null;
}

/** Nombre de mesures d'une campagne. */
export const campCount = (id: string) => Object.keys(id === S.cur ? S.m : S.store[id] || {}).length;

/**
 * Supprime une campagne en préparation. Si c'était la campagne affichée,
 * affiche la plus récente des autres. Annulable.
 */
export function deleteCamp(id: string, notify: Notify): boolean {
  const c = S.camps.find((x) => x.id === id);
  if (!c || c.statut !== 'preparation' || S.camps.length < 2) return false;
  snap();
  const u = undo;
  if (S.cur === id) {
    const next = S.camps.filter((x) => x.id !== id).sort((a, b) => b.annee - a.annee)[0];
    switchCamp(next.id);
  }
  S.camps = S.camps.filter((x) => x.id !== id);
  delete S.store[id];
  if (S.jp) S.jp = S.jp.filter((x) => x.c !== id);
  if (S.rev) delete S.rev[id];
  if (S.ann) delete S.ann[id];
  trace(`Campagne supprimée : ${c.nom}`);
  undo = u;
  save();
  notify(`${c.nom} supprimée.`, true);
  return true;
}

export type CampDate = 'ouv' | 'trans' | 'arb' | 'clo';
const DATE_LIB: Record<CampDate, string> = {
  ouv: 'l’ouverture de la saisie',
  trans: 'la limite de transmission',
  arb: 'la validation finale',
  clo: 'la clôture',
};

/**
 * Vérifie qu'une date du calendrier garde l'ordre ouverture < transmission <
 * validation finale <= clôture. Renvoie le message d'erreur, ou null.
 */
export function checkCampDate(f: CampDate, v: string, c: Campaign = camp()): string | null {
  if (f === 'clo' && !v) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return 'Date non enregistrée : saisissez une date complète.';
  const d = { ouv: c.ouv, trans: c.trans, arb: c.arb, clo: c.clo, [f]: v };
  if (d.ouv < d.trans && d.trans < d.arb && (!d.clo || d.arb <= d.clo)) return null;
  const l = (k: CampDate) => `${DATE_LIB[k]} (${fD(c[k])})`;
  const r =
    f === 'ouv'
      ? `doit tomber avant ${l('trans')}`
      : f === 'trans'
        ? `doit tomber après ${l('ouv')} et avant ${l('arb')}`
        : f === 'arb'
          ? `doit tomber après ${l('trans')}${c.clo ? `, au plus tard le jour de ${l('clo')}` : ''}`
          : `doit tomber le jour de ${l('arb')} ou après`;
  return `Date non enregistrée : ${DATE_LIB[f]} ${r}.`;
}

/**
 * Sur une campagne ouverte, étape dans laquelle la nouvelle date ferait passer
 * la campagne tout de suite, si elle change. Sinon null.
 */
export function campDatePhase(f: CampDate, v: string, c: Campaign = camp()): Phase | null {
  if (c.statut !== 'ouverte') return null;
  const avant = phase(c),
    apres = phase({ ...c, [f]: v });
  return avant === apres ? null : apres;
}

/** Libellé court d'une étape, pour les confirmations. */
export const PHASE_LIB: Record<Phase, string> = {
  preparation: 'en préparation',
  saisie: 'en saisie',
  validation: 'en validation',
  annonces: 'en annonces',
  cloturee: 'clôturée',
};
/** Récapitulatif des dossiers non validés, sans changer de campagne. */
export function clotureRestante(c: Campaign) {
  const dossiers = TEAMS.flatMap((t) => {
    const d = c.reviews?.[t.id];
    const concerne = E.some((e) => e.team === t.id);
    if (d && !d.reason && d.step >= d.route.length) return [];
    if (!d && !concerne) return [];
    return [`${t.nom} · ${!d ? 'non transmis' : d.reason ? 'à corriger par le manager' : 'en attente de ' + reviewerName(d.route[d.step])}`];
  });
  const mesures = Object.values(c.id === S.cur ? S.m : S.store[c.id] || {}).filter((m) => m.val && m.st !== 'validee').length;
  return { dossiers, mesures };
}
export function setCampStatus(id: string, st: CampStatus) {
  const c = S.camps.find((c) => c.id === id);
  if (!canAdm() || !c || c.statut === st) return false;
  if (st === 'cloturee' && (!canCloseCamp() || c.statut !== 'ouverte')) return false;
  if (c.statut === 'cloturee' && !canCloseCamp()) return false;
  snap();
  c.statut = st;
  S.jp = S.jp || [];
  S.jp.push({ c: id, at: now(), by: user().nom, txt: `Campagne · statut : ${STATUTS[st].toLowerCase()}` });
  save();
  return true;
}
export function setCampField(f: keyof Campaign, raw: string, num: (v: unknown) => number) {
  const c = camp();
  if (f === 'clo' && (!canAdm() || c.statut === 'cloturee' || checkCampDate('clo', raw, c))) return;
  snap();
  if (f === 'plafond' || f === 'delai' || f === 'annee') (c[f] as number) = num(raw);
  else if (f === 'moisMasse') c.moisMasse = Math.max(1, Math.min(12, Math.round(num(raw)) || 12));
  else if (f === 'jddDiv') c.jddDiv = Math.max(1, Math.min(31, Math.round(num(raw) * 100) / 100 || 21.67));
  else if (f === 'snb') c.snb = Math.max(-20, Math.min(20, Math.round(num(raw) * 1000) / 1000 || 0));
  else (c[f] as string) = raw.trim();
  if (f === 'nom' && !c.nom) c.nom = 'Campagne ' + c.annee;
  const v = c[f];
  trace(`${FIELD_LIB[f as string] || String(f)} : ${typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? fD(v) : typeof v === 'number' ? frDec(v) : String(v)}`);
  save();
}
const FIELD_LIB: Record<string, string> = {
  nom: 'Campagne · nom',
  ouv: 'Campagne · ouverture de la saisie',
  trans: 'Campagne · limite de transmission',
  arb: 'Campagne · validation finale',
  clo: 'Campagne · date indicative de clôture',
  snb: 'Référentiels · revalorisation du SNB (%)',
  snbEffet: 'Référentiels · date d’effet du SNB',
  moisMasse: 'Référentiels · mois couverts par l’extraction',
  jddDiv: 'Référentiels · jours pour valoriser un JDD',
};
/** Jalons ajoutés au calendrier par les RH. */
export const jalons = () => [...(camp().jalons || [])].sort((a, b) => a.date.localeCompare(b.date));
export function addJalon(lib: string, date: string, notify: Notify, action?: JalonAction) {
  if (!canAdm()) return false;
  if (!lib.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    notify('Indiquez le nom et la date du jalon.');
    return false;
  }
  snap();
  const c = camp();
  c.jalons = [...(c.jalons || []), { id: Date.now().toString(36), lib: lib.trim(), date, ...(action ? { action } : {}) }];
  trace(`Campagne · date ajoutée : ${lib.trim()} le ${fD(date)}${action ? ' · ' + JALON_ACTIONS[action].toLowerCase() : ''}`);
  save();
  notify('Date ajoutée au calendrier.', true);
  return true;
}
export function setJalon(id: string, patch: { lib?: string; date?: string; action?: JalonAction | '' }) {
  const c = camp(),
    j = c.jalons?.find((x) => x.id === id);
  if (!canAdm() || !j) return;
  snap();
  if (patch.lib !== undefined && patch.lib.trim()) j.lib = patch.lib.trim();
  if (patch.date) j.date = patch.date;
  if (patch.action !== undefined) {
    if (patch.action) j.action = patch.action;
    else delete j.action;
  }
  trace(`Campagne · ${j.lib} : ${fD(j.date)}${j.action ? ' · ' + JALON_ACTIONS[j.action].toLowerCase() : ''}`);
  save();
}
export function removeJalon(id: string) {
  const c = camp(),
    j = c.jalons?.find((x) => x.id === id);
  if (!canAdm() || !j) return;
  snap();
  c.jalons = c.jalons!.filter((x) => x.id !== id);
  trace(`Campagne · date retirée : ${j.lib}`);
  save();
}

/* ---------- saisie ouverte ou fermée : jalons à action et réglage par direction ---------- */

export const JALON_ACTIONS: Record<JalonAction, string> = {
  fermer: 'Fermer la saisie',
  ouvrir: 'Rouvrir la saisie',
};
export type SaisieForce = '' | 'ouverte' | 'fermee';

export const ETAPES: CampDate[] = ['ouv', 'trans', 'arb', 'clo'];
const ETAPE_LIB: Record<CampDate, string> = {
  ouv: 'Ouverture de la saisie',
  trans: 'Limite de transmission',
  arb: 'Validation finale',
  clo: 'Clôture indicative',
};
/** Nom d'une des quatre dates du calendrier : celui donné par les RH, sinon le nom par défaut (ou celui passé). */
export const etapeLib = (k: CampDate, c: Campaign = camp(), def: string = ETAPE_LIB[k]) => k === 'clo' ? ETAPE_LIB.clo : c.etapes?.[k]?.lib || def;
/** Les quatre dates du calendrier vues comme des jalons (id = clé de la date). */
export const etapesJalons = (c: Campaign = camp()): Jalon[] =>
  ETAPES.map((k) => ({ id: k, lib: etapeLib(k, c), date: c[k], ...(k !== 'clo' && c.etapes?.[k]?.action ? { action: c.etapes[k]!.action } : {}) }));
/** Les RH renomment une des quatre dates ou changent son action (« » : aucune). */
export function setEtape(k: CampDate, patch: { lib?: string; action?: JalonAction | '' }) {
  const c = camp();
  if (!canAdm() || c.statut === 'cloturee' || !ETAPES.includes(k) || k === 'clo') return false;
  snap();
  const e = { ...(c.etapes?.[k] || {}) };
  if (patch.lib !== undefined) {
    const l = patch.lib.trim();
    if (l && l !== ETAPE_LIB[k]) e.lib = l;
    else delete e.lib;
  }
  if (patch.action !== undefined) {
    if (patch.action) e.action = patch.action;
    else delete e.action;
  }
  c.etapes = { ...(c.etapes || {}), [k]: e };
  if (!e.lib && !e.action) delete c.etapes[k];
  if (!Object.keys(c.etapes).length) delete c.etapes;
  trace(`Campagne · ${etapeLib(k, c)} : ${fD(c[k])}${e.action ? ' · ' + JALON_ACTIONS[e.action].toLowerCase() : ''}`);
  save();
  return true;
}

/**
 * Dernier jalon à action déjà atteint (jour du jalon compris), parmi les quatre dates du calendrier et les jalons ajoutés, ou null.
 * À date égale, un jalon ajouté passe après les quatre dates, et le dernier ajouté l'emporte.
 */
export function jalonActif(c: Campaign = camp(), t: string = today()) {
  let last: Jalon | null = null;
  for (const j of [...etapesJalons(c), ...(c.jalons || [])]) if (j.action && j.date && j.date <= t && (!last || j.date >= last.date)) last = j;
  return last;
}
/** État de la saisie d'une direction : ouverte ou fermée, et d'où il vient (réglage RH, jalon, ou rien). */
export function saisieDir(group: string, c: Campaign = camp(), t: string = today()) {
  const force = c.saisieDir?.[group];
  if (force) return { ouverte: force === 'ouverte', force: force as SaisieForce, jalon: null as Jalon | null };
  const j = jalonActif(c, t);
  return { ouverte: !j || j.action === 'ouvrir', force: '' as SaisieForce, jalon: j };
}
/** La saisie des managers de cette équipe est-elle fermée (par un jalon ou par les RH) ? Toujours non hors campagne ouverte. */
export function saisieFermee(team: string, c: Campaign = camp(), t: string = today()) {
  if (c.statut !== 'ouverte' || !TEAM[team]) return false;
  return !saisieDir(gOf(team), c, t).ouverte;
}
/** Le manager ne peut plus rien changer : dossier en validation, ou saisie fermée (sauf dossier renvoyé, qui reste corrigeable). */
export const saisieBloquee = (team: string) => locked(team) || (saisieFermee(team) && !dossier(team)?.reason);
/** Nombre de directions dont la saisie est fermée. */
export const nbDirFermees = (c: Campaign = camp(), t: string = today()) => grps().filter((g) => !saisieDir(g, c, t).ouverte).length;
/** Les RH ouvrent ou ferment la saisie d'une direction ; « » la rend au calendrier. */
export function setSaisieDir(group: string, v: SaisieForce) {
  const c = camp();
  if (!canAdm() || c.statut === 'cloturee' || !grps().includes(group)) return false;
  snap();
  if (v) (c.saisieDir ??= {})[group] = v;
  else if (c.saisieDir) {
    delete c.saisieDir[group];
    if (!Object.keys(c.saisieDir).length) delete c.saisieDir;
  }
  trace(`Campagne · saisie ${group} : ${v === 'ouverte' ? 'ouverte' : v === 'fermee' ? 'fermée' : 'selon le calendrier'}`);
  save();
  return true;
}
export function setCampLib(k: EnvKey, raw: string) {
  snap();
  camp().lib[k] = raw.trim() || camp().lib[k];
  applyCamp();
  save();
}
export function setEnvMode(k: EnvKey, mode: string) {
  if (k === 'nr') return;
  snap();
  camp().cfg[k].mode = mode;
  trace(`Enveloppes · ${ENVS[k].lib} : ${mode === 'pct' ? '% de la masse salariale' : 'montant par équipe'}`);
  save();
}
export function setEnvValue(k: EnvKey, team: string, v: number) {
  if (k === 'nr') return;
  snap();
  camp().cfg[k].v[team] = Math.max(0, v);
  // les RH reprennent la main sur l'équipe : la répartition du CODIR pour sa direction est abandonnée
  if (TEAM[team]) delete camp().primeSplit?.[k]?.[gOf(team)];
  trace(`Enveloppes · ${ENVS[k].lib}, ${team === '*' ? 'unité' : TEAM[team]?.nom || team} : ${ENVS[k].u === 'nr' ? v + ' NR' : fE(Math.max(0, v))}`);
  save();
}
export function setEnvParam(k: EnvKey, f: 'pct' | 'ratio', v: number) {
  if (k === 'nr') return;
  snap();
  camp().cfg[k][f] = Math.max(0, v);
  trace(`Enveloppes · ${ENVS[k].lib} : ${frDec(Math.max(0, v))}${f === 'pct' ? ' % de la masse salariale' : ''}`);
  save();
}
/* ---------- import ---------- */

type ImportRes = { emps: ImportData['emps']; pb: string[]; found: number; resp?: ResponsableImport[]; mgrs?: ManagerImport[] };

/** Toutes les mesures, campagne courante comprise : [campagne, mesures]. */
const allMeasures = (): [string, Measures][] => [[S.cur, S.m], ...Object.entries(S.store)];

/**
 * Équipes d'avant et d'après l'import : une équipe est la même si elle garde son rattachement
 * (DUM, SDUM, FSDUM) et son nom. Renvoie l'id de la nouvelle équipe pour chaque ancien id.
 */
function teamMap(res: ImportRes): Record<string, string> {
  const oldEmps = S.imp?.emps || [],
    oldOf = importTeamOf(oldEmps),
    newOf = importTeamOf(res.emps),
    newId: Record<string, string> = {},
    map: Record<string, string> = {};
  res.emps.forEach((e) => {
    const k = newOf(e).key;
    if (!newId[k]) newId[k] = 't' + (Object.keys(newId).length + 1);
  });
  oldEmps.forEach((e) => {
    const k = oldOf(e).key;
    if (e.team && newId[k]) map[e.team] = newId[k];
  });
  return map;
}

/** Équipes qui ont une enveloppe réglée à la main et qui ne sont plus dans le fichier. */
function enveloppesPerdues(map: Record<string, string>) {
  const ids = new Set<string>();
  S.camps.forEach((c) =>
    Object.values(c.cfg).forEach((x) => Object.keys(x.v).forEach((t) => t !== '*' && !map[t] && +x.v[t] && ids.add(t))),
  );
  return [...ids].map((t) => TEAM[t]?.nom || t);
}

/** Ce que l'import va changer, pour la fenêtre de confirmation des RH. */
export interface ImportBilan {
  /** Des données importées sont déjà en place : les mesures des salariés retrouvés sont gardées. */
  reimport: boolean;
  salaries: number;
  equipes: number;
  ecartees: number;
  /** Mesures gardées (salariés présents dans le fichier), dont celles à retransmettre. */
  gardees: number;
  aRetransmettre: number;
  /** Mesures perdues : salariés absents du fichier (ou toutes, au premier import). */
  perdues: number;
  /** Salariés absents du fichier qui avaient des mesures. */
  sortants: string[];
  dossiers: number;
  /** Équipes dont l'enveloppe réglée à la main disparaît avec elles. */
  enveloppesPerdues: string[];
  saisieOuverte: boolean;
}

export function bilanImport(res: ImportRes): ImportBilan {
  const reimport = !!S.imp,
    keep = new Set(res.emps.map((e) => e.nni)),
    teamOf = importTeamOf(res.emps),
    sortants = new Set<string>();
  let gardees = 0, aRetransmettre = 0, perdues = 0;
  allMeasures().forEach(([, ms]) =>
    Object.values(ms).forEach((m) => {
      if (reimport && keep.has(m.nni)) {
        gardees++;
        if (m.st === 'transmise' || m.st === 'renvoyee') aRetransmettre++;
      } else {
        perdues++;
        if (EMP[m.nni]) sortants.add(EMP[m.nni].nom);
      }
    }),
  );
  return {
    reimport,
    salaries: res.emps.length,
    equipes: new Set(res.emps.map((e) => teamOf(e).key)).size,
    ecartees: res.pb.length,
    gardees,
    aRetransmettre,
    perdues,
    sortants: reimport ? [...sortants].sort((x, y) => x.localeCompare(y)) : [],
    dossiers: S.camps.reduce((n, c) => n + Object.keys(c.reviews || {}).length, 0),
    enveloppesPerdues: reimport ? enveloppesPerdues(teamMap(res)) : [],
    saisieOuverte: S.camps.some((c) => c.statut === 'ouverte'),
  };
}

/** Le bilan en phrases, pour la fenêtre de confirmation. */
export function libBilanImport(b: ImportBilan): string[] {
  const n = (x: number, one: string, many: string) => `${x} ${x > 1 ? many : one}`;
  const l = [`${n(b.salaries, 'salarié', 'salariés')} répartis en ${n(b.equipes, 'équipe', 'équipes')}.`];
  if (b.ecartees) l.push(`${n(b.ecartees, 'ligne écartée', 'lignes écartées')} : le détail s'affichera dans cet écran après l'import.`);
  l.push('Les habilitations de simulation sont reconstruites avec la nouvelle organisation ; les droits du serveur d’entreprise restent inchangés.');
  if (!b.reimport) {
    l.push('Les données de démonstration sont remplacées : mesures, commentaires et paramétrage des campagnes repartent de zéro.');
    return l;
  }
  if (b.gardees)
    l.push(
      `${n(b.gardees, 'mesure gardée', 'mesures gardées')} pour les salariés retrouvés dans le fichier.` +
        (b.aRetransmettre
          ? b.aRetransmettre > 1
            ? ` ${b.aRetransmettre} étaient transmises ou renvoyées : elles repassent en brouillon et devront être transmises de nouveau.`
            : ' 1 était transmise ou renvoyée : elle repasse en brouillon et devra être transmise de nouveau.'
          : ''),
    );
  if (b.perdues) {
    const noms = b.sortants.slice(0, 5).join(', ') + (b.sortants.length > 5 ? ` et ${b.sortants.length - 5} autres` : '');
    l.push(`${n(b.perdues, 'mesure supprimée', 'mesures supprimées')} : ${b.sortants.length > 1 ? 'salariés absents' : 'salarié absent'} du fichier${noms ? ` (${noms})` : ''}.`);
  }
  if (b.dossiers)
    l.push(`${n(b.dossiers, 'dossier de validation repart', 'dossiers de validation repartent')} de zéro, car les équipes sont reconstruites à partir du fichier.`);
  l.push(
    'Les enveloppes restent attachées à leur équipe. Celles calculées sur la masse salariale ou sur les effectifs se recalculent avec les salariés ajoutés ou retirés ; les montants saisis équipe par équipe sont gardés.',
  );
  if (b.enveloppesPerdues.length)
    l.push(`${b.enveloppesPerdues.length > 1 ? 'Ces équipes ne sont plus' : "Cette équipe n'est plus"} dans le fichier, leur enveloppe saisie est retirée : ${b.enveloppesPerdues.join(', ')}.`);
  l.push("Le paramétrage des campagnes est conservé. Les délégations et les changements d'équipe sont à refaire.");
  return l;
}

/**
 * Onglet « Organisation » du fichier RH : nomme la Direction (périmètre « Unité », « Direction » ou le nom de l'unité),
 * le responsable de chaque direction (libellé ou code DUM) et le chef de chaque sous-direction ou service
 * (libellé ou code SDUM/FSDUM). Le rôle se déduit du niveau du périmètre. Renvoie les lignes ignorées.
 */
export function appliquerOrganisation(rows: ResponsableImport[]): string[] {
  const pb: string[] = [], emps = S.imp?.emps || [];
  const eq = (a?: string, b?: string) => !!a && !!b && nrm(a) === nrm(b);
  for (const r of rows) {
    const l = `Organisation, ligne ${r.ligne}`;
    if (!r.perim || !r.nni) { pb.push(`${l} : périmètre ou NNI manquant, ligne ignorée.`); continue; }
    if (!/^[A-Z0-9._-]{1,64}$/.test(r.nni)) { pb.push(`${l} : NNI « ${r.nni} » illisible, ligne ignorée.`); continue; }
    const nom = EMP[r.nni]?.nom || pretty(r.nom);
    if (!nom) { pb.push(`${l} : ${r.nni} n’est pas dans le fichier, ajoutez son nom dans la colonne « Nom ».`); continue; }
    const p = r.perim;
    if (['unite', 'direction', 'directiondunite'].includes(nrm(p)) || eq(p, ENTITE) || emps.some((e) => eq(e.unite, p) || eq(e.uniteCode, p))) {
      const id = personne('dir', r.nni, nom);
      S.camps.forEach((c) => (c.director = id));
      continue;
    }
    const g = grps().find((x) => eq(x, p)) || emps.find((e) => eq(e.dumCode, p))?.dum;
    if (g && grps().includes(g)) {
      // une personne (un NNI) responsable de plusieurs directions n'a qu'un profil
      const o = (S.org ??= {}), id = personne('dir', r.nni, nom);
      o.dum = { ...o.dum, [g]: id };
      if (o.dumNom?.[g]) delete o.dumNom[g];
      continue;
    }
    const e = emps.find((x) => eq(x.sdumCode, p) || eq(x.fsdumCode, p));
    const section = e ? (eq(e.sdumCode, p) ? e.sdum : e.fsdum) : p;
    const label = TEAMS.flatMap((t) => [t.sdum, t.service, t.leaf === 'SDUM' || t.leaf === 'FSDUM' ? t.nom : undefined]).find((x) => eq(x, section));
    const teams = label ? equipesDeSection(label) : [];
    if (!teams.length) { pb.push(`${l} : périmètre « ${p} » introuvable dans le fichier, ligne ignorée.`); continue; }
    const id = personne('mdm', r.nni, nom), o = (S.org ??= {});
    o.tm = { ...o.tm, ...Object.fromEntries(teams.map((t) => [t, id])) };
  }
  fusionnerCodir();
  nettoyerPersonnes();
  return pb;
}

/** Mots d'un libellé, sans accents ni ponctuation, sans les mots vides. */
const mots = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((m) => m.length > 2 && !['des', 'les', 'aux'].includes(m));
/** « ctre » abrège « centre », « prog » « programmation », « suvi » « suivi » : mêmes initiales, lettres dans l'ordre. */
const abrege = (a: string, b: string) => {
  const [c, l] = a.length <= b.length ? [a, b] : [b, a];
  if (c[0] !== l[0]) return false;
  let i = 0;
  for (const x of l) if (x === c[i]) i++;
  return i === c.length;
};
/**
 * Service désigné par le libellé de rattachement d'un chef de service. Un libellé « U-… » (unité du chef)
 * désigne le service voisin de la même direction dont le nom lui ressemble le plus ; à égalité, rien.
 */
export function sectionDe(dum: string, sdum: string): string | undefined {
  const eq = (a?: string, b?: string) => !!a && !!b && nrm(a) === nrm(b);
  const all = [...new Set(TEAMS.filter((t) => !dum || eq(gOf(t.id), dum)).flatMap((t) => [t.sdum, t.service, t.leaf === 'SDUM' || t.leaf === 'FSDUM' ? t.nom : undefined]).filter((x): x is string => !!x))];
  const exact = all.find((x) => eq(x, sdum));
  if (exact) return exact;
  const m = mots(sdum.replace(/^\s*U\s*-\s*/i, ''));
  if (!m.length) return undefined;
  const score = (x: string) => {
    const n = mots(x);
    return m.filter((a) => n.some((b) => abrege(a, b))).length / Math.max(m.length, n.length);
  };
  const best = all.map((x) => [x, score(x)] as const).sort((a, b) => b[1] - a[1]);
  return best[0] && best[0][1] >= 0.5 && (!best[1] || best[1][1] < best[0][1]) ? best[0][0] : undefined;
}

/**
 * Onglet des managers du fichier RH : le rôle se déduit de l'emploi et du rattachement.
 * Adjoint : ignoré. Chef de service : chef du service de rattachement (« U-… » rapproché du service voisin).
 * Responsable d'équipe ou d'entité, avec un FSDUM : manager de cette équipe.
 * Sans FSDUM, rattaché à l'état-major (« D-… » ou « ETAT-MAJOR … ») : Direction si la DUM est « DIRECTION »,
 * sinon responsable de la direction. Renvoie les lignes ignorées, sauf les adjoints.
 */
export function appliquerManagers(rows: ManagerImport[]): string[] {
  const pb: string[] = [];
  const eq = (a?: string, b?: string) => !!a && !!b && nrm(a) === nrm(b);
  const res: ResponsableImport[] = [];
  for (const r of rows) {
    const l = `Managers, ligne ${r.ligne}`, emp = nrm(r.emploi), nom = EMP[r.nni]?.nom || r.nom;
    if (!nom) { pb.push(`${l} : ${r.nni} sans nom, ligne ignorée.`); continue; }
    if (emp.includes('adjoint')) continue;
    if (emp.includes('chefdeservice')) {
      const s = sectionDe(r.dum, r.sdum);
      if (s) res.push({ ligne: r.ligne, perim: s, nni: r.nni, nom });
      else pb.push(`${l} : service de ${nom} (« ${r.sdum} ») introuvable ou ambigu, à affecter dans l'organigramme.`);
      continue;
    }
    if (/responsabled(equipe|entite)/.test(emp) && r.fsdum) {
      const t = TEAMS.find((x) => eq(x.nom, r.fsdum) && (!r.sdum || !x.sdum || eq(x.sdum, r.sdum)));
      if (t) {
        const o = (S.org ??= {});
        o.mg = { ...o.mg, [t.id]: nom };
        o.mgNni = { ...o.mgNni, [t.id]: r.nni };
      }
      else pb.push(`${l} : équipe « ${r.fsdum} » de ${nom} introuvable.`);
      continue;
    }
    if (!r.fsdum && (/^d\s*-/i.test(r.sdum) || /etat\s*-?\s*major/i.test(r.sdum))) {
      if (nrm(r.dum) === 'direction') res.push({ ligne: r.ligne, perim: 'Unité', nni: r.nni, nom });
      else if (grps().some((g) => eq(g, r.dum))) res.push({ ligne: r.ligne, perim: grps().find((g) => eq(g, r.dum))!, nni: r.nni, nom });
      else pb.push(`${l} : direction « ${r.dum} » de ${nom} absente de l'extraction.`);
      continue;
    }
    pb.push(`${l} : rôle de ${nom} (« ${r.emploi} ») non reconnu, à affecter dans l'organigramme.`);
  }
  for (const m of Object.entries(S.org?.mg || {})) {
    const u = USERS.find((x) => x.role === 'manager' && x.team === m[0]);
    if (TEAM[m[0]]) {
      TEAM[m[0]].mgr = m[1];
      if (S.org?.mgNni?.[m[0]]) TEAM[m[0]].mgrNni = S.org.mgNni[m[0]];
    }
    if (u) {
      u.nom = m[1];
      u.nni = TEAM[m[0]]?.mgrNni;
    }
  }
  return [...pb, ...appliquerOrganisation(res).map((x) => x.replace(/^Organisation/, 'Managers'))];
}

/** Garde, pour les salariés encore présents, ce qui est rattaché à leur NNI. */
function keepByNni<T>(o: Record<string, T> | undefined, keep: Set<string>) {
  if (!o) return o;
  const r: Record<string, T> = {};
  for (const k in o) if (keep.has(k)) r[k] = o[k];
  return r;
}

/**
 * Enregistre un fichier RH. Premier import (données de démonstration en place) : tout repart de zéro.
 * Réimport : les mesures, commentaires, examens, annonces et profils corrigés des salariés retrouvés sont gardés,
 * ainsi que le paramétrage des campagnes et les enveloppes de chaque équipe retrouvée. Les dossiers de validation
 * et délégations repartent de zéro, et les mesures transmises redeviennent des brouillons.
 */
export function commitImport(file: string, sheet: string, res: ImportRes) {
  if (DEMO_PUBLIQUE) throw new Error('L’import de fichiers RH est désactivé dans la démonstration publique.');
  const reimport = !!S.imp,
    keep = new Set(res.emps.map((e) => e.nni)),
    map = reimport ? teamMap(res) : {};
  snap();
  // Les droits simulés sont reconstruits à partir du nouvel organigramme.
  // Les véritables habilitations sont exclusivement gérées par le serveur.
  delete S.habLocal;
  S.del = [];
  S.imp = {
    file,
    sheet,
    date: new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
    emps: res.emps,
    pb: res.pb,
    found: res.found,
  };
  selectPath([]);
  S.org = {};
  if (reimport) {
    const keepM = (ms: Measures) => {
      const r: Measures = {};
      Object.entries(ms).forEach(([k, m]) => {
        if (!keep.has(m.nni)) return;
        if (m.st === 'transmise' || m.st === 'renvoyee') {
          m.st = 'brouillon';
          delete m.sent;
          logM(m, 'Repassée en brouillon', '', '', 'Réimport du fichier RH : à transmettre de nouveau');
        }
        r[k] = m;
      });
      return r;
    };
    S.m = keepM(S.m);
    Object.keys(S.store).forEach((c) => (S.store[c] = keepM(S.store[c])));
    S.com = keepByNni(S.com, keep)!;
    for (const c in S.rev || {}) S.rev![c] = keepByNni(S.rev![c], keep)!;
    for (const c in S.ann || {}) S.ann![c] = keepByNni(S.ann![c], keep)!;
    // les corrections de profil des RH sont gardées pour les salariés retrouvés (RG-142)
    if (S.profEmp) S.profEmp = keepByNni(S.profEmp, keep);
  } else {
    S.m = {};
    S.com = {};
    S.store = {};
    S.rev = {};
    S.ann = {};
    delete S.profEmp;
    delete S.jp;
  }
  // aucun profil n'est livré en entreprise : les profils fictifs de la démo partent au premier import
  S.profils = profils().filter((p) => !p.demo);
  // profils déduits des codes DATA du fichier, primes cochées (RG-152)
  const profilsCrees = creerProfilsData(res.emps);
  S.camps.forEach((c) => {
    delete c.reviews; delete c.supervisors; delete c.director;
    if (!reimport) { delete c.nrGroups; delete c.primeSplit; delete c.rep; }
    if (reimport) {
      // les enveloppes suivent leur équipe, retrouvée par son rattachement et son nom
      Object.values(c.cfg).forEach((x) => {
        const v: Record<string, number> = {};
        for (const t in x.v) if (t === '*') v[t] = x.v[t]; else if (map[t]) v[map[t]] = x.v[t];
        x.v = v;
      });
      // valeurs figées d'une équipe : elles suivent l'équipe ; celles d'une équipe disparue sont abandonnées
      Object.values(c.rep || {}).forEach((r) => {
        const fix: Record<string, number> = {};
        for (const key in r.fix) {
          const p = JSON.parse(key) as string[];
          if (p[0] !== 'team') fix[key] = r.fix[key];
          else if (map[p[1]]) fix[teamKey(map[p[1]])] = r.fix[key];
        }
        r.fix = fix;
      });
      if (c.nrGroups)
        c.nrGroups = c.nrGroups
          .map((g) => ({ ...g, members: g.members.filter((t) => map[t]).map((t) => map[t]).sort() }))
          .filter((g) => g.members.length);
      return;
    }
    c.lib = { nr: 'Enveloppe NR', pp: 'RVI', pe: 'PVPA', rc: RC_LIB, gl: GL_LIB, rs: RS_LIB };
    c.plafond = 15;
    c.cfg = {
      nr: { mode: 'u', v: {} },
      pp: { mode: 'pct', pct: 8, v: {} },
      pe: { mode: 'pct', pct: 1, v: {} },
      rc: { mode: 'pct', pct: 2.5, v: {} },
      gl: { mode: 'pct', pct: 3, v: {} },
      rs: { mode: 'u', v: { '*': 0 } },
    };
  });
  applyImport();
  const pbOrg = [...appliquerManagers(res.mgrs || []), ...appliquerOrganisation(res.resp || [])];
  if (pbOrg.length) S.imp.pb = [...S.imp.pb, ...pbOrg];
  if (profilsCrees.length) trace(`Profils · créés d’après les codes DATA : ${profilsCrees.join(', ')}`);
  applyCamp();
  S.user = 'ig';
  fixeIdentite?.();
  save();
  return pbOrg;
}

/* ---------- organisation et délégations ---------- */

export const orgMdms = () => USERS.filter((x) => x.role === 'mdm');
export const dumOwnerName = (group: string) => {
  const oid = dumOwner(group);
  const u = oid ? USERS.find(x => x.id === oid) : undefined;
  return u && u.nom !== group ? u.nom : '';
};
export const dirGroups = () => grps().filter(g => g !== 'DIRECTION' && g !== ENTITE);
export const grps = () => [...new Set(TEAMS.map((t) => t.grp || ENTITE))].sort((a, b) => a.localeCompare(b));
export const gOf = (t: string) => TEAM[t].grp || ENTITE;

export type OrgIssue = { kind: 'director' | 'dum' | 'sup' | 'mgr'; label: string; target?: string };
export function orgDiagnostic(): OrgIssue[] {
  const out: OrgIssue[] = [];
  if (!directorId() || !USERS.some(u => u.id === directorId() && u.role === 'dir'))
    out.push({ kind: 'director', label: 'Aucune direction d’unité désignée' });
  for (const g of dirGroups()) {
    const oid = dumOwner(g);
    const u = oid ? USERS.find(x => x.id === oid) : undefined;
    if (!oid || !u || !isDum(u) || u.nom === g)
      out.push({ kind: 'dum', label: `${g} : pas de responsable de direction`, target: g });
  }
  const sections = new Map<string, string[]>();
  for (const t of TEAMS) {
    const key = t.sdum || t.service || '';
    if (key) {
      if (!sections.has(key)) sections.set(key, []);
      sections.get(key)!.push(t.id);
    }
  }
  for (const [name, ids] of sections) {
    const s = new Set(ids.map(id => supervisorId(id)));
    const sup = s.size === 1 ? [...s][0] : undefined;
    if (!sup || !USERS.some(u => u.id === sup))
      out.push({ kind: 'sup', label: `${name} : aucun N+1 affecté`, target: ids[0] });
  }
  for (const t of TEAMS) {
    if (!t.mgr)
      out.push({ kind: 'mgr', label: `${t.nom} : pas de manager`, target: t.id });
  }
  return out;
}

/** Synchronise le responsable de direction depuis les habilitations (codir ajouté/retiré dans Droits). */
export function syncDumOwner(group: string, nom: string | null, nni?: string) {
  const poste = USERS.find(u => u.id === 'dum:' + group);
  const o = (S.org ??= {});
  if (nom && nni) {
    const id = personne('dir', nni, nom);
    if (poste) poste.nom = group;
    o.dum = { ...o.dum, [group]: id };
    if (o.dumNom?.[group]) delete o.dumNom[group];
    camp().nrGroups?.filter(g => g.group === group).forEach(g => (g.owner = id));
  } else if (nom) {
    if (poste) poste.nom = nom;
    o.dum = { ...o.dum, [group]: 'dum:' + group };
    o.dumNom = { ...o.dumNom, [group]: nom };
  } else {
    const id = o.dum?.[group];
    if (id && (!nni || id === 'dir:' + nni.trim().toUpperCase() || id === 'dum:' + group)) delete o.dum![group];
    if (o.dumNom?.[group]) delete o.dumNom[group];
    if (poste) poste.nom = group;
  }
  nettoyerPersonnes();
  save();
}

/** Équipes dont un service ou une sous-direction (libellé) est le périmètre. */
export const equipesDeSection = (section: string) =>
  TEAMS.filter((t) => [t.sdum, t.service].includes(section) || (t.nom === section && (t.leaf === 'SDUM' || t.leaf === 'FSDUM'))).map((t) => t.id);

/** Synchronise la Direction depuis les habilitations (rôle Direction ajouté ou retiré dans Droits). */
export function syncDirection(nni: string, nom: string | null) {
  const id = 'dir:' + nni.trim().toUpperCase();
  if (nom) {
    personne('dir', nni, nom);
    camp().director = id;
  } else if (camp().director === id) delete camp().director;
  nettoyerPersonnes();
  save();
}
/** Synchronise le chef de service depuis les habilitations (Manager d'un service ajouté ou retiré dans Droits). */
export function syncChef(section: string, nni: string, nom: string | null) {
  const id = 'mdm:' + nni.trim().toUpperCase(), o = (S.org ??= {});
  const teams = equipesDeSection(section).filter((t) => !locked(t));
  if (nom) {
    personne('mdm', nni, nom);
    o.tm = { ...o.tm, ...Object.fromEntries(teams.map((t) => [t, id])) };
  } else if (o.tm) for (const t of teams) if (o.tm[t] === id) delete o.tm[t];
  nettoyerPersonnes();
  save();
}

/** Change l'équipe d'un salarié, le regroupement ou le manager d'une équipe. */
export function orgSet(kind: 'mv' | 'tg' | 'tm' | 'mg', k: string, v: string, notify: Notify) {
  if (!canAdm()) return;
  if (kind === 'mv' && S.camps.some(c => [EMP[k].team,v].some(t => c.reviews?.[t] && !c.reviews[t].reason && c.statut !== 'cloturee')))
    return notify('Changement impossible pendant la validation de cette équipe.');
  snap();
  S.org = S.org || {};
  const o = S.org;
  if (kind === 'mv') {
    o.mv = o.mv || {};
    const e = EMP[k],
      from = TEAM[e.team].nom;
    o.mv[k] = v;
    e.team = v;
    save();
    applyCamp();
    notify(`${e.nom} passe de ${from} à ${TEAM[v].nom}.`, true);
  } else if (kind === 'tg') {
    o.tg = o.tg || {};
    o.tg[k] = v;
    TEAM[k].grp = v;
    save();
    notify(`${TEAM[k].nom} rejoint ${v}.`, true);
  } else if (kind === 'tm') {
    o.tm = o.tm || {};
    o.tm[k] = v;
    save();
    notify(`${TEAM[k].nom} rattachée à ${v ? USERS.find((u) => u.id === v)!.nom : 'la direction'}.`, true);
  } else {
    o.mg = o.mg || {};
    o.mg[k] = v;
    const n = E.find((e) => e.team === k && e.nom === v)?.nni;
    o.mgNni = { ...o.mgNni };
    if (n) o.mgNni[k] = n;
    else delete o.mgNni[k];
    applyOrg();
    save();
    notify(`${v} devient manager de ${TEAM[k].nom}.`, true);
  }
}

export function addDelegation(d: Delegation, notify: Notify) {
  if (d.au && d.du && d.au < d.du) {
    notify('La date de fin est avant la date de début.');
    return;
  }
  snap();
  (S.del = S.del || []).push(d);
  save();
  notify(`Délégation ajoutée : ${(USERS.find((u) => u.id === d.a) || { nom: '' }).nom} sur ${TEAM[d.team].nom}.`, true);
}
export function removeDelegation(i: number, notify: Notify) {
  snap();
  S.del.splice(i, 1);
  save();
  notify('Délégation retirée.', true);
}

export function setUser(id: string) {
  clearUndo();
  selectPath([]);
  // une personne n'a qu'un profil : celui de sa fonction la plus élevée
  const u = USERS.find((x) => x.id === id);
  S.user = u ? profilPrincipal(u).id : id;
  save();
}

/* ---------- bilan et exports ---------- */

export interface TeamBilan {
  yr: number;
  full: number;
  pr: number;
  cnt: Record<MType, number>;
  ben: Set<string>;
}
export interface Bilan {
  yr: number;
  full: number;
  pr: number;
  ben: Set<string>;
  teams: Record<string, TeamBilan>;
}
/** Surcoûts (sur l'année et en année pleine), primes et bénéficiaires du périmètre. */
export interface ReportFilter { team: string; type: string; status: string }
function matchesReport(m: Measure, f?: ReportFilter) {
  return !f || ((!f.team || EMP[m.nni].team === f.team) && (!f.type || m.t === f.type) && (!f.status || m.st === f.status));
}
export function bilanData(mode: 'prop' | 'val', filter?: ReportFilter): Bilan {
  const tids = scopeTeams(),
    pick = (m: Measure) => mode === 'prop' || m.st === 'validee';
  const res: Bilan = { yr: 0, full: 0, pr: 0, ben: new Set(), teams: {} };
  tids.forEach(
    (id) => (res.teams[id] = { yr: 0, full: 0, pr: 0, cnt: { nr: 0, gf: 0, ai: 0, pp: 0, pe: 0, rs: 0, jd: 0 }, ben: new Set() }),
  );
  scopeMeasures().forEach((m) => {
    if (!m.val || !matchesReport(m, filter) || !pick(m) || !inCamp(m)) return;
    const T = res.teams[EMP[m.nni].team];
    T.cnt[m.t]++;
    T.ben.add(m.nni);
    res.ben.add(m.nni);
    if (m.t === 'nr' || m.t === 'gf' || m.t === 'ai' || m.t === 'rs') {
      const f = deltaFull(m),
        y = f * yearFrac(m.date);
      res.full += f;
      res.yr += y;
      T.full += f;
      T.yr += y;
    } else {
      const a = m.t === 'jd' ? jddEur(m.nni, +m.val) : +m.val;
      res.pr += a;
      T.pr += a;
    }
  });
  return res;
}

export type ExportKind = 'csv' | 'si' | 'dir';
export function exportTxt(k: ExportKind, filter?: ReportFilter) {
  const ms = scopeMeasures()
    .filter((m) => m.val && matchesReport(m, filter))
    .sort((a, b) => a.nni.localeCompare(b.nni));
  if (k === 'csv')
    return [
      'NNI;Nom;DUM;SDUM;Service;Équipe;Mesure;Mesure à attribuer;Priorité;Valeur;Date d’effet;Statut;Alertes RH;Profil',
      ...ms.map((m) => {
        const e = EMP[m.nni];
        return [
          e.nni,
          e.nom,
          gOf(e.team),
          TEAM[e.team].sdum || (TEAM[e.team].leaf === 'SDUM' ? TEAM[e.team].nom : ''),
          TEAM[e.team].service || (TEAM[e.team].leaf === 'FSDUM' ? TEAM[e.team].nom : ''),
          TEAM[e.team].leaf && TEAM[e.team].leaf !== 'Équipe' ? '' : TEAM[e.team].nom,
          TYPES[m.t].lib,
          motOf(m)?.v || '',
          m.pri || '',
          disp(m.t, m.val, m.nni),
          m.date,
          stM(m).l,
          alerts(m).join(' | '),
          profilOf(m.nni)?.nom || '',
        ].join(';');
      }),
    ].join('\n');
  if (k === 'si') {
    const D = refC().disp;
    // les trois fichiers FG, pour un ensemble de mesures validées
    const blocs = (v: Measure[]): string[] => {
    const by: Record<string, Measure[]> = {};
    // une ligne par salarié et par date d'effet : NR et GF à des dates différentes donnent deux lignes
    v.filter((m) => m.t === 'nr' || m.t === 'gf' || m.t === 'rs').forEach((m) => {
      (by[m.nni] = by[m.nni] || []).push(m);
    });
    const acr = Object.entries(by).flatMap(([n, l]) => {
      const e = EMP[n];
      let gf = e.gf,
        nr = e.nr;
      return [...new Set(l.map((m) => m.date))].sort().map((d) => {
        const ld = l.filter((m) => m.date === d),
          g = ld.find((m) => m.t === 'gf' && m.val),
          u = ld.reduce((a, m) => a + units(m), 0);
        // motif ACR : celui du changement de GF s'il y en a un à cette date, sinon celui des NR (règles des mesures)
        const row = [n, regle(g || ld[0]).code || (g ? 'REC' : 'AVC'), gf, nr, gf + (g ? 1 : 0), lvl(nr, u), d];
        gf += g ? 1 : 0;
        nr = lvl(nr, u);
        return row.join(';');
      });
    });
    const eom = (d: string) => {
      const x = pd(d);
      return new Date(x.getFullYear(), x.getMonth() + 1, 0).toLocaleDateString('sv-SE');
    };
    // JDD : rubrique de paie à confirmer, montant valorisé (jours × salaire mensuel ÷ jours de la campagne)
    const evic = v
      .filter((m) => m.t === 'pp' || m.t === 'pe' || m.t === 'jd')
      .map((m) =>
        [
          m.nni,
          m.date.slice(0, 8) + '01',
          eom(m.date),
          m.date,
          // rubrique de la règle du type de mesure ; RVI sans rubrique réglée : selon le dispositif
          regle(m).code || (m.t === 'pp' ? D[dispRVI(m.nni)]?.rub || '312' : m.t === 'pe' ? D[primePV(m.nni) || PVPA]?.rub || '34F' : 'JDD'),
          m.t === 'jd' ? jddEur(m.nni, +m.val) : m.val,
        ].join(';'),
      );
    const nst = v
      .filter((m) => m.t === 'ai' && m.val)
      .map((m) => {
        const e = EMP[m.nni],
          k2 = e.coeff || 1;
        return [
          m.nni,
          e.nom,
          regle(m).code || motOf(m)?.v || 'AI',
          Math.round(e.fixe / k2),
          Math.round((e.fixe + +m.val) / k2),
          m.date.split('-').reverse().join('/'),
        ].join(';');
      });
    return [
      '# FG Ariel ACR (avancements et reclassements)',
      'NNI - N° de Contrat;MOTIF SPRINT A PASSER;ANCIEN GF;ANCIEN NR;NOUVEAU GF;NOUVEAU NR;DATE D’EFFET',
      ...acr,
      '',
      '# FG Ariel EVIC (RVI, PVPA et JDD)',
      'NNI - N° de Contrat;Date de début DSN;Date de fin DSN;Date d’effet;Rubrique de paie;Montant',
      ...evic,
      '',
      '# FG Non Stat (augmentations individuelles des non statutaires)',
      'NNI;Nom - Prénom;Motif;Salaire de base ETP au 31/12;Nouveau Salaire de base ETP;Date d’effet',
      ...nst,
    ];
    };
    const valid = ms.filter((m) => m.st === 'validee' && inCamp(m));
    // exports de paie découpés par CSP quand le référentiel donne la table des unités (RG-138)
    const parCsp = refC().csp
      ? [...new Set(valid.map((m) => cspOf(m.nni) || 'CSP inconnu'))].sort().flatMap((c) => [
          `## ${c}`,
          '',
          ...blocs(valid.filter((m) => (cspOf(m.nni) || 'CSP inconnu') === c)),
          '',
        ])
      : [...blocs(valid), ''];
    return parCsp.join('\n');
  }
  const b = bilanData('prop'),
    v = bilanData('val'),
    ar = scopeMeasures().filter((m) => m.st === 'transmise').length;
  const st = scopeTeams();
  return `${camp().nom}, ${scopeName() || (st.length > 1 ? ENTITE : TEAM[st[0]]?.nom || 'Aucune équipe')}\n\nSurcoût des augmentations proposées : ${fE(b.yr)} sur ${Y()}, ${fE(b.full)} en année pleine (dont validé : ${fE(v.full)}).\nPrimes proposées : ${fE(b.pr)} (dont validé : ${fE(v.pr)}).\nBénéficiaires : ${b.ben.size} salariés sur ${scopeEmps().length}.\n\nEnveloppes :\n${(['nr', 'pp', 'pe'] as EnvKey[])
    .map((k2) => {
      const d = env(st, k2),
        f = (x: number) => (ENVS[k2].u === 'nr' ? x + ' NR' : fE(x));
      return `- ${ENVS[k2].lib} : ${f(d.prop)} proposés pour ${f(d.dot)}${d.prop > d.dot ? `, dépassement de ${f(d.prop - d.dot)}` : ''}.`;
    })
    .join('\n')}\n\nMesures en cours de validation : ${ar}.`;
}

/* ---------- fiche salarié ---------- */

export interface HistRow {
  y: number;
  gf: number;
  nr: number;
  ech: number;
  fixe: number;
  ev: string[];
}
/** Reconstitue GF, NR et fixe des 5 dernières années à partir de l'historique. */
export function hist5(n: string): HistRow[] {
  const e = EMP[n];
  let gf = e.gf,
    nr = e.nr;
  const out: HistRow[] = [];
  const est = (y: number) => 4 + ECH_SEUILS.filter((t) => age(n) - 23 - (AD - y) >= t).length,
    off = e.ech - est(AD),
    eA = (y: number) => Math.max(4, Math.min(12, est(y) + off)),
    k = kSal(e);
  for (let y = AD; y >= AD - 4; y--) {
    const ev = e.hist.filter((h) => +h[0] === y).map((h) => h[1]),
      ech = eA(y);
    out.unshift({ y, gf, nr, ech, fixe: e.fixe - Math.round((sal(e.nr, e.ech) - sal(nr, ech)) * k), ev });
    ev.forEach((t) => {
      const m = t.match(/^\+(\d+) NR/);
      if (m) nr = lvl(nr, -m[1]);
      if (/^Changement de GF/.test(t)) {
        gf -= 1;
        nr = lvl(nr, -2);
      }
    });
  }
  return out;
}

