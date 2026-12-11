import type { CSSProperties } from 'react';
import { fE } from '../domain/format';
import type { EnvTotals } from '../domain/types';
import { Icon } from './Icon';

/**
 * Jauge graduée : un cran par NR, aiguille sur la dotation.
 * Bleu = validé, bleu clair = proposé en attente, orange hachuré = au-delà de la dotation.
 */
export function Gauge({ d, u, sm }: { d: EnvTotals; u: 'nr' | 'eur'; sm?: boolean }) {
  const S2 = Math.max(d.dot, d.prop) * (u === 'nr' ? 1 : 1.08) || 1;
  const pc = (x: number) => Math.min(100, (x / S2) * 100);
  const over = d.prop > d.dot,
    dp = pc(d.dot);
  const lab =
    u === 'nr'
      ? `${d.prop} NR proposés dont ${d.val} validés, pour une dotation de ${d.dot}`
      : `${fE(d.prop)} proposés dont ${fE(d.val)} validés, pour une dotation de ${fE(d.dot)}`;
  return (
    <div className={'g' + (sm ? ' sm' : '')} role="img" aria-label={lab} data-tip={lab}>
      <div className="gt">
        <div className="gp" style={{ width: pc(Math.min(d.prop, d.dot)) + '%' }} />
        <div className="gv" style={{ width: pc(Math.min(d.val, d.dot)) + '%' }} />
        {over && <div className="go" style={{ left: dp + '%', width: pc(d.prop) - dp + '%' }} />}
        {d.val > d.dot && (
          <div className="gv" style={{ left: dp + '%', width: pc(d.val) - dp + '%', borderRadius: 0 }} />
        )}
        {u === 'nr' && <div className="gu" style={{ '--n': S2 } as CSSProperties} />}
        <div className={'gn' + (dp > 80 ? ' end' : '')} style={{ left: dp + '%' }}>
          {!sm && <span>Dotation {u === 'nr' ? d.dot : fE(d.dot)}</span>}
        </div>
      </div>
    </div>
  );
}

export function Legend() {
  return (
    <div className="gleg">
      <span>
        <i className="sw-v" />
        Validé
      </span>
      <span>
        <i className="sw-p" />
        Proposé, en attente
      </span>
      <span>
        <i className="sw-o" />
        Au-delà de la dotation
      </span>
      <span>
        <i className="sw-n" />
        Dotation
      </span>
    </div>
  );
}

export function StatLine({ d, u }: { d: EnvTotals; u: 'nr' | 'eur' }) {
  const f = (x: number) => (u === 'nr' ? x + ' NR' : fE(x));
  if (d.prop > d.dot)
    return (
      <div className="istat over">
        <Icon n="alert" />
        Dépassement de {f(d.prop - d.dot)}
      </div>
    );
  return (
    <div className="istat ok">
      <Icon n="check" />
      Reste {f(d.dot - d.prop)} à répartir
    </div>
  );
}
