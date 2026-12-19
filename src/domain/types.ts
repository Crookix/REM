import type { Referentiel } from './referentiel';
/** lecteur : vue en lecture seule sur un périmètre (adjoint, assistant…). */
export type Role = 'manager' | 'mdm' | 'rh' | 'dir' | 'lecteur';
/**
 * nr : NR individuels, gf : changement de GF, ai : augmentation individuelle (non statutaires), pp/pe : primes,
 * rs : NR stratégiques pris sur la réserve CODIR (RH et direction seulement),
 * jd : JDD à verser, en jours, pour les salariés qui ne sont pas au forfait jours.
 */
export type MType = 'nr' | 'gf' | 'ai' | 'pp' | 'pe' | 'rs' | 'jd';
/** rc : enveloppe de reconnaissance des non statutaires. rs : réserve CODIR (NR stratégiques), au niveau de l'unité. */
export type EnvKey = 'nr' | 'pp' | 'pe' | 'rc' | 'gl' | 'rs';
export type MStatus = 'brouillon' | 'transmise' | 'validee' | 'renvoyee';
export type CampStatus = 'preparation' | 'ouverte' | 'cloturee';

/** Grille : NR -> 9 montants mensuels bruts (échelons 4 à 12). */
export type Grid = Record<string, number[]>;

export interface Team {
  id: string;
  nom: string;
  grp: string;
  service?: string;
  sdum?: string;
  leaf?: string;
  pathCode?: string;
  parentCode?: string;
  mgr: string;
  /** NNI du manager, lu dans la colonne « Manager-NNI » de l'extraction. */
  mgrNni?: string;
}

export interface User {
  id: string;
  nom: string;
  role: Role;
  team?: string;
  /** Administrateur : tous les droits RH, et lui seul donne ou retire des droits. */
  admin?: boolean;
  /**
   * Droit sur un périmètre (libellé d'une équipe, d'un service, d'une SDUM ou d'une direction) :
   * en lecture seule pour le rôle lecteur, en saisie pour un manager (« Saisie sur un périmètre »).
   */
  perim?: string;
  /** NNI de la personne : un même NNI = une même personne, quel que soit le nombre de ses périmètres. */
  nni?: string;
  /** Équipes où la personne saisit comme manager, en plus de son rôle (habilitations du serveur). */
  equipes?: string[];
}

/** Une ligne d'historique : [année, libellé]. */
export type HistEntry = [string, string];

export interface Employee {
  nni: string;
  nom: string;
  poste: string;
  team: string;
  /** 0 pour un non statutaire. */
  gf: number;
  /** 0 pour un non statutaire. */
  nr: number;
  /** Non statutaire : hors grille IEG, sans GF ni NR. */
  ns: boolean;
  fixe: number;
  /** Année du dernier avancement. */
  last: number;
  hist: HistEntry[];
  ech: number;
  /** Date (aaaa-mm-jj) du passage à l'échelon suivant, lue dans l'extraction. */
  echNext?: string | null;
  // Champs présents après import de l'extraction RH
  age?: number | null;
  ech0?: number | null;
  coeff?: number;
  masse?: number | null;
  ancgf?: number | null;
  ancnr?: number | null;
  mgrRaw?: string;
  sdum?: string;
  fsdum?: string;
  teamLabel?: string;
  dumCode?: string;
  sdumCode?: string;
  fsdumCode?: string;
  dum?: string;
  unite?: string;
  m3e?: string;
  college?: string;
  /** Forfait jours lu dans l'extraction (true : au forfait jours, false : hors forfait). Absent : déduit du collège. */
  fj?: boolean | null;
  rvid?: string;
  rvit?: number | null;
  /** Taux modulé de RVI A-1 (avant proratisation des absences), repère du contrôle maternité (RG-155). */
  rvitm?: number | null;
  /** Taux individuel de RVI (fraction) : enveloppe de RVI individuelle = taux × masse salariale RVI. */
  txind?: number | null;
  rvim?: number | null;
  pvt?: number | null;
  pvm?: number | null;
  /** Assiettes de la RVI et de la PVPA lues dans l'extraction (Masse salariale RVI, Masse salariale PVPA). */
  msrvi?: number | null;
  mspv?: number | null;
  com?: string;
  /** Colonne « Commentaire 2 » de l'extraction. */
  com2?: string;
  /** Période DSN de l'extraction (aaaa-mm-jj), reprise par les faits générateurs EVIC. */
  dsnDeb?: string | null;
  dsnFin?: string | null;
  /** Date de CSP lue dans l'extraction (aaaa-mm-jj). */
  dcsp?: string | null;
  abs?: string;
  sexe?: string;
  /** Majoration résidentielle (fraction, 0,25 = 25 %), lue dans l'extraction. Absente : 25 %. */
  maj?: number | null;
  /** Code de l'unité (« Unité (Code) »), pour trouver le CSP. */
  uniteCode?: string;
  /** Date de début de longue maladie (aaaa-mm-jj). */
  lmal?: string | null;
  /** Date du dernier NR (aaaa-mm-jj), reprise dans le bordereau des longues maladies. */
  dnr?: string | null;
  /** Codification DATA de l'extraction (17 caractères), décodée par src/domain/codeData.ts. */
  code?: string;
}

