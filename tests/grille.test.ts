import { describe, expect, it } from 'vitest';
import { IEG, MOIS, echFromAge, gridLevels, lvl, mens, sal, setGrid } from '../src/domain/grille';

describe('grille IEG 2027', () => {
  setGrid(null);
  it('couvre les NR 60 à 370 sur les échelons 4 à 12', () => {
    const lv = gridLevels();
    expect(lv[0]).toBe(60);
    expect(lv[lv.length - 1]).toBe(370);
    Object.values(IEG).forEach((r) => expect(r).toHaveLength(9));
  });
  it('calcule le salaire annuel sur 13 mois', () => {
    expect(MOIS).toBe(13);
    expect(sal(200, 8)).toBe(Math.round(mens(200, 8) * 13));
  });
  it('se déplace de cran en cran dans la grille', () => {
    expect(lvl(200, 1)).toBeGreaterThan(200);
    expect(lvl(200, -1)).toBeLessThan(200);
    expect(lvl(370, 5)).toBe(370);
    expect(lvl(60, -5)).toBe(60);
  });
  it('estime l’échelon à partir de l’âge', () => {
    expect(echFromAge(23)).toBe(4);
    expect(echFromAge(70)).toBe(12);
  });
});
