import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { fE } from '../domain/format';
import { age, anonPts, E, EMP, hist5, newSit, Y } from '../state/model';

/** Mesure la boîte du graphique pour dessiner le SVG à la bonne taille. */
function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [s, setS] = useState({ W: 0, H: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const upd = () => setS({ W: el.clientWidth, H: el.clientHeight });
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, s] as const;
}

const L = 52,
  Rm = 16,
  T = 16,
  B = 28;
const halo = { paintOrder: 'stroke', stroke: 'var(--sheet)', strokeWidth: '4px' } as const;

/** Fixe annuel brut des 5 dernières années, en escalier, et la proposition de la campagne. */
export function EvoChart({ n, label }: { n: string; label: string }) {
  const [ref, { W, H }] = useSize<HTMLDivElement>();
  let svg: ReactNode = null;
  if (W) {
    const iw = W - L - Rm,
      ih = H - T - B;
    const d = hist5(n).map((r) => ({ x: r.y, v: r.fixe }));
    const ns = newSit(n),
      P = ns.u ? { x: Y(), v: ns.fixe } : null;
    const all = d.concat(P ? [P] : []);
    let lo = Math.min(...all.map((p) => p.v)),
      hi = Math.max(...all.map((p) => p.v));
    const pad = Math.max(800, (hi - lo) * 0.25);
    lo = Math.floor((lo - pad) / 1000) * 1000;
    hi = Math.ceil((hi + pad) / 1000) * 1000;
    const X = (y: number) => L + ((y - 2022) / ((P ? Y() : 2026) - 2022)) * iw,
      Yv = (v: number) => T + ih - ((v - lo) / (hi - lo)) * ih;
    const st = Math.max(1000, Math.ceil((hi - lo) / 4 / 1000) * 1000);
    const ticks: number[] = [];
    for (let t = lo; t <= hi; t += st) ticks.push(t);
    let path = '';
    d.forEach((p, i) => {
      const px = X(p.x),
        py = Yv(p.v);
      path += i === 0 ? `M${px},${py}` : ` H${px} V${py}`;
    });
    const last = P || d[4];
    svg = (
      <svg width={W} height={H} aria-hidden="true">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - Rm} y1={Yv(t)} y2={Yv(t)} stroke="var(--line)" />
            <text x={L - 8} y={Yv(t) + 4} textAnchor="end" fontSize="12" fill="var(--mut)">
              {Math.round(t / 1000)} k€
            </text>
          </g>
        ))}
        {all.map((p) => (
          <text key={'x' + p.x} x={X(p.x)} y={H - 8} textAnchor="middle" fontSize="12" fill="var(--mut)">
            {W < 420 && p.x % 2 && p.x !== 2027 ? '' : p.x}
          </text>
        ))}
        <path d={path} fill="none" stroke="var(--blue)" strokeWidth="2" />
        {P && (
          <>
            <path
              d={`M${X(2026)},${Yv(d[4].v)} H${X(P.x)} V${Yv(P.v)}`}
              fill="none"
              stroke="var(--blue)"
              strokeWidth="2"
              strokeDasharray="4 4"
              opacity=".7"
            />
            <circle
              cx={X(P.x)}
              cy={Yv(P.v)}
              r="5"
              fill="var(--blue-t)"
              stroke="var(--sheet)"
              strokeWidth="2"
              data-tip={`${Y()} proposé : ${fE(P.v)}`}
            />
          </>
        )}
        {d.map((p) => (
          <g key={p.x}>
            <circle cx={X(p.x)} cy={Yv(p.v)} r="4.5" fill="var(--blue)" stroke="var(--sheet)" strokeWidth="2" data-tip={`Fin ${p.x} : ${fE(p.v)}`} />
            <circle cx={X(p.x)} cy={Yv(p.v)} r="14" fill="transparent" data-tip={`Fin ${p.x} : ${fE(p.v)}`} />
          </g>
        ))}
        <text x={X(last.x) - 8} y={Yv(last.v) - 12} textAnchor="end" fontSize="13" fontWeight="600" fill="var(--ink)" style={halo}>
          {fE(last.v)}
        </text>
      </svg>
    );
  }
  return (
    <div ref={ref} className="fig" style={{ minHeight: 200 }} role="img" aria-label={label}>
      {svg}
    </div>
  );
}

