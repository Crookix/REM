import type { Campaign, HistEntry, Role, Team, User } from './types';

/* Référentiels de démonstration : données entièrement fictives. */

export const ENTITE_DEMO = 'DOAAT · Démonstration';

/** Équipes de démo. */
export const TEAMS_DEMO: Team[] = [
 {id:'meca',nom:'Maintenance mécanique',grp:'COPM',sdum:'CPO',service:'Études',mgr:'Karim Benali'},
 {id:'auto',nom:'Automatismes et contrôle-commande',grp:'COPM',sdum:'CPO',service:'Pilotage',mgr:'Solène Ferrand'},
 {id:'vas',nom:'Analyse des prévisions',grp:'COPM',sdum:'VASCO',service:'Prévisions',mgr:'Nora Robert'},
 {id:'expl',nom:'Conduite et exploitation',grp:'Exploitation',service:'Conduite',mgr:'Bastien Leroux'}
];

export const USERS_DEMO: User[] = [
 {id:'vr',nom:'Nora Robert',role:'manager' as Role,team:'vas'},
 {id:'vp',nom:'Mathieu Petit',role:'mdm' as Role},
 {id:'kb',nom:'Karim Benali',role:'manager' as Role,team:'meca'},
 {id:'sf',nom:'Solène Ferrand',role:'manager' as Role,team:'auto'},
 {id:'bl',nom:'Bastien Leroux',role:'manager' as Role,team:'expl'},
 {id:'nm',nom:'Nicolas Morel',role:'mdm' as Role},
 {id:'hm',nom:'Hélène Marchetti',role:'mdm' as Role},
 {id:'ig',nom:'Inès Gauthier',role:'rh' as Role},
 {id:'pa',nom:'Pauline Arnaud',role:'dir' as Role},
 {id:'cl',nom:'Camille Laurent',role:'dir' as Role},
 {id:'jl',nom:'Julien Leroy',role:'dir' as Role},
 {id:'md',nom:'Margaux Delorme',role:'rh' as Role},
 {id:'ad',nom:'Adri',role:'rh' as Role,admin:true},
 {id:'vu',nom:'Lucie Garnier',role:'lecteur' as Role,perim:'CPO'},
 {id:'sp',nom:'Hugo Lambert',role:'manager' as Role,perim:'VASCO'}
];

export const ROLES: Record<Role, string> = {
  manager: 'manager',
  mdm: 'chef de service',
  rh: 'RH',
  dir: 'direction',
  lecteur: 'vue sur un périmètre',
};

/**
 * nni, nom, poste, équipe, GF, NR, fixe annuel, année du dernier avancement, historique.
 * GF et NR à null : salarié non statutaire (hors grille IEG).
 */
type Row = [string, string, string, string, number | null, number | null, number, number, string];
const ROWS: Row[] = [
 ['H80901','Camille Rey','Analyste','vas',9,230,50000,2024,''],
 ['H80902','Sami Cohen','Chargé d’études','vas',8,200,45020,2026,''],
 ['H40218','Lucas Pereira','Technicien principal maintenance','meca',9,230,50000,2024,'2024|+1 NR (NR 220 à 230);2025|Prime de performance 1 700 €;2026|Prime de performance 1 900 €'],
 ['H51377','Amandine Roux','Technicienne robinetterie','meca',7,170,40890,2025,'2025|+1 NR (NR 160 à 170);2026|Prime de performance 1 400 €'],
 ['H33902','Yanis Haddad','Technicien machines tournantes','meca',7,160,39410,2023,'2023|+1 NR (NR 150 à 160);2026|Prime de performance 1 300 €'],
 ['H62045','Clémence Vasseur','Chargée de préparation','meca',8,200,45020,2026,'2024|Changement de GF 7 à 8, +2 NR;2026|+1 NR (NR 190 à 200)'],
 ['H28761','Thierry Mallet','Contremaître maintenance','meca',10,260,54480,2022,'2022|+2 NR (NR 240 à 260);2025|Prime exceptionnelle 2 000 €'],
 ['H70533','Romain Duclos','Technicien maintenance','meca',6,140,36410,2025,'2025|+1 NR (NR 130 à 140)'],
 ['H45190','Nadia Kerbrat','Technicienne essais','meca',7,180,42260,2024,'2024|+1 NR (NR 170 à 180);2026|Prime de performance 1 500 €'],
 ['H39624','Julien Morvan','Mécanicien','meca',5,120,33450,2024,'2024|+1 NR (NR 110 à 120)'],
 ['H58812','Élodie Fabre','Chargée d’affaires maintenance','meca',11,280,57980,2023,'2023|Changement de GF 10 à 11, +2 NR;2026|Prime de performance 3 200 €'],
 ['H41907','Mathis Garnier','Technicien automatismes','auto',7,170,40600,2024,'2024|+1 NR (NR 160 à 170)'],
 ['H36254','Sabrina Lefort','Ingénieure contrôle-commande','auto',12,300,61200,2025,'2025|+1 NR (NR 290 à 300);2026|Prime de performance 3 400 €'],
 ['H67318','Antoine Brunel','Technicien instrumentation','auto',6,150,37800,2023,'2023|+1 NR (NR 140 à 150)'],
 ['H52480','Céline Rivoire','Technicienne principale automatismes','auto',9,220,47900,2024,'2024|+1 NR (NR 210 à 220);2026|Prime de performance 1 800 €'],
 ['H29935','Grégory Picard','Chargé d’essais','auto',8,190,43400,2022,'2022|+1 NR (NR 180 à 190)'],
 ['H73106','Inaya Belkacem','Technicienne instrumentation','auto',5,130,34900,2026,'2026|+1 NR (NR 120 à 130)'],
 ['H44871','Olivier Saunier','Référent cybersécurité industrielle','auto',11,270,56600,2024,'2024|Changement de GF 10 à 11, +2 NR'],
 ['H60592','Manon Tessier','Technicienne automatismes','auto',6,150,37500,2025,'2025|+1 NR (NR 140 à 150)'],
 ['H38440','Fabien Colin','Opérateur de conduite','expl',6,140,37200,2024,'2024|+1 NR (NR 130 à 140)'],
 ['H55127','Léa Martineau','Opératrice de conduite','expl',6,150,38100,2025,'2025|+1 NR (NR 140 à 150)'],
 ['H47763','Sébastien Huet','Chef de quart','expl',10,250,53300,2023,'2023|+1 NR (NR 240 à 250);2026|Prime de performance 2 300 €'],
 ['H69018','Aurélie Ganne','Technicienne d’exploitation','expl',7,170,40400,2024,'2024|+1 NR (NR 160 à 170)'],
 ['H31586','Kévin Lambert','Opérateur de conduite','expl',5,120,33300,2022,'2022|+1 NR (NR 110 à 120)'],
 ['H64239','Pauline Mercier','Ingénieure d’exploitation','expl',12,290,60100,2026,'2026|+1 NR (NR 280 à 290)'],
 ['H50974','David N’Diaye','Technicien d’exploitation','expl',8,190,43700,2023,'2023|+1 NR (NR 180 à 190)'],
 ['N70112','Sarah Benhamou','Ingénieure data, contrat non statutaire','auto',null,null,52000,2025,''],
 ['N70245','Marc Olivier','Chef de projet SI, contrat non statutaire','meca',null,null,61500,2024,''],
 ['N70388','Inès Laroche','Chargée de communication, contrat non statutaire','expl',null,null,41800,2026,'']
];

