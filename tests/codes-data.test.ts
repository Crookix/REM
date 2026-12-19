import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { codeDataPropre, decodeData, nomProfilCode, signalementsData } from '../src/domain/codeData';
import { parseSheet } from '../src/domain/importRH';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
};

let M: typeof import('../src/state/model');
beforeAll(async () => {
  M = await import('../src/state/model');
  M.load();
});
beforeEach(() => M.resetDemo());

// codes fictifs : RPC + PVPA, RPC + JDD, RPEM sans autonomie, sans RVI ni autonomie
const RPC_PVPA = 'OO42N11021NNNNNNN',
  RPC_JDD = 'OO41N11020NNNNNNN',
  RPEM = 'OO20N11020NNNNNNN',
  SANS = 'OON0N11020NNNNNNN';

/** Extraction fictive : NNI et code DATA, tous dans la même équipe. */
const fichier = (l: [string, string][]) => {
  const r = parseSheet(
    [
      ['Nom-Prénom - NNI', 'Codification DATA', 'GF', 'NR', 'FSDUM (Libellé)', 'DUM', 'Masse salariale annuelle réelle'],
      ...l.map(([n, c], i) => [`TEST Salarié${i} - ${n}`, c, 12, 200, 'Équipe A', 'DIRTEST', 40000]),
    ],
    (nr) => nr >= 60 && nr <= 370,
  )!;
  return { emps: r.emps, pb: r.pb, found: r.found };
};

describe('codification DATA : lecture des 17 positions', () => {
  it('décode le dispositif de RVI, l’autonomie, le statut et les indicateurs', () => {
    expect(decodeData(RPC_PVPA)).toMatchObject({ reference: true, mesures: true, rvi: 'RPC', autonomie: 'pvpa', statut: 'st', nr3: 1, parti: false });
    expect(decodeData(RPEM)).toMatchObject({ rvi: 'RPEM', autonomie: 'aucune' });
    expect(decodeData(SANS)).toMatchObject({ rvi: '', autonomie: 'aucune' });
    expect(decodeData('NN41O130211NNNOOO')).toMatchObject({
      reference: false,
      mesures: false,
      lmNeutre: true,
      statut: 'nsnh',
      maternite: true,
      parti: true,
      detache: true,
      changeDispositif: true,
    });
    expect(decodeData('OO41N11020NNNNNN')).toBeNull();
    expect(codeDataPropre(' oo42n11021nnnnnnn ')).toBe(RPC_PVPA);
  });
  it('nomme les profils d’après leurs primes', () => {
    expect(nomProfilCode('RPC', 'pvpa')).toBe('RPC + PVPA');
    expect(nomProfilCode('RPC', 'jdd')).toBe('RPC + JDD');
    expect(nomProfilCode('RPEM', 'aucune')).toBe('RPEM');
    expect(nomProfilCode('', 'pvpa')).toBe('PVPA seule');
    expect(nomProfilCode('', 'aucune')).toBe('Sans prime');
  });
  it('signale aux RH les indicateurs particuliers', () => {
    const l = signalementsData(decodeData('NN41O130211NNNOOO'));
    expect(l).toContain('Parti ou blanchi (code DATA)');
    expect(l).toContain('Non éligible aux mesures salariales (code DATA)');
    expect(l).toContain('Congé maternité ou adoption (code DATA)');
    expect(l.some((x) => x.startsWith('Longue maladie : RVI et PVPA neutralisées'))).toBe(true);
    expect(signalementsData(decodeData(RPC_PVPA))).toEqual([]);
  });
  it('lit la colonne « Codification DATA » de l’extraction', () => {
    const r = fichier([['A00001', RPC_PVPA], ['A00002', 'trop court']]);
    expect(r.emps[0].code).toBe(RPC_PVPA);
    expect(r.emps[1].code).toBeUndefined();
  });
});

