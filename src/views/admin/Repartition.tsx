import { useState, type ReactNode } from 'react';
import { CommitInput } from '../../components/CommitInput';
import { fE, frDec, num } from '../../domain/format';
import type { RNode } from '../../domain/repartition';
import type { EnvKey } from '../../domain/types';
import {
  camp,
  canRep,
  dumOwner,
  env,
  grps,
  isDum,
  repState,
  resetRep,
  setRepNode,
  setRepNodeTaux,
  tauxOf,
  setRepTaux,
  setRepTotal,
  user,
} from '../../state/model';
import { emit, notify } from '../../state/ui';

const val = (k: EnvKey, v: number) => (k === 'nr' ? String(v) : fE(v));
const parse = (s: string) => {
  const t = s.replace(/[\s\u202f\u00a0€]/g, '');
  return /^\d+$/.test(t) ? Number(t) : NaN;
};
const done = (ok: boolean, bad = 'Valeur refusée : elle dépasse la part du niveau au-dessus.') => {
  notify(ok ? 'Répartition enregistrée.' : bad, ok);
  emit();
};
const teamsOf = (n: RNode): string[] => (n.team ? [n.team] : n.kids.flatMap(teamsOf));

/** Répartition d'une enveloppe : total et taux cible de l'unité, puis directions › services › équipes. */
export function Repartition({ k }: { k: EnvKey }) {
  const c = camp(),
    st = repState(k),
    rep = c.rep?.[k],
    fix = rep?.fix || {},
    u = user(),
    codir = isDum(u),
    mine = codir ? grps().filter((g) => dumOwner(g) === u.id).map((g) => JSON.stringify(['DUM', g])) : null,
    tops = st.tree.kids.filter((n) => !mine || mine.includes(n.key)),
    [open, setOpen] = useState<Set<string>>(() => new Set(codir ? tops.map((n) => n.key) : [])),
    hr = canRep(k),
    unit = k === 'nr' ? 'NR' : '€';
  if (!tops.length || (k === 'rc' && !st.base)) return null;
  const toggle = (key: string) => {
    const s = new Set(open);
    if (s.has(key)) s.delete(key);
    else s.add(key);
    setOpen(s);
  };
  const row = (n: RNode, depth: number): ReactNode[] => {
    const v = st.c.v[n.key] ?? 0,
      ids = teamsOf(n),
      prop = env(ids, k).prop,
      kids = n.kids.reduce((a, x) => a + (st.c.v[x.key] ?? 0), 0),
      left = n.kids.length ? v - kids : 0,
      pinned = fix[n.key] !== undefined,
      edit = canRep(k, n.key),
      isOpen = open.has(n.key);
    const out: ReactNode[] = [
      <tr key={n.key} className={n.team ? 'nr-team' : 'nr-node'}>
        <td style={{ paddingLeft: 10 + depth * 20 }}>
          {n.team ? (
            n.name
          ) : (
            <button className="nr-fold" aria-expanded={isOpen} onClick={() => toggle(n.key)}>
              <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span> {n.name}
            </button>
          )}
        </td>
        <td className="r num">{k === 'nr' ? n.w : fE(n.w)}</td>
        <td className={'r num' + (prop > v ? ' over' : '')}>{val(k, prop)}</td>
        <td className="r rep-cell">
          {edit ? (
            <CommitInput
              className={'cell w' + (pinned ? ' rep-fix' : '')}
              inputMode="numeric"
              aria-label={`${c.lib[k]}, ${n.name}`}
              value={val(k, v)}
              onCommit={(s) => {
                const x = parse(s);
                done(Number.isSafeInteger(x) && setRepNode(k, n.key, x), Number.isSafeInteger(x) ? undefined : 'Saisir un nombre entier positif ou nul.');
              }}
            />
          ) : (
            <b className={'num' + (pinned ? ' rep-fix' : '')}>{val(k, v)}</b>
          )}
          {pinned && edit ? (
            <button className="rep-unpin" aria-label={`${n.name} : remettre au prorata`} title="Remettre au prorata" onClick={() => done(setRepNode(k, n.key, null))}>
              ↺
            </button>
          ) : (
            <span className="rep-unpin" aria-hidden="true" />
          )}
        </td>
        <td className="r">
          {edit && n.w > 0 ? (
            <CommitInput
              className="cell pct"
              inputMode="decimal"
              aria-label={`${c.lib[k]}, ${n.name}, taux`}
              value={frDec(tauxOf(v, n.w))}
              onCommit={(s) => {
                const x = num(s);
                done(Number.isFinite(x) && x >= 0 && setRepNodeTaux(k, n.key, x), Number.isFinite(x) && x >= 0 ? undefined : 'Saisir un taux positif.');
              }}
            />
          ) : (
            <span className="num">{n.w > 0 ? frDec(tauxOf(v, n.w)) : '–'}</span>
          )}
        </td>
        <td className={'r num' + (left < 0 || st.c.over.has(n.key) ? ' over' : '')}>
          {left ? val(k, left) : ''}
        </td>
      </tr>,
    ];
    if (!n.team && isOpen) n.kids.forEach((x) => out.push(...row(x, depth + 1)));
    return out;
  };
  const anyFix = Object.keys(fix).length > 0;
  const rootLeft = st.total - st.tree.kids.reduce((a, x) => a + (st.c.v[x.key] ?? 0), 0);
  return (
    <section className="sec rep">
      <div className="head" style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>{c.lib[k]}</h2>
      </div>
      {!codir && <div className="stline rep-top">
        <label className="field">
          Unité ({unit})
          <CommitInput
            className="cell w"
            inputMode="numeric"
            value={val(k, st.total)}
            disabled={!hr}
            onCommit={(s) => {
              const x = parse(s);
              done(Number.isSafeInteger(x) && setRepTotal(k, x), 'Saisir un nombre entier positif ou nul.');
            }}
          />
        </label>
        <label className="field">
          {k === 'nr' ? 'Taux cible (NR pour 100 statutaires)' : 'Taux cible (% de la masse)'}
          <CommitInput
            className="cell pct"
            inputMode="decimal"
            value={frDec(rep?.taux ?? tauxOf(st.total, st.base))}
            disabled={!hr}
            onCommit={(s) => {
              const x = num(s);
              done(Number.isFinite(x) && x >= 0 && setRepTaux(k, x), 'Saisir un taux positif.');
            }}
          />
        </label>
        {rootLeft !== 0 && hr && (
          <span className={'rep-left num' + (rootLeft < 0 ? ' over' : '')}>Reste {val(k, rootLeft)}</span>
        )}
        {hr && anyFix && (
          <button className="btn" onClick={() => done(resetRep(k))}>
            Tout remettre au prorata
          </button>
        )}
      </div>}
      <div className="scroll">
        <table className="nr-tree rep-tree">
          <thead>
            <tr>
              <th>Périmètre</th>
              <th className="r">{k === 'nr' ? 'Statutaires' : k === 'rc' ? 'Masse non statutaire' : 'Masse salariale'}</th>
              <th className="r">Proposé</th>
              <th className="r">Dotation</th>
              <th className="r">{k === 'nr' ? 'Taux (NR pour 100)' : 'Taux (%)'}</th>
              <th className="r">Reste</th>
            </tr>
          </thead>
          <tbody>{tops.flatMap((n) => row(n, 0))}</tbody>
        </table>
      </div>
    </section>
  );
}
