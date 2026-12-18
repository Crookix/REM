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
  it('lit la colonne « Commentaire 1 », affichée dans la fiche', () => {
    const rows = [
      ['Nom-Prénom - NNI', 'GF', 'NR', 'Commentaire 1'],
      ['DUPONT Jean - A12345', 9, 200, 'Retour de congé parental en mars'],
      ['MARTIN Léa - B23456', 8, 150, null],
    ];
    const r = parseSheet(rows, inGrid)!;
    expect(r.emps[0].com).toBe('Retour de congé parental en mars');
    expect(r.emps[1].com).toBeFalsy();
  });
  it('renvoie null sans en-tête NNI', () => {
    expect(parseSheet([['a', 'b'], [1, 2]], inGrid)).toBeNull();
  });
});

describe('date du prochain échelon', () => {
  it('accepte un numéro de série Excel, jj/mm/aaaa et aaaa-mm-jj', async () => {
    const { xdate } = await import('../src/domain/importRH');
    expect(xdate(46143)).toBe('2026-05-01');
    expect(xdate('12/05/2027')).toBe('2027-05-12');
    expect(xdate('2027-05-12')).toBe('2027-05-12');
    expect(xdate('')).toBeNull();
    expect(xdate(7)).toBeNull();
  });
  it('lit la colonne « Date du prochain échelon »', () => {
    const rows = [
      ['Nom-Prénom - NNI', 'GF', 'NR', 'Echelon', 'Date du prochain échelon'],
      ['DUPONT Jean - A12345', 9, 200, 6, '15/09/2027'],
    ];
    expect(parseSheet(rows, inGrid)!.emps[0]).toMatchObject({ ech0: 6, echNext: '2027-09-15' });
  });
});
