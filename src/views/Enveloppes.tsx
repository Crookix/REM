import { Gauge, Legend } from '../components/Gauge';
import { fE } from '../domain/format';
import type { EnvKey, EnvTotals } from '../domain/types';
import { adminHash } from '../state/ui';
import { HomePath, LevelName, levelHead, levelRows } from '../components/ScopePicker';
import { canEnv, env, envKeys, ENVS, selectedPath, scopeTeams, TEAM } from '../state/model';

/** Suivi des enveloppes : un tableau par dispositif, une ligne par direction (puis sous-direction, service, équipe en dépliant) et le total du périmètre. */
export function Enveloppes() {
  const tids = scopeTeams(),
    lines = levelRows(tids),
    head = levelHead(tids);
  return (
    <>
      <div className="head">
        <div>
          <h1>Suivi des enveloppes</h1>
        </div>
        {canEnv() && <a className="btn" href={'#' + adminHash('env')}>Répartir les enveloppes</a>}
      </div>
      {(tids.length > 1 || selectedPath().length > 0) && <HomePath />}
      <Legend />
      {(['gl'] as EnvKey[]).concat(envKeys(tids)).map((k) => {
        const u = ENVS[k].u,
          f = (x: number) => (u === 'nr' ? `${x} NR` : fE(x)),
          rows: { n: string; d: EnvTotals; t?: boolean; l?: (typeof lines)[number] }[] = lines.map((l) => ({ n: l.path.join('/') + l.ids[0], d: env(l.ids, k), l }));
        const tot = env(tids, k),
          over = tot.prop > tot.dot;
        return (
          <section className="sec" key={k} aria-labelledby={'h-e-' + k}>
            <div className="sec-h">
              <h2 id={'h-e-' + k}>{ENVS[k].lib}</h2>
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
                <caption className="sr">{ENVS[k].lib}, par {head.toLowerCase()}</caption>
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
                  {(lines.length > 1 ? [...rows, { n: 'Total du périmètre', d: tot, t: true }] : rows).map((r) => {
                    const o = r.d.prop > r.d.dot;
                    return (
                      <tr key={r.n} className={r.t ? 'tot' : undefined}>
                        {r.t || !r.l ? (
                          <th scope="row">{r.n}</th>
                        ) : (
                          <td>
                            <LevelName row={r.l} />
                            {r.l.leaf && <span className="sub">{TEAM[r.l.ids[0]].mgr}</span>}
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
