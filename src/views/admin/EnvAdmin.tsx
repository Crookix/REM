import { Repartition } from './Repartition';
import { CommitInput } from '../../components/CommitInput';
import { fE, num } from '../../domain/format';
import { camp, canEnv, canRes, dotOf, env, isDum, nrCost, REP_KEYS, setEnvValue, TEAMS, user } from '../../state/model';
import { emit, notify } from '../../state/ui';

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

export function EnvAdmin() {
  const c = camp(),
    ok = canEnv() && !isDum(user()) && c.statut !== 'cloturee';
  return (
    <>
      {REP_KEYS.map((k) => <Repartition key={k} k={k} />)}
      {!isDum(user()) && canRes() && <ReserveSection ok={ok} />}
      <p className="note">Dotation NR en année pleine · {fE(TEAMS.reduce((a, t) => a + dotOf(t.id, 'nr'), 0) * nrCost())}</p>
    </>
  );
}