export interface CspSession {
  nom?: string;
  /** aaaa-mm-jj */
  date?: string;
}

export interface LogEntry {
  d: string;
  who: string;
  a: string;
  b: string;
  af: string;
  j?: string;
}

export interface Measure {
  t: MType;
  nni: string;
  val: number | boolean;
  date: string;
  st: MStatus;
  /** Type de mesure, repris de la colonne « Mesure à attribuer » de l'extraction (ex. « NR avt choix »). */
  mot?: string;
  /** Priorité des avancements : P1 = campagne, P2 et P3 = indicatives, hors enveloppe. Obligatoire pour transmettre. */
  pri?: 'P1' | 'P2' | 'P3';
  /** Changement de GF : position M3E visée quand le nouveau GF est à cheval sur deux plages. */
  plage?: string;
  log: LogEntry[];
  sent?: number | boolean;
  ret?: string;
  rh?: string;
  rhOk?: boolean;
  ovr?: { by: string; j: string; d: string };
  /** Prime pré-remplie par les RH, pas encore ajustée par le manager. */
  def?: boolean;
}

export interface EnvCfg {
  mode: string;
  ratio?: number;
  pct?: number;
  v: Record<string, number>;
}

/** Répartition automatique d'une enveloppe depuis l'unité : un total (ou un taux cible) et les valeurs figées à la main. */
export interface RepCfg {
  /** Total de l'unité (NR ou €), quand il est saisi directement. */
  total?: number;
  /** Taux cible (% des statutaires en NR, ou % de la masse salariale) : le total en découle. */
  taux?: number;
  /** Valeurs saisies à la main, par nœud (direction, sous-direction, service, équipe). */
  fix: Record<string, number>;
}

/** Action portée par un jalon, appliquée le jour du jalon : fermer ou rouvrir la saisie des managers. */
export type JalonAction = 'fermer' | 'ouvrir';
export interface Jalon {
  id: string;
  lib: string;
  date: string;
  action?: JalonAction;
}

export interface Plage {
  m3e: string;
  min: number;
  max: number;
}

