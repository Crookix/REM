import { Fragment } from 'react';
import { Repartition } from './Repartition';
import { CommitInput } from '../../components/CommitInput';
import { fE, frDec, num } from '../../domain/format';
import { camp, canEnv, canRes, dotOf, env, ENVS, isDum, nrCost, REP_KEYS, rviParts, rviTaux, setEnvValue, TEAMS, user } from '../../state/model';
import { emit, goAdmin, notify } from '../../state/ui';

const saved = () => {
  notify('Enveloppe enregistrée.', true);
  emit();
};

/** Réserve CODIR et NR stratégiques : une dotation en NR pour toute l'unité, vue des RH et de la direction seulement. */
function ReserveSection({ ok }: { ok: boolean }) {
  const c = camp(),
    d = env([], 'rs');
  return (
    <section className="sec">
      <div className="head" style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>{c.lib.rs} (en NR)</h2>
      </div>
      <div className="stline">
        <label className="field" htmlFor="e-rs" style={{ maxWidth: 260 }}>
          Dotation de l’unité (NR)
          <CommitInput
            id="e-rs"
            inputMode="numeric"
            value={+c.cfg.rs.v['*'] || 0}
            disabled={!ok}
            onCommit={(v) => {
              setEnvValue('rs', '*', Math.round(num(v)));
              saved();
            }}
          />
        </label>
        <span>
          {d.prop} NR attribués, dont {d.val} validés. Coût indicatif : {fE(d.prop * nrCost())} en année pleine.
        </span>
      </div>
    </section>
  );
}

/** RVI : la somme des primes (RPC, RPEM…), chacune à son taux réglé par les RH (RG-149). Lecture seule ici. */
function RviSection() {
  const ids = TEAMS.map((t) => t.id),
    parts = rviParts(ids).filter((p) => p.d),
    tot = env(ids, 'pp');
  if (!parts.length) return null;
  return (
    <section className="sec" aria-labelledby="h-rvi-env">
      <div className="sec-h">
        <h2 id="h-rvi-env">{ENVS.pp.lib}</h2>
        <p>{fE(tot.dot)}</p>
      </div>
      <div className="scroll">
        <table className="etab">
          <thead>
            <tr>
              <th>Prime</th>
              <th className="r">Taux (%)</th>
              <th className="r">Masse RVI</th>
              <th className="r">Dotation</th>
            </tr>
          </thead>
          <tbody>
            {parts.map((p) => (
              <tr key={p.d}>
                <td>{p.lib}</td>
                <td className="r num">{frDec(p.masse > 0 ? Math.round((p.dot / p.masse) * 1000) / 10 : rviTaux(p.d))}</td>
                <td className="r num">{fE(p.masse)}</td>
                <td className="r num">{fE(p.dot)}</td>
              </tr>
            ))}
            <tr className="tot">
              <th scope="row">{ENVS.pp.lib}</th>
              <td />
              <td className="r num">{fE(parts.reduce((a, p) => a + p.masse, 0))}</td>
              <td className="r num">{fE(tot.dot)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <button type="button" className="btn quiet sm" style={{ marginTop: 8 }} onClick={() => goAdmin('profils')}>
        Régler les taux des primes
      </button>
    </section>
  );
}

export function EnvAdmin() {
  const c = camp(),
    ok = canEnv() && !isDum(user()) && c.statut !== 'cloturee';
  return (
    <>
      {REP_KEYS.map((k) => (
        <Fragment key={k}>
          <Repartition k={k} />
          {k === 'nr' && !isDum(user()) && <RviSection />}
        </Fragment>
      ))}
      {!isDum(user()) && canRes() && <ReserveSection ok={ok} />}
      <p className="note">Dotation NR en année pleine · {fE(TEAMS.reduce((a, t) => a + dotOf(t.id, 'nr'), 0) * nrCost())}</p>
    </>
  );
}
