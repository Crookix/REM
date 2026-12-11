import { Gauge, Legend } from '../components/Gauge';
import { fE } from '../domain/format';
import type { EnvTotals } from '../domain/types';
import type { EnvKey } from '../domain/types';
import { env, envKeys, ENVS, scopeTeams, TEAM } from '../state/model';

export function Enveloppes() {
  const tids = scopeTeams();
  return (
    <>
      <div className="head">
        <div>
          <h1>Suivi des enveloppes</h1>
          <p className="lede">
            Dotation, propositions et mesures validées par dispositif. Le total proposé inclut les mesures déjà validées
            : une mesure n’est jamais comptée deux fois.
          </p>
        </div>
      </div>
      {(['gl'] as EnvKey[]).concat(envKeys(tids)).map((k) => {
        const u = ENVS[k].u,
          f = (x: number) => (u === 'nr' ? x : fE(x)),
          rows: { n: string; d: EnvTotals; t?: boolean }[] = tids.map((id) => ({ n: TEAM[id].nom, d: env([id], k) }));
        const tot = env(tids, k);
        return (
          <section className="sec" key={k}>
            <h2>
              {ENVS[k].lib}
              {u === 'nr' ? ' (en unités)' : ''}
            </h2>
            <div className="erow h">
              <span>Équipe</span>
              <span>Consommation</span>
              <span className="r">Dotation</span>
              <span className="r">Proposé</span>
              <span className="r">Dont validé</span>
              <span className="r">Solde</span>
            </div>
            {(tids.length > 1 ? [...rows, { n: 'Total du périmètre', d: tot, t: true }] : rows).map((r) => (
              <div className={'erow' + (r.t ? ' tot' : '')} key={r.n}>
                <span>{r.n}</span>
                <Gauge d={r.d} u={u} sm />
                <span className="r" data-l="Dotation">
                  {f(r.d.dot)}
                </span>
                <span className="r" data-l="Proposé">
                  {f(r.d.prop)}
                </span>
                <span className="r" data-l="Dont validé">
                  {f(r.d.val)}
                </span>
                <span
                  className="r"
                  data-l="Solde"
                  style={r.d.prop > r.d.dot ? { color: 'var(--org-ink)', fontWeight: 600 } : undefined}
                >
                  {r.d.prop > r.d.dot ? '−' + f(r.d.prop - r.d.dot) : f(r.d.dot - r.d.prop)}
                </span>
              </div>
            ))}
            <Legend />
          </section>
        );
      })}
    </>
  );
}
