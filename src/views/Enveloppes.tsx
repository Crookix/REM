import { Gauge, Legend } from '../components/Gauge';
import { fE } from '../domain/format';
import type { EnvKey, EnvTotals } from '../domain/types';
import { HomePath, LevelName, levelHead, levelRows } from '../components/ScopePicker';
import { env, envKeys, ENVS, rviParts, selectedPath, scopeTeams, TEAM } from '../state/model';

/** Suivi des enveloppes : un tableau par dispositif, une ligne par direction (puis sous-direction, service, équipe en dépliant) et le total du périmètre. */
export function Enveloppes() {
  const tids = scopeTeams(),
    lines = levelRows(tids),
    head = levelHead(tids);
  // la RVI est suivie d'un tableau par dispositif (RPC, RPEM…) quand le périmètre en a plusieurs (RG-148)
  const parts = rviParts(tids);
  const secs = (['gl'] as EnvKey[]).concat(envKeys(tids)).flatMap((k) => [
    { id: k as string, k, lib: ENVS[k].lib, get: (ids: string[]) => env(ids, k), part: false },
    ...(k === 'pp' && parts.length > 1
      ? parts.map((p) => ({
          id: 'pp-' + (p.d || 'sans'),
          k,
          lib: `${ENVS.pp.lib} · ${p.lib}`,
          get: (ids: string[]): EnvTotals => rviParts(ids).find((x) => x.d === p.d) || { dot: 0, prop: 0, val: 0 },
          part: true,
        }))
      : []),
  ]);
  return (
    <>
      <div className="head">
        <div>
          <h1>Suivi des enveloppes</h1>
          <p className="lede">Comparez les montants proposés et validés aux dotations de chaque équipe. Cette vue est en lecture seule.</p>
        </div>
      </div>
      {(tids.length > 1 || selectedPath().length > 0) && <HomePath />}
      <Legend />
      {secs.map(({ id, k, lib, get, part }) => {
        const u = ENVS[k].u,
          f = (x: number) => (u === 'nr' ? `${x} NR` : fE(x)),
          rows: { n: string; d: EnvTotals; t?: boolean; l?: (typeof lines)[number] }[] = lines
            .map((l) => ({ n: l.path.join('/') + l.ids[0], d: get(l.ids), l }))
            // une part de RVI ne liste que les lignes qui ont des salariés de ce dispositif
            .filter((r) => !part || r.d.dot || r.d.prop);
        const tot = get(tids),
          over = tot.prop > tot.dot;
        return (
          <section className={'sec' + (part ? ' env-part' : '')} key={id} aria-labelledby={'h-e-' + id}>
            <div className="sec-h">
              <h2 id={'h-e-' + id}>{lib}</h2>
              <p>
                {f(tot.prop)} proposés sur {f(tot.dot)}
                {over ? (
                  <b className="over-t">, dépassement de {f(tot.prop - tot.dot)}</b>
                ) : (
                  `, reste ${f(tot.dot - tot.prop)}`
                )}
              </p>
            </div>
            <div className="scroll">
              <table className="etab">
                <caption className="sr">{lib}, par {head.toLowerCase()}</caption>
                <thead>
                  <tr>
                    <th>{head}</th>
                    <th className="gcol">Consommation</th>
                    <th className="r">Dotation</th>
                    <th className="r">Proposé</th>
                    <th className="r">Dont validé</th>
                    <th className="r">Solde</th>
                  </tr>
                </thead>
                <tbody>
                  {(rows.length > 1 ? [...rows, { n: 'Total du périmètre', d: tot, t: true }] : rows).map((r) => {
                    const o = r.d.prop > r.d.dot;
                    return (
                      <tr key={r.n} className={r.t ? 'tot' : undefined}>
                        {r.t || !r.l ? (
                          <th scope="row">{r.n}</th>
                        ) : (
                          <td>
                            <LevelName row={r.l} />
                            {r.l.leaf && <span className="text-note">{TEAM[r.l.ids[0]].mgr}</span>}
                          </td>
                        )}
                        <td className="gcol">
                          <Gauge d={r.d} u={u} sm />
                        </td>
                        <td className="r num">{f(r.d.dot)}</td>
                        <td className="r num">{f(r.d.prop)}</td>
                        <td className="r num">{f(r.d.val)}</td>
                        <td className={'r num' + (o ? ' over' : '')}>
                          {o ? `Dépassement de ${f(r.d.prop - r.d.dot)}` : `Reste ${f(r.d.dot - r.d.prop)}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </>
  );
}
