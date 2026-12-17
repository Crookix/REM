import { useState, type ReactNode } from 'react';
import { fE } from '../../domain/format';
import type { EnvKey } from '../../domain/types';
import { camp, canSplitPrimes, dirPrimeTotal, dotOf, dumOwner, env, grps, masse, masseNS, savePrimes, TEAMS, gOf, user } from '../../state/model';
import { emit, notify } from '../../state/ui';
import { tree, type Node } from './NRAllocation';

const parse = (s: string) => {
  const t = s.replace(/[\s\u202f\u00a0€]/g, '');
  return /^\d+$/.test(t) && Number.isSafeInteger(Number(t)) ? Number(t) : NaN;
};

/** Enveloppes de primes du membre du CODIR : il répartit le total de chaque direction entre ses équipes. */
export function PrimeSplit({ k }: { k: EnvKey }) {
  const mine = grps().filter(g => dumOwner(g) === user().id &&
    TEAMS.some(t => gOf(t.id) === g && (k !== 'rc' || masseNS(t.id) > 0)));
  if (!mine.length) return null;
  return <section className="nr-budget">
    <h2>{camp().lib[k]}</h2>
    {mine.map(g => <PrimeCard key={JSON.stringify([camp().id, camp().statut, user().id, k, g, camp().primeSplit?.[k]?.[g], camp().cfg[k]])} k={k} group={g} />)}
  </section>;
}

function PrimeCard({ k, group }: { k: EnvKey; group: string }) {
  const ids = TEAMS.filter(t => gOf(t.id) === group).map(t => t.id);
  const base = dirPrimeTotal(k, group);
  const edit = canSplitPrimes(group);
  const ms = k === 'rc' ? masseNS : masse;
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(ids.map(id => [id, String(dotOf(id, k))])));
  const [shut, setShut] = useState<Set<string>>(new Set());
  const values = Object.fromEntries(ids.map(id => [id, parse(draft[id])]));
  const sum = (xs: string[], f: (id: string) => number) => xs.reduce((a, id) => a + f(id), 0);
  const used = sum(ids, id => values[id]);
  const left = base - used;
  const valid = Number.isSafeInteger(used) && left >= 0;
  const changed = ids.some(id => values[id] !== dotOf(id, k));
  const status = !Number.isSafeInteger(used) ? 'Saisir un montant entier positif ou nul'
    : left < 0 ? `Dépassement de ${fE(-left)}`
    : `${fE(used)} / ${fE(base)} · ${left ? fE(left) + ' à répartir' : 'Répartition complète'}`;
  const over = (xs: string[]) => {
    const d = sum(xs, id => values[id]);
    return Number.isSafeInteger(d) && sum(xs, id => env([id], k).prop) > d;
  };
  const save = () => {
    const ok = savePrimes(k, group, values);
    notify(ok ? 'Répartition enregistrée.' : 'Vérifiez les montants et les droits de modification.', ok);
    emit();
  };
  const row = (n: Node, depth: number): ReactNode[] => {
    const folded = shut.has(n.key), t = n.team, d = sum(n.ids, id => values[id]);
    const out: ReactNode[] = [<tr key={n.key} className={t ? 'nr-team' : 'nr-node'}>
      <td style={{ paddingLeft: 10 + depth * 20 }}>
        {t ? n.name : <button className="nr-fold" aria-expanded={!folded} onClick={() => {
          const s = new Set(shut); if (folded) s.delete(n.key); else s.add(n.key); setShut(s);
        }}><span aria-hidden="true">{folded ? '▸' : '▾'}</span> {n.name}</button>}
      </td>
      <td className="r num">{fE(sum(n.ids, ms))}</td>
      <td className={'r num' + (over(n.ids) ? ' over' : '')}>{fE(sum(n.ids, id => env([id], k).prop))}</td>
      <td className="r">
        {t && edit ? <input aria-label={`${camp().lib[k]}, ${n.name}`} inputMode="numeric" value={draft[t]}
          onChange={e => setDraft({ ...draft, [t]: e.target.value })} />
          : <b className="num">{Number.isSafeInteger(d) ? fE(d) : '–'}</b>}
      </td>
    </tr>];
    if (!t && !folded) n.kids.forEach(c => out.push(...row(c, depth + 1)));
    return out;
  };
  return <article className="nr-card is-open">
    <header>
      <h3>{group}</h3>
      <span className={'nr-count' + (valid ? '' : ' nr-error')}>{status}</span>
    </header>
    <div className="scroll">
      <table className="nr-tree">
        <thead><tr>
          <th>Périmètre</th>
          <th className="r">{k === 'rc' ? 'Masse non statutaire' : 'Masse salariale'}</th>
          <th className="r">Déjà proposé</th>
          <th className="r">Dotation</th>
        </tr></thead>
        <tbody>{tree(ids).flatMap(n => row(n, 0))}</tbody>
      </table>
    </div>
    {edit && <footer>
      <span role="status" className={valid ? '' : 'nr-error'}>{status}</span>
      <button className="btn pri" disabled={!valid || !changed} onClick={save}>Enregistrer</button>
    </footer>}
  </article>;
}
