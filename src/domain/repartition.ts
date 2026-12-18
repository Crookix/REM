/**
 * Répartition d'un total de l'unité, niveau par niveau, jusqu'aux équipes.
 * Chaque nœud reçoit sa part au prorata de son poids (effectif statutaire, masse salariale…).
 * Une valeur figée à la main est gardée telle quelle ; le reste du parent va aux nœuds non figés.
 * Arrondi par pas (100 €) avec la méthode des plus forts restes : la somme tombe juste. Les NR (floor) sont
 * arrondis à l'entier du dessous à chaque niveau : ce qui n'est pas distribué reste au niveau au-dessus (RG-150).
 */
export type RNode = { key: string; name: string; w: number; kids: RNode[]; team?: string };

export type Cascade = {
  /** Valeur de chaque nœud, par clé. */
  v: Record<string, number>;
  /** Nœuds dont les valeurs figées en dessous dépassent la part reçue. */
  over: Set<string>;
};

/**
 * Une valeur figée est gardée où qu'elle soit. Sous une direction, chaque nœud non figé reçoit d'abord
 * les valeurs figées de sa descendance, puis une part du reste au prorata du poids qui n'est pas figé :
 * figer une équipe à 0 fait passer sa part aux autres équipes de la direction, même hors de son service.
 * La part de chaque direction, elle, ne dépend que de son poids (ou de sa valeur figée).
 */
export function cascade(root: RNode, total: number, fix: Record<string, number>, step: number, floor = false): Cascade {
  const v: Record<string, number> = {};
  const over = new Set<string>();
  const isFix = (n: RNode) => fix[n.key] !== undefined;
  const pin = new Map<RNode, number>();
  const fw = new Map<RNode, number>();
  const prep = (n: RNode) => {
    n.kids.forEach(prep);
    pin.set(n, n.kids.reduce((a, k) => a + (isFix(k) ? fix[k.key] : pin.get(k)!), 0));
    fw.set(n, n.kids.length ? n.kids.reduce((a, k) => a + (isFix(k) ? 0 : fw.get(k)!), 0) : n.w);
  };
  prep(root);
  const alloc = (n: RNode, amount: number) => {
    v[n.key] = amount;
    if (!n.kids.length) return;
    const free = n.kids.filter((k) => !isFix(k));
    // au niveau de l'unité, les directions gardent leur part : ce qui est figé dessous reste dans la direction
    const top = n === root;
    const held = n.kids.reduce((a, k) => a + (isFix(k) ? fix[k.key] : top ? 0 : pin.get(k)!), 0);
    if (held > amount) over.add(n.key);
    const parts = split(free.map((k) => ({ ...k, w: top ? k.w : fw.get(k)! })), Math.max(0, amount - held), step, floor);
    n.kids.forEach((k) => alloc(k, isFix(k) ? fix[k.key] : (top ? 0 : pin.get(k)!) + (parts[k.key] ?? 0)));
  };
  alloc(root, Math.max(0, total));
  return { v, over };
}

/**
 * Partage d'un montant entre des nœuds, au prorata de leur poids, par pas entiers (plus forts restes).
 * floor : chaque part est arrondie au pas du dessous, sans redistribuer le reste (il n'est pas réparti).
 */
export function split(nodes: RNode[], amount: number, step: number, floor = false): Record<string, number> {
  const out: Record<string, number> = {};
  const W = nodes.reduce((a, n) => a + n.w, 0);
  if (!nodes.length || amount <= 0 || W <= 0) {
    nodes.forEach((n) => (out[n.key] = 0));
    return out;
  }
  const units = Math.floor(amount / step);
  const rows = nodes.map((n) => {
    const exact = (units * n.w) / W;
    return { n, exact, base: Math.floor(exact + 1e-9) };
  });
  if (floor) {
    rows.forEach((r) => (out[r.n.key] = r.base * step));
    return out;
  }
  let rest = units - rows.reduce((a, r) => a + r.base, 0);
  [...rows]
    .sort((a, b) => b.exact - b.base - (a.exact - a.base) || b.n.w - a.n.w || a.n.key.localeCompare(b.n.key))
    .forEach((r) => {
      if (rest > 0 && r.n.w > 0) {
        r.base++;
        rest--;
      }
    });
  rows.forEach((r) => (out[r.n.key] = r.base * step));
  // ce qui reste sous le pas (ex. 40 € sur un pas de 100 €) va au nœud le plus lourd
  const left = amount - units * step;
  if (left > 0) {
    const big = [...rows].sort((a, b) => b.n.w - a.n.w || a.n.key.localeCompare(b.n.key))[0];
    out[big.n.key] += left;
  }
  return out;
}

/** Arbre unité › direction › sous-direction › service › équipe à partir du chemin de chaque équipe. */
export function buildTree(
  teams: { id: string; path: { key: string; name: string }[] }[],
  weight: (team: string) => number,
): RNode {
  const root: RNode = { key: '*', name: '', w: 0, kids: [] };
  for (const t of teams) {
    const w = weight(t.id);
    root.w += w;
    let cur = root;
    t.path.forEach((lvl, i) => {
      const last = i === t.path.length - 1;
      // un niveau qui répète son parent (même clé) n'ajoute pas de nœud
      if (lvl.key === cur.key && !last) return;
      let n = cur.kids.find((k) => k.key === lvl.key);
      if (!n) cur.kids.push((n = { key: lvl.key, name: lvl.name, w: 0, kids: [], team: last ? t.id : undefined }));
      n.w += w;
      cur = n;
    });
  }
  const sort = (ns: RNode[]) => {
    ns.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    ns.forEach((n) => sort(n.kids));
  };
  sort(root.kids);
  return root;
}

/** Nœud par clé, avec le chemin des clés de ses ancêtres (racine comprise). */
export function findNode(root: RNode, key: string): { n: RNode; up: string[] } | undefined {
  const walk = (n: RNode, up: string[]): { n: RNode; up: string[] } | undefined => {
    if (n.key === key) return { n, up };
    for (const k of n.kids) {
      const r = walk(k, [...up, n.key]);
      if (r) return r;
    }
    return undefined;
  };
  return walk(root, []);
}