describe('codification DATA : profils pré-créés et salariés prépositionnés', () => {
  it('crée un profil par combinaison du fichier, primes cochées, et y range chaque salarié', () => {
    M.setUser('ig');
    M.commitImport('rh.xlsx', 'Feuil1', fichier([['A00001', RPC_PVPA], ['A00002', RPC_JDD], ['A00003', RPEM], ['A00004', SANS], ['A00005', RPC_PVPA]]));
    const l = M.profils();
    expect(l.map((p) => p.nom)).toEqual(['RPC + JDD', 'RPC + PVPA', 'RPEM', 'Sans prime']);
    expect(l.every((p) => p.data)).toBe(true);
    expect(l.find((p) => p.nom === 'RPC + PVPA')!.primes).toEqual(['RPC', 'PvPA']);
    expect(l.find((p) => p.nom === 'RPC + JDD')!.primes).toEqual(['RPC', M.JDD]);
    expect(M.profilOf('A00001')!.nom).toBe('RPC + PVPA');
    expect(M.profilOf('A00005')!.nom).toBe('RPC + PVPA');
    expect(M.profilOf('A00002')!.nom).toBe('RPC + JDD');
    expect(M.profilOf('A00003')!.nom).toBe('RPEM');
    expect(M.primesOf('A00004')).toEqual([]);
    expect(M.primeOk('A00002', 'jd')).toBe(true);
    expect(M.primeOk('A00002', 'pe')).toBe(false);
    expect(M.journal().some((x) => x.txt.includes('codes DATA'))).toBe(true);
  });
  it('ne recrée pas un profil déjà présent et garde les corrections des RH au réimport', () => {
    M.setUser('ig');
    M.commitImport('rh.xlsx', 'Feuil1', fichier([['A00001', RPC_PVPA], ['A00002', RPC_JDD]]));
    const id = M.profils().find((p) => p.nom === 'RPC + JDD')!.id;
    M.renameProfil(id, 'Cadre hors forfait');
    expect(M.setProfilEmp(['A00001'], id)).toBe(true);
    M.commitImport('rh.xlsx', 'Feuil1', fichier([['A00001', RPC_PVPA], ['A00002', RPC_JDD], ['A00003', RPEM]]));
    expect(M.profils().map((p) => p.nom)).toEqual(['Cadre hors forfait', 'RPC + PVPA', 'RPEM']);
    expect(M.profilOf('A00001')!.id).toBe(id);
    expect(M.profilOf('A00003')!.nom).toBe('RPEM');
  });
  it('déduit le forfait jours de l’autonomie quand l’extraction n’a pas de colonne forfait', () => {
    M.setUser('ig');
    M.commitImport('rh.xlsx', 'Feuil1', fichier([['A00001', RPC_PVPA], ['A00002', RPC_JDD]]));
    expect(M.forfait('A00001')).toBe(true);
    expect(M.forfait('A00002')).toBe(false);
    expect(M.forfaitSrc('A00002')).toBe('hors forfait, code DATA');
  });
});

describe('codification DATA : blocages de saisie', () => {
  const kb = () => {
    const e = M.EMP['H40218'];
    M.setUser(M.USERS.find((u) => u.role === 'manager' && u.team === e.team)!.id);
    return e;
  };
  it('refuse toute mesure à un salarié parti ou blanchi, dans le modèle', () => {
    const e = kb();
    e.code = 'OO21N11020NNNNONN';
    expect(M.bloqueData(e.nni, 'nr')).toBe('salarié parti ou blanchi');
    const msgs: string[] = [];
    expect(M.setVal(e.nni, 'nr', 1, (m) => msgs.push(m))).toBe(false);
    expect(msgs[0]).toContain('parti ou blanchi');
    delete M.S.m[e.nni + ':pp'];
    expect(M.canEdit(e.nni, 'pp')).toBe(false);
  });
  it('position 2 à N : ni NR ni GF ; longue maladie O1 : ni RVI ni PVPA, JDD possibles ; position 13 : aucune prime', () => {
    const e = kb();
    e.code = 'ON21N11020NNNNNNN';
    expect(M.bloqueData(e.nni, 'nr')).toBe('non éligible aux mesures salariales');
    expect(M.bloqueData(e.nni, 'gf')).toBe('non éligible aux mesures salariales');
    expect(M.bloqueData(e.nni, 'jd')).toBeNull();
    e.code = 'OO21O11020NNNNNNN';
    expect(M.bloqueData(e.nni, 'pp')).toContain('longue maladie');
    expect(M.bloqueData(e.nni, 'pe')).toContain('longue maladie');
    expect(M.bloqueData(e.nni, 'jd')).toBeNull();
    expect(M.bloqueData(e.nni, 'nr')).toBeNull();
    e.code = 'OO21N11020NNONNNN';
    expect(M.bloqueData(e.nni, 'jd')).toBe('RVI, JDD et PVPA neutralisés');
    expect(M.motifsRH(e.nni)).toContain('RVI, JDD et PVPA neutralisés (code DATA)');
  });
  it('laisse retirer une mesure déjà saisie avant le blocage', () => {
    const e = kb();
    delete M.S.m[e.nni + ':nr'];
    expect(M.setVal(e.nni, 'nr', 1, () => {})).toBe(true);
    e.code = 'OO21N11020NNNNONN';
    expect(M.canEdit(e.nni, 'nr')).toBe(true);
    expect(M.setVal(e.nni, 'nr', 2, () => {})).toBe(false);
    expect(M.setVal(e.nni, 'nr', 0, () => {})).toBe(true);
  });
});
