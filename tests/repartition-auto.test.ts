import { beforeAll, describe, expect, it } from 'vitest';
import { buildTree, cascade, split, type RNode } from '../src/domain/repartition';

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

const leaf = (key: string, w: number): RNode => ({ key, name: key, w, kids: [], team: key });
const sum = (o: Record<string, number>, ks: string[]) => ks.reduce((a, k) => a + o[k], 0);

describe('calcul de la répartition', () => {
  it('partage au prorata des poids, en entiers, et la somme tombe juste', () => {
    const p = split([leaf('a', 1), leaf('b', 1), leaf('c', 1)], 10, 1);
    expect(sum(p, ['a', 'b', 'c'])).toBe(10);
    expect(Object.values(p).sort()).toEqual([3, 3, 4]);
  });

  it('arrondit les primes à la centaine et garde le reste sous le pas', () => {
    const p = split([leaf('a', 3), leaf('b', 1)], 1050, 100);
    expect(p.a + p.b).toBe(1050);
    expect(p.b % 100).toBe(0);
  });

  it('ne donne rien à un nœud sans poids', () => {
    const p = split([leaf('a', 0), leaf('b', 2)], 5, 1);
    expect(p).toEqual({ a: 0, b: 5 });
  });

  it('descend de l\'unité jusqu\'aux équipes, en gardant les valeurs figées', () => {
    const tree = buildTree(
      [
        { id: 'e1', path: [{ key: 'D1', name: 'D1' }, { key: 'S1', name: 'S1' }, { key: 'e1', name: 'e1' }] },
        { id: 'e2', path: [{ key: 'D1', name: 'D1' }, { key: 'S1', name: 'S1' }, { key: 'e2', name: 'e2' }] },
        { id: 'e3', path: [{ key: 'D2', name: 'D2' }, { key: 'e3', name: 'e3' }] },
      ],
      () => 10,
    );
    const auto = cascade(tree, 30, {}, 1).v;
    expect([auto.D1, auto.D2, auto.e1, auto.e2, auto.e3]).toEqual([20, 10, 10, 10, 10]);
    // e1 figée à 15 : la direction D1 garde ses 20, e2 prend le reste
    const fixed = cascade(tree, 30, { e1: 15 }, 1).v;
    expect([fixed.D1, fixed.e1, fixed.e2, fixed.e3]).toEqual([20, 15, 5, 10]);
    // e2 figée à 0 : sa part passe à e1, dans la même direction
    const zero = cascade(tree, 30, { e2: 0 }, 1).v;
    expect([zero.D1, zero.e1, zero.e2, zero.e3]).toEqual([20, 20, 0, 10]);
    // une direction figée : les autres se partagent le reste
    const dir = cascade(tree, 30, { D2: 0 }, 1).v;
    expect([dir.D1, dir.e1, dir.e2, dir.e3]).toEqual([30, 15, 15, 0]);
    // la DRH baisse le total sous les valeurs figées : elles restent, la direction est signalée
    const less = cascade(tree, 10, { e1: 15 }, 1);
    expect([less.v.e1, less.v.e2]).toEqual([15, 0]);
    expect(less.over.has('D1')).toBe(true);
  });
});

describe('répartition automatique dans l\'application', () => {
  const teams = () => M.TEAMS.map((t) => t.id);
  const total = (k: 'nr' | 'pp') => teams().reduce((a, t) => a + M.dotOf(t, k), 0);

  it('la DRH fixe un nombre de NR pour l\'unité : il descend au prorata des statutaires', () => {
    M.setUser('ig');
    expect(M.setRepTotal('nr', 40)).toBe(true);
    // arrondi à l'entier du dessous à chaque niveau : ce qui n'est pas distribué est affiché (RG-150)
    expect(total('nr')).toBeLessThanOrEqual(40);
    expect(total('nr') + M.repReste('nr')).toBe(40);
    const heads = teams().reduce((a, t) => a + M.headsSt(t), 0);
    teams().forEach((t) => expect(Math.abs(M.dotOf(t, 'nr') - (40 * M.headsSt(t)) / heads)).toBeLessThan(1.0001 * 3));
  });

  it('le volume est fixe : c\'est le taux de chaque ligne qui s\'adapte', () => {
    M.setUser('ig');
    expect(M.setRepTotal('nr', 40)).toBe(true);
    expect(total('nr') + M.repReste('nr')).toBe(40);
    const st = M.repState('nr');
    expect(M.tauxOf(st.total, st.base)).toBe(Math.round((40 / st.base) * 10000) / 100);
    // chaque ligne a un nombre entier de NR, et son taux en découle
    st.tree.kids.forEach((n) => {
      expect(Number.isInteger(st.c.v[n.key])).toBe(true);
      expect(M.tauxOf(st.c.v[n.key], n.w)).toBe(n.w ? Math.round((st.c.v[n.key] / n.w) * 10000) / 100 : 0);
    });
  });

  it('une valeur saisie à la main reste figée et le reste se répartit', () => {
    M.setUser('ig');
    M.setRepTotal('nr', 40);
    const dir = JSON.stringify(['DUM', 'COPM']);
    const copm = teams().filter((t) => M.gOf(t) === 'COPM');
    expect(M.setRepNode('nr', dir, 3)).toBe(true);
    expect(copm.reduce((a, t) => a + M.dotOf(t, 'nr'), 0)).toBeLessThanOrEqual(3);
    expect(total('nr') + M.repReste('nr')).toBe(40);
    expect(M.setRepNode('nr', dir, 9999)).toBe(false);
    expect(M.resetRep('nr')).toBe(true);
    expect(copm.reduce((a, t) => a + M.dotOf(t, 'nr'), 0)).toBeGreaterThan(3);
  });

  it('arrondit les NR à l\u2019entier du dessous à chaque niveau, sans redistribuer le reste', () => {
    // 10 NR pour 3 équipes de même poids : 3 chacune, 1 NR reste à distribuer
    const tree = { key: '*', name: '', w: 3, kids: ['a', 'b', 'c'].map((x) => ({ key: x, name: x, w: 1, kids: [], team: x })) };
    const f = cascade(tree, 10, {}, 1, true);
    expect([f.v.a, f.v.b, f.v.c]).toEqual([3, 3, 3]);
    // sans arrondi au dessous (euros), la somme tombe juste
    const r = cascade(tree, 10, {}, 1);
    expect(r.v.a + r.v.b + r.v.c).toBe(10);
  });

  it('le membre du CODIR ajuste sous sa direction, pas ailleurs ni le total', () => {
    M.setUser('ig');
    M.setRepTotal('nr', 40);
    M.setUser('cl');
    expect(M.setRepTotal('nr', 50)).toBe(false);
    const mine = teams().filter((t) => M.gOf(t) === 'COPM');
    const other = teams().find((t) => M.gOf(t) !== 'COPM')!;
    expect(M.canRep('nr', JSON.stringify(['DUM', 'COPM']))).toBe(false);
    expect(M.setRepNode('nr', M.teamKey(other), 0)).toBe(false);
    const dir = mine.reduce((a, t) => a + M.dotOf(t, 'nr'), 0);
    expect(M.setRepNode('nr', M.teamKey(mine[0]), 0)).toBe(true);
    // la part de la direction ne bouge pas ; ses équipes reçoivent au plus cette part (arrondi au dessous)
    const part = M.repState('nr').c.v[JSON.stringify(['DUM', 'COPM'])];
    expect(mine.reduce((a, t) => a + M.dotOf(t, 'nr'), 0)).toBeLessThanOrEqual(part);
    expect(dir).toBeLessThanOrEqual(part);
    M.setUser('ig');
  });

});
