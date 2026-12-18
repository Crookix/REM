import { describe, expect, it } from 'vitest';
import { IEG, MOIS, echFromAge, gridLevels, lvl, mens, sal, setGrid } from '../src/domain/grille';
import { gridFromRef, ref0 } from '../src/domain/referentiel';

describe('barème du référentiel', () => {
  setGrid(null);
  it('couvre les NR 30 à 370 sur les échelons 4 à 12', () => {
    const lv = gridLevels();
    expect(lv[0]).toBe(30);
    expect(lv[lv.length - 1]).toBe(370);
    Object.values(IEG).forEach((r) => expect(r).toHaveLength(9));
  });
  it('retrouve la grille IEG 2027 au centime avec le SNB 2027', () => {
    const g = gridFromRef({ ...ref0(), snb: 550.24 });
    Object.entries(IEG).forEach(([nr, r]) => r.forEach((v, i) => expect(Math.abs(g[+nr][i] - v)).toBeLessThanOrEqual(0.01)));
  });
  it('calcule le barème 2026 à partir du SNB du fichier', () => {
    expect(ref0().snb).toBe(543.18);
    const r = ref0();
    expect(mens(200, 8)).toBeCloseTo((r.snb * r.coeffNR[200]) / 100 * r.coeffEch[8] * 1.25, 1);
  });
  it('calcule le salaire annuel sur 13 mois', () => {
    expect(MOIS).toBe(13);
    expect(sal(200, 8)).toBe(Math.round(mens(200, 8) * 13));
  });
  it('se déplace de cran en cran dans la grille', () => {
    expect(lvl(200, 1)).toBeGreaterThan(200);
    expect(lvl(200, -1)).toBeLessThan(200);
    expect(lvl(370, 5)).toBe(370);
    expect(lvl(30, -5)).toBe(30);
  });
  it('estime l’échelon à partir de l’âge', () => {
    expect(echFromAge(23)).toBe(4);
    expect(echFromAge(70)).toBe(12);
  });
});