/**
 * Nuage NR (ou GF) selon l'âge, sur toute l'unité. Pour un manager, les autres points
 * sont anonymes : ils servent seulement à situer le salarié.
 */
export function AgeChart({ n, k, label }: { n: string; k: 'nr' | 'gf'; label: string }) {
  const [ref, { W, H }] = useSize<HTMLDivElement>();
  let svg: ReactNode = null;
  if (W) {
    const iw = W - L - Rm,
      ih = H - T - B;
    const pts = E.filter((x) => !x.ns).map((x) => ({ n: x.nni, a: age(x.nni), v: k === 'nr' ? x.nr : x.gf, nom: x.nom }));
    const vs = pts.map((p) => p.v);
    let lo = Math.min(...vs),
      hi = Math.max(...vs);
    const pd2 = k === 'nr' ? 20 : 1;
    lo = Math.max(0, lo - pd2);
    hi = hi + pd2;
    const ax0 = 20,
      ax1 = 65,
      X = (a: number) => L + ((a - ax0) / (ax1 - ax0)) * iw,
      Yv = (v: number) => T + ih - ((v - lo) / (hi - lo)) * ih;
    const st = k === 'nr' ? (hi - lo > 160 ? 50 : 20) : 1;
    const ticks: number[] = [];
    for (let t = Math.ceil(lo / st) * st; t <= hi; t += st) ticks.push(t);
    const ages: number[] = [];
    for (let a = 20; a <= 65; a += W < 420 ? 15 : 5) ages.push(a);
    const lab = k === 'nr' ? 'NR' : 'GF';
    const me = pts.find((p) => p.n === n) || { n, a: age(n), v: k === 'nr' ? EMP[n].nr : EMP[n].gf, nom: EMP[n].nom };
    const mx = X(me.a),
      my = Yv(me.v),
      right = mx > W - 140;
    svg = (
      <svg width={W} height={H} aria-hidden="true">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - Rm} y1={Yv(t)} y2={Yv(t)} stroke="var(--line)" />
            <text x={L - 8} y={Yv(t) + 4} textAnchor="end" fontSize="12" fill="var(--mut)">
              {lab} {t}
            </text>
          </g>
        ))}
        {ages.map((a) => (
          <text key={'a' + a} x={X(a)} y={H - 8} textAnchor="middle" fontSize="12" fill="var(--mut)">
            {a} ans
          </text>
        ))}
        {pts
          .filter((p) => p.n !== n)
          .map((p) => (
            <circle
              key={p.n}
              cx={X(p.a)}
              cy={Yv(p.v)}
              r="5"
              fill="var(--blue-t)"
              stroke="var(--sheet)"
              strokeWidth="2"
              data-tip={`${anonPts() ? 'Salarié' : p.nom}, ${p.a} ans, ${lab} ${p.v}`}
            />
          ))}
        <circle cx={mx} cy={my} r="7" fill="var(--blue)" stroke="var(--sheet)" strokeWidth="2" data-tip={`${me.nom}, ${me.a} ans, ${lab} ${me.v}`} />
        <text
          x={right ? mx - 12 : mx + 12}
          y={my - 10}
          textAnchor={right ? 'end' : 'start'}
          fontSize="13"
          fontWeight="600"
          fill="var(--ink)"
          style={halo}
        >
          {me.nom.split(' ')[0]}, {me.a} ans
        </text>
      </svg>
    );
  }
  return (
    <div ref={ref} className="fig" style={{ minHeight: 240 }} role="img" aria-label={label}>
      {svg}
    </div>
  );
}