export interface Campaign {
  supervisors?: Record<string,string>;
  director?: string;
  reviews?: Record<string, {
    route: string[];
    step: number;
    reason?: string;
    /** Dernier renvoi au manager : motif, et état des mesures à ce moment-là (pour voir si elles ont changé). */
    retour?: { reason: string; sig: string };
    history: {by:string;at:string;action:string}[];
  }>;
  nrGroups?: { group: string; owner: string; limit: number; members: string[] }[];
  /** Répartition d'une enveloppe de primes entre les équipes d'une direction, par son membre du CODIR :
   *  montants par équipe, sur une base (total de la direction selon le paramétrage RH) au moment de l'enregistrement. */
  primeSplit?: Partial<Record<EnvKey, Record<string, { base: number; v: Record<string, number> }>>>;
  /** Répartition automatique par enveloppe : quand elle existe, elle donne la dotation de chaque équipe. */
  rep?: Partial<Record<EnvKey, RepCfg>>;
  id: string;
  nom: string;
  annee: number;
  ouv: string;
  trans: string;
  arb: string;
  clo: string;
  effet: string;
  effetPrime: string;
  statut: CampStatus;
  plafond: number;
  delai: number;
  /** Revalorisation du salaire national de base (SNB), en %. Appliquée à la grille IEG. */
  snb?: number;
  /** Date d'effet de la revalorisation du SNB (aaaa-mm-jj). */
  snbEffet?: string;
  /** Nombre de mois de l'année couverts par les masses salariales RVI et PVPA de l'extraction (10 par défaut). */
  moisMasse?: number;
  /** Valeur d'un JDD : salaire mensuel ÷ ce nombre de jours (21,67 par défaut). */
  jddDiv?: number;
  /** Taux d'enveloppe de RVI par dispositif (RPC, RPEM…), en % de la masse des salariés concernés. */
  rvi?: Record<string, number>;
  /** Plages de GF par position M3E (A à I) : GF mini et GF maxi (butée). */
  plages?: Plage[];
  /** Règles par type de mesure, réglées par les RH (clé : type de mesure, ex. « NR mobilité », ou pp, pe, jd, rs). */
  regles?: Record<string, Partial<Regle>>;
  /** Dates ajoutées par les RH au calendrier (réunion CODIR, annonces…). */
  jalons?: Jalon[];
  /** Nom et action donnés par les RH aux quatre dates du calendrier (ouverture, transmission, validation finale, clôture). */
  etapes?: Partial<Record<'ouv' | 'trans' | 'arb' | 'clo', { lib?: string; action?: JalonAction }>>;
  /** Saisie forcée par les RH pour une direction : prime sur les jalons tant qu'elle est posée. */
  saisieDir?: Record<string, 'ouverte' | 'fermee'>;
  /** Alertes sur les salariés : seuils en années (0 : alerte désactivée). */
  alertes?: { sansNR?: number; tempsGF?: number };
  /** Seuils sur les montants, en % (du fixe, ou de l'assiette de la prime) : au-delà, montant à vérifier ; au-delà du plafond, montant refusé. 0 : désactivé. */
  seuils?: Partial<Record<SeuilKey, number>>;
  /** Taux pré-remplis par les RH pour les primes, en % de l'assiette ; ppDisp : RVI au taux du dispositif du salarié. */
  tauxDef?: { pp?: number; pe?: number; ppDisp?: boolean };
  /** Référentiel de l'année (fichier Paramètre, spec 003). Absent : valeurs par défaut du fichier 2026. */
  ref?: Referentiel;
  /** Commissions secondaires du personnel : nom et date de session (exécution-maîtrise, cadres), forclusion des cadres (RG-159). */
  csp?: { em?: CspSession; cadre?: CspSession & { forclusion?: string } };
  /** Numéros des prochains faits générateurs : ACR et ACRNS (ariel), EVIC et JDD (jdd), à partir de 1 (RG-160). */
  numFG?: { ariel?: number; jdd?: number };
  lib: Record<EnvKey, string>;
  cfg: Record<EnvKey, EnvCfg>;
}

/**
 * Règle d'un type de mesure. date : imposée (jour fixe), toujours un 1er du mois, ou libre.
 * saisie : date obligatoire, sans valeur par défaut. env : compte dans son enveloppe.
 * code : motif ACR ou rubrique EVIC de l'export. jdd : qui peut recevoir des JDD (type jd seulement).
 */
export interface Regle {
  date: 'imposee' | 'mois' | 'libre';
  /** Jour imposé ou proposé par défaut, au format mm-jj (ex. 01-01). */
  jour?: string;
  saisie: boolean;
  env: boolean;
  code: string;
  jdd?: 'hf' | 'tous';
}

/**
 * Exception posée par les RH sur un salarié, avec un motif obligatoire.
 * fj : forfait jours forcé (v : true ou false). date : date d'effet forcée d'une mesure (v : aaaa-mm-jj).
 * montant : montant forcé en € (JDD versés, ou surcoût annuel d'un NR ou d'un GF). env : mesure hors enveloppe.
 * Ancien format, gardé pour lire les données d'avant la spec 004 : les exceptions sont effacées au chargement.
 */
export type ExcKind = 'fj' | 'date' | 'montant' | 'env' | 'jdd' | 'exclu';
export interface Exception {
  id: string;
  nni: string;
  k: ExcKind;
  t?: MType;
  v?: string | number | boolean;
  motif: string;
  by: string;
  at: string;
  /** Campagne concernée. Absente : exception permanente, valable pour toutes les campagnes. */
  c?: string;
}

export interface Delegation {
  team: string;
  /** Id de l'utilisateur qui reçoit la délégation. */
  a: string;
  t: 'saisie' | 'lecture';
  du: string;
  au: string;
  m: string;
}

export interface ImportedEmployee extends Omit<Employee, 'team' | 'hist' | 'ech' | 'fixe'> {
  team?: string;
}

export interface ImportData {
  file: string;
  sheet: string;
  date: string;
  emps: ImportedEmployee[];
  pb: string[];
  found: number;
}

