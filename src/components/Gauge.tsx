import type { CSSProperties } from 'react';
import { fE } from '../domain/format';
import type { EnvKey, EnvTotals } from '../domain/types';
import { canRes, env, envKeys, ENVS, rviParts } from '../state/model';
import { Icon } from './Icon';

const fmt = (u: 'nr' | 'eur', x: number) => (u === 'nr' ? `${x} NR` : fE(x));

/** Phrase lue par les lecteurs d'écran et dans l'infobulle. */
export const gaugeLabel = (d: EnvTotals, u: 'nr' | 'eur') =>
  `${fmt(u, d.prop)} proposés dont ${fmt(u, d.val)} validés, pour une dotation de ${fmt(u, d.dot)}` +
  (d.prop > d.dot ? `, dépassement de ${fmt(u, d.prop - d.dot)}` : `, reste ${fmt(u, d.dot - d.prop)}`);

/**
 * Jauge graduée : un cran par NR, aiguille sur la dotation.
 * Bleu foncé = validé, bleu moyen = proposé en attente, orange hachuré = au-delà de la dotation.
 */
export function Gauge({ d, u, sm, noLabel }: { d: EnvTotals; u: 'nr' | 'eur'; sm?: boolean; noLabel?: boolean }) {
  const S2 = Math.max(d.dot, d.prop) * (u === 'nr' ? 1 : 1.08) || 1;
  const pc = (x: number) => Math.min(100, (x / S2) * 100);
  const over = d.prop > d.dot,
    dp = pc(d.dot);
  const lab = gaugeLabel(d, u);
  return (
    <div className={'g' + (sm ? ' sm' : '')} role="img" aria-label={lab} data-tip={lab}>
      <div className="gt">
        <div className="gp" style={{ width: pc(Math.min(d.prop, d.dot)) + '%' }} />
        {d.val > 0 && <div className="gv" style={{ width: pc(Math.min(d.val, d.dot)) + '%' }} />}
        {over && <div className="go" style={{ left: dp + '%', width: pc(d.prop) - dp + '%' }} />}
        {d.val > d.dot && (
          <div className="gv" style={{ left: dp + '%', width: pc(d.val) - dp + '%', borderRadius: 0 }} />
        )}
        {u === 'nr' && S2 <= 120 && <div className="gu" style={{ '--n': S2 } as CSSProperties} />}
        <div className={'gn' + (dp > 80 ? ' end' : dp < 12 ? ' start' : '')} style={{ left: dp + '%' }}>
          {!sm && !noLabel && <span>Dotation {fmt(u, d.dot)}</span>}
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
  if (d.prop > d.dot)
    return (
      <div className="istat over">
        <Icon n="alert" />
        Dépassement de {fmt(u, d.prop - d.dot)}
      </div>
    );
  return (
    <div className="istat ok">
      <Icon n="check" />
      Reste {fmt(u, d.dot - d.prop)} à répartir
    </div>
  );
}

/** Une enveloppe en format compact : chiffre, état, jauge. */
export function EnvCell({ k, ids, part }: { k: EnvKey; ids: string[]; part?: { lib: string; d: EnvTotals } }) {
  const d = part ? part.d : env(ids, k),
    u = ENVS[k].u,
    over = d.prop > d.dot;
  return (
    <div className={'env' + (k === 'gl' ? ' gl' : k === 'rs' ? ' rs' : '') + (part ? ' part' : '')}>
      <div className="env-l">
        <span>{part ? `${ENVS[k].lib} · ${part.lib}` : ENVS[k].lib}</span>
      </div>
      <div className="env-f">
        {u === 'nr' ? d.prop : fE(d.prop)}
        <small> sur {fmt(u, d.dot)}</small>
      </div>
      <div className={'env-s' + (over ? ' over' : '')}>
        {over ? `Dépassement de ${fmt(u, d.prop - d.dot)}` : `Reste ${fmt(u, d.dot - d.prop)}`}
      </div>
      <Gauge d={d} u={u} sm />
    </div>
  );
}

/**
 * Enveloppes d'un périmètre : la globale d'abord, puis chaque dispositif.
 * En bande au-dessus d'un tableau (collante si besoin) ou en colonne dans un panneau.
 */
export function EnvStrip({
  ids,
  sticky,
  col,
  noGl,
  res,
  label = 'Enveloppes du périmètre',
}: {
  ids: string[];
  sticky?: boolean;
  col?: boolean;
  noGl?: boolean;
  /** Ajoute la réserve CODIR, pour les RH et la direction seulement. */
  res?: boolean;
  label?: string;
}) {
  const ks: EnvKey[] = noGl ? envKeys(ids) : ['gl', ...envKeys(ids)];
  if (res && canRes()) ks.push('rs');
  // la RVI est suivie de ses parts par dispositif (RPC, RPEM…) quand il y en a plusieurs (RG-148)
  const parts = ks.includes('pp') ? rviParts(ids) : [];
  const cells = ks.flatMap((k) => [
    <EnvCell key={k} k={k} ids={ids} />,
    ...(k === 'pp' && parts.length > 1 ? parts.map((p) => <EnvCell key={'pp-' + p.d} k="pp" ids={ids} part={{ lib: p.lib, d: p }} />) : []),
  ]);
  // en colonne, la bande vit dans une section déjà titrée : pas de second repère
  return col ? (
    <div className="envs col">{cells}</div>
  ) : (
    <section className={'envs' + (sticky ? ' stick' : '') + (cells.length > 5 ? ' many' : '')} aria-label={label}>
      {cells}
    </section>
  );
}

/** Barre d'avancement : segments validé (v) et proposé (p) sur un total. */
export function Meter({
  parts,
  total,
  label,
  text,
}: {
  parts: { v: number; c: 'v' | 'p' }[];
  total: number;
  label: string;
  text?: React.ReactNode;
}) {
  const t = total || 1;
  return (
    <div className="meter">
      <span className="mt" role="img" aria-label={label}>
        {parts
          .filter((p) => p.v > 0)
          .map((p, i) => (
            <i key={i} className={p.c} style={{ width: (Math.min(p.v, t) / t) * 100 + '%' }} />
          ))}
      </span>
      {text}
    </div>
  );
}
