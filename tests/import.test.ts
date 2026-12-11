import { describe, expect, it } from 'vitest';
import { parseSheet } from '../src/domain/importRH';

const inGrid = (nr: number) => nr >= 60 && nr <= 370;

describe('import « Outil Reconnaissance »', () => {
  it('lit les colonnes obligatoires et repère les non statutaires', () => {
    const rows = [
      ['Extraction fictive'],
      ['Nom-Prénom - NNI', 'GF', 'NR', 'Montant du salaire de base non statutaire'],
      ['DUPONT Jean - A12345', 9, 200, null],
      ['MARTIN Léa - B23456', null, null, 52000],
      ['DUPONT Jean - A12345', 9, 200, null],
      ['DURAND Paul - C34567', 8, null, null],
    ];
    const r = parseSheet(rows, inGrid)!;
    expect(r.miss).toEqual([]);
    expect(r.emps.map((e) => e.nni)).toEqual(['A12345', 'B23456']);
    expect(r.emps[0]).toMatchObject({ gf: 9, nr: 200, ns: false });
    expect(r.emps[1]).toMatchObject({ gf: 0, nr: 0, ns: true, masse: 52000 });
    expect(r.pb).toHaveLength(2);
  });
  it('renvoie null sans en-tête NNI', () => {
    expect(parseSheet([['a', 'b'], [1, 2]], inGrid)).toBeNull();
  });
});
