/**
 * Codification DATA de l'extraction « Outil Reconnaissance » : 17 caractères, un par indicateur.
 * Clé de lecture reprise de l'onglet « Décodage DATA » du fichier initial et de ses macros.
 */
import { PVPA } from './referentiel';

/** Dispositif de RVI codé en position 3. « N » et « 1 » : pas de RVI. */
export const RVI_CODE: Record<string, string> = { '2': 'RPEM', '3': 'RPM', '4': 'RPC', '5': 'PAC', '6': 'PC2A', '8': 'ICH' };

/** Dispositif d'autonomie codé en position 4 : 0 aucun, 1 JDD, 2 PVPA. */
export type Autonomie = 'aucune' | 'jdd' | 'pvpa';
export const AUTONOMIE_LIB: Record<Autonomie, string> = { aucune: 'Aucune', jdd: 'JDD', pvpa: 'PVPA' };

export interface CodeData {
  /** Position 1 : dans la population de référence des enveloppes (masse et effectif budgétés). */
  reference: boolean;
  /** Position 2 : éligible aux mesures salariales (NR, GF). */
  mesures: boolean;
  /** Position 3 : dispositif de RVI (« RPC », « RPEM »…), '' sans RVI, null si le code est inconnu. */
  rvi: string | null;
  /** Position 4 : PVPA, JDD ou aucune ; null si le chiffre est inconnu. */
  autonomie: Autonomie | null;
  /** Positions 5 et 6 : longue maladie (O1, O2, O3). */
  longueMaladie: boolean;
  /** O1 : la longue maladie neutralise la RVI et la PVPA. */
  lmNeutre: boolean;
  /** Position 7 : statutaire (1), non statutaire harmonisé (2) ou non harmonisé (3). */
  statut: 'st' | 'nsh' | 'nsnh' | null;
  /** Position 10 : NR déjà acquis sur les trois dernières années. */
  nr3: number | null;
  /** Position 11 : congé maternité ou adoption. */
  maternite: boolean;
  /** Position 12 : cadre ICH. */
  ich: boolean;
  /** Position 13 : RVI, JDD et PVPA neutralisés. */
  primesNeutres: boolean;
  /** Position 14 : thésard. */
  these: boolean;
  /** Position 15 : salarié parti ou blanchi. */
  parti: boolean;
  /** Position 16 : RVI au titre d'un détachement. */
  detache: boolean;
  /** Position 17 : changement de dispositif de RVI dans l'année. */
  changeDispositif: boolean;
}

/** Code DATA nettoyé (17 caractères, majuscules), ou '' s'il n'a pas la bonne longueur. */
export const codeDataPropre = (v: unknown): string => {
  const t = String(v ?? '').replace(/\s/g, '').toUpperCase();
  return t.length === 17 ? t : '';
};

/** Décode un code DATA de 17 caractères ; null si le code est absent ou d'une autre longueur. */
export function decodeData(v: unknown): CodeData | null {
  const c = codeDataPropre(v);
  if (!c) return null;
  const p = (i: number) => c[i - 1];
  const o = (i: number) => p(i) === 'O';
  const rvi = RVI_CODE[p(3)] ?? (p(3) === 'N' || p(3) === '1' ? '' : null);
  const autonomie: Autonomie | null = p(4) === '0' ? 'aucune' : p(4) === '1' ? 'jdd' : p(4) === '2' ? 'pvpa' : null;
  const statut = p(7) === '1' ? 'st' : p(7) === '2' ? 'nsh' : p(7) === '3' ? 'nsnh' : null;
  const nr3 = /\d/.test(p(10)) ? +p(10) : null;
  return {
    reference: o(1),
    mesures: o(2),
    rvi,
    autonomie,
    longueMaladie: o(5),
    lmNeutre: p(5) + p(6) === 'O1',
    statut,
    nr3,
    maternite: p(11) === '1',
    ich: o(12),
    primesNeutres: o(13),
    these: o(14),
    parti: o(15),
    detache: o(16),
    changeDispositif: o(17),
  };
}

/** Indicateurs du code à montrer aux RH dans la fiche et les motifs (hors profil de primes). */
export function signalementsData(d: CodeData | null): string[] {
  if (!d) return [];
  const out: string[] = [];
  if (d.parti) out.push('Parti ou blanchi (code DATA)');
  if (!d.mesures) out.push('Non éligible aux mesures salariales (code DATA)');
  if (d.longueMaladie) out.push(d.lmNeutre ? 'Longue maladie : RVI et PVPA neutralisées (code DATA)' : 'Longue maladie (code DATA)');
  if (d.primesNeutres) out.push('RVI, JDD et PVPA neutralisés (code DATA)');
  if (d.maternite) out.push('Congé maternité ou adoption (code DATA)');
  if (d.detache) out.push('RVI au titre d’un détachement (code DATA)');
  if (d.changeDispositif) out.push('Changement de dispositif de RVI dans l’année (code DATA)');
  if (d.ich) out.push('Cadre ICH (code DATA)');
  if (d.these) out.push('Thésard (code DATA)');
  if (!d.reference) out.push('Hors population de référence des enveloppes (code DATA)');
  return out;
}

/** Primes d'un profil déduit du code : le dispositif de RVI, puis la PVPA ou les JDD. */
export function primesDuCode(rvi: string, autonomie: Autonomie): string[] {
  return [...(rvi ? [rvi] : []), ...(autonomie === 'pvpa' ? [PVPA] : autonomie === 'jdd' ? ['JDD'] : [])];
}

/** Nom d'un profil déduit du code : « RPC + PVPA », « RPEM », « PVPA seule », « Sans prime ». */
export function nomProfilCode(rvi: string, autonomie: Autonomie): string {
  const l = primesDuCode(rvi, autonomie).map((x) => (x === PVPA ? 'PVPA' : x));
  if (!l.length) return 'Sans prime';
  if (!rvi) return l[0] === 'JDD' ? 'JDD seuls' : `${l[0]} seule`;
  return l.join(' + ');
}