export interface OrgOverrides {
  /** NNI -> id d'équipe */
  mv?: Record<string, string>;
  /** équipe -> regroupement */
  tg?: Record<string, string>;
  /** équipe -> id du manager de managers ('' = direction) */
  tm?: Record<string, string>;
  /** équipe -> nom du manager */
  mg?: Record<string, string>;
  /** équipe -> NNI du manager choisi (avec mg) */
  mgNni?: Record<string, string>;
  /** direction (DUM) -> id du membre du CODIR responsable */
  dum?: Record<string, string>;
  /** direction -> nom du responsable (texte libre) */
  dumNom?: Record<string, string>;
  /**
   * Salariés nommés Direction ou chef de service, qu'ils managent une équipe ou non :
   * id du profil ('dir:NNI' ou 'mdm:NNI') -> nom et rôle.
   */
  pers?: Record<string, { nom: string; role: 'dir' | 'mdm' }>;
}

/** Ligne de l'onglet des managers du fichier RH : un cadre, son emploi et son rattachement. */
export interface ManagerImport {
  ligne: number;
  nni: string;
  nom: string;
  emploi: string;
  dum: string;
  dumCode: string;
  sdum: string;
  sdumCode: string;
  fsdum: string;
}

/** Ligne de l'onglet « Organisation » du fichier RH : responsable d'un périmètre. */
export interface ResponsableImport {
  ligne: number;
  perim: string;
  nni: string;
  nom: string;
}

export type Measures = Record<string, Measure>;

/** Habilitations de simulation uniquement, jamais celles du serveur. */
export type RoleHab = Role | 'admin' | 'saisie';
export interface Habilitation {
  id: number;
  nni: string;
  nom: string | null;
  role: RoleHab;
  equipe: string | null;
  maj_le?: string;
  maj_par?: string | null;
}
export interface LigneJournal {
  quand: string;
  nni: string | null;
  action: string;
  detail: string | null;
}
export interface HabilitationsLocales {
  habilitations: Habilitation[];
  historique: LigneJournal[];
}

export interface AppState {
  v: 4;
  grid: Grid | null;
  user: string;
  cur: string;
  camps: Campaign[];
  store: Record<string, Measures>;
  del: Delegation[];
  m: Measures;
  com: Record<string, string>;
  imp?: ImportData;
  /** Simulation des droits, rattachée au même jeu de données et au même historique d’annulation. */
  habLocal?: HabilitationsLocales;
  org?: OrgOverrides;
  /** Par campagne : salariés examinés par leur manager sans mesure proposée (NNI -> date). */
  rev?: Record<string, Record<string, string>>;
  /** Par campagne : annonces faites aux salariés (NNI -> date). */
  ann?: Record<string, Record<string, string>>;
  /** Ancien : forfait jours corrigé par les RH. Effacé au chargement (spec 004). */
  fj?: Record<string, boolean>;
  /** Ancien : exceptions par salarié. Effacées au chargement (spec 004). */
  exc?: Exception[];
  /** Profils de primes créés par les RH, dans l'ordre d'application des règles (RG-141). */
  profils?: Profil[];
  /** Profil corrigé par les RH pour un salarié (NNI -> id du profil, '' = aucun profil), conservé au réimport. */
  profEmp?: Record<string, string>;
  /** Historique des changements de paramétrage (c : campagne, at : date, by : auteur, txt : changement). */
  jp?: { c: string; at: string; by: string; txt: string }[];
}

/** Règle de rattachement d'un profil : critères combinés, un critère vide ne filtre pas (RG-142). */
export interface RegleProfil {
  college?: 'cadre' | 'em';
  /** Au forfait jours (true) ou non (false). */
  fj?: boolean;
  /** Dispositif de RVI : celui du code DATA (position 3), sinon celui de l'extraction ; « AUCUN » : sans RVI. */
  rvid?: string;
  statut?: 'st' | 'ns';
  /** Autonomie du code DATA (position 4) : PVPA, JDD ou aucune. */
  autonomie?: 'aucune' | 'jdd' | 'pvpa';
}
/** Profil de primes : les primes du catalogue (et « JDD ») auxquelles il donne droit. */
export interface Profil {
  id: string;
  nom: string;
  regle: RegleProfil;
  primes: string[];
  /** Profil fictif de la démonstration, retiré au premier import RH. */
  demo?: boolean;
  /** Profil créé à l'import d'après les codes DATA du fichier RH. */
  data?: boolean;
}

export interface EnvTotals {
  dot: number;
  prop: number;
  val: number;
}

/** Montants contrôlés par les seuils des RH, et le plafond au-delà duquel un montant est refusé. */
export type MontantType = 'ai' | 'pp' | 'pe';
export type SeuilKey = MontantType | 'plafond';