export interface DemoEmployee {
  nni: string;
  nom: string;
  poste: string;
  team: string;
  gf: number;
  nr: number;
  ns: boolean;
  fixe: number;
  last: number;
  hist: HistEntry[];
}

export const EMPLOYEES_DEMO: DemoEmployee[] = ROWS.map((a) => ({
  nni: a[0],
  nom: a[1],
  poste: a[2],
  team: a[3],
  gf: a[4] ?? 0,
  nr: a[5] ?? 0,
  ns: a[4] == null,
  fixe: a[6],
  last: a[7],
  hist: a[8] ? a[8].split(';').map((s) => s.split('|') as HistEntry) : [],
}));

/** Années de naissance fictives, pour estimer l'âge et l'échelon. */
export const NAIS: Record<string, number> = {H40218:1981,H51377:1990,H33902:1993,H62045:1988,H28761:1972,H70533:1997,H45190:1986,H39624:1999,H58812:1979,H41907:1991,H36254:1984,H67318:1995,H52480:1983,H29935:1976,H73106:2000,H44871:1980,H60592:1996,H38440:1992,H55127:1994,H47763:1975,H69018:1989,H31586:1998,H64239:1985,H50974:1987};

/** Sexe fictif des salariés de démo (indicateurs d'égalité professionnelle). */
export const SEXE_DEMO: Record<string, 'F' | 'H'> = {H40218:'H',H51377:'F',H33902:'H',H62045:'F',H28761:'H',H70533:'H',H45190:'F',H39624:'H',H58812:'F',H41907:'H',H36254:'F',H67318:'H',H52480:'F',H29935:'H',H73106:'F',H44871:'H',H60592:'F',H38440:'H',H55127:'F',H47763:'H',H69018:'F',H31586:'H',H64239:'F',H50974:'H',N70112:'F',N70245:'H',N70388:'F'};

export const RC_LIB = 'Reconnaissance (non statutaires)';
export const GL_LIB = 'Enveloppe globale de reconnaissance';
export const RS_LIB = 'Réserve CODIR et NR stratégiques';

export const CAMP0: Campaign = {
  id: 'c2027',
  nom: 'Campagne 2027',
  annee: 2027,
  ouv: '2026-12-02',
  trans: '2027-01-22',
  arb: '2027-02-12',
  clo: '2027-03-31',
  effet: '2027-01-01',
  effetPrime: '2027-03-01',
  snb: 1,
  snbEffet: '2027-01-01',
  statut: 'ouverte',
  plafond: 8,
  delai: 2,
  lib: { nr: 'Enveloppe NR', pp: 'Prime de performance', pe: 'Prime exceptionnelle', rc: RC_LIB, gl: GL_LIB, rs: RS_LIB },
  cfg: {
    nr: { mode: 'u', ratio: 1.3, v: { vas: 2, meca: 12, auto: 10, expl: 9 } },
    pp: { mode: 'eur', pct: 4.5, v: { meca: 21000, auto: 17500, expl: 14000 } },
    pe: { mode: 'pct', pct: 1.2, v: { meca: 6000, auto: 5000, expl: 4000 } },
    rc: { mode: 'pct', pct: 2.5, v: {} },
    gl: { mode: 'pct', pct: 3, v: {} },
    rs: { mode: 'u', v: { '*': 4 } },
  },
};

/** Date du jour (périodes de délégation, frise de campagne). */
export { today } from './calendar';
