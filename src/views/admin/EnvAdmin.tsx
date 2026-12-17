import { NRAllocation } from './NRAllocation';
import { PrimeSplit } from './PrimeSplit';
import { CommitInput } from '../../components/CommitInput';
import { HomePath, LevelName, levelHead, levelRows } from '../../components/ScopePicker';
import { fE, fP, frDec, num } from '../../domain/format';
import type { EnvKey } from '../../domain/types';
import {
  camp,
  canEnv,
  canRes,
  dotOf,
  env,
  masse,
  masseNS,
  nrCost,
  setEnvMode,
  setEnvParam,
  setEnvValue,
  TEAMS, isDum, user, scopeTeams, selectedPath,
} from '../../state/model';
import { emit, notify } from '../../state/ui';

const saved = () => {
  notify('Enveloppe enregistrée.', true);
  emit();
};
const over = (pr: number, d: number) => (pr > d ? { color: 'var(--org-ink)', fontWeight: 600 } : undefined);

function Seg({ k, opts, ok }: { k: EnvKey; opts: [string, string][]; ok: boolean }) {
  const c = camp();
  return (
    <div className="seg" role="group" aria-label="Mode de calcul">
      {opts.map(([m, l]) => (
        <button
          key={m}
          aria-pressed={c.cfg[k].mode === m}
          disabled={!ok}
          onClick={() => {
            setEnvMode(k, m);
            emit();
          }}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

/** Enveloppe en euros (primes, reconnaissance) : montant par équipe ou % de la masse salariale.
 *  Une ligne par direction ; on descend niveau par niveau jusqu'aux équipes, où se saisit le montant. */
function EurSection({ k, ok }: { k: EnvKey; ok: boolean }) {
  const c = camp(),
    cf = c.cfg[k],
    ms = k === 'rc' ? masseNS : masse,
    scope = new Set(scopeTeams()),
    teams = TEAMS.filter(t => scope.has(t.id)),
    MS = teams.reduce((a, t) => a + ms(t.id), 0),
    tot = teams.reduce((a, t) => a + dotOf(t.id, k), 0),
    lines = levelRows(teams.map((t) => t.id)),
    sum = (ids: string[], f: (id: string) => number) => ids.reduce((a, id) => a + f(id), 0);
  if (k === 'rc' && !MS) return null;
  return (
    <section className="sec">
      <div className="head" style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>{c.lib[k]}</h2>
        <Seg
          k={k}
          ok={ok}
          opts={[
            ['eur', 'Montant par équipe'],
            ['pct', '% de la masse salariale'],
          ]}
        />
      </div>
      {cf.mode === 'pct' && (
        <div className="stline">
          <label
            className="field"
            htmlFor={`e-${k}-pct`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
          >
            Pourcentage appliqué à chaque équipe{' '}
            <CommitInput
              className="cell pct"
              id={`e-${k}-pct`}
              inputMode="decimal"
              value={frDec(cf.pct || 0)}
              disabled={!ok}
              onCommit={(v) => {
                setEnvParam(k, 'pct', num(v));
                saved();
              }}
            />{' '}
            %
          </label>
        </div>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>{levelHead(teams.map((t) => t.id))}</th>
              <th className="r">{k === 'rc' ? 'Masse non statutaire' : 'Masse salariale'}</th>
              <th className="r">Dotation</th>
              <th className="r">Part de la masse</th>
              <th className="r">Déjà proposé</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => {
              const id = l.ids[0],
                m = sum(l.ids, ms),
                d = sum(l.ids, (x) => dotOf(x, k)),
                pr = env(l.ids, k).prop;
              return (
                <tr key={l.path.join('/') + id}>
                  <td>
                    <LevelName row={l} />
                  </td>
                  <td className="r num">{fE(m)}</td>
                  <td className="r">
                    {l.leaf && cf.mode === 'eur' ? (
                      <CommitInput
                        className="cell w"
                        id={`e-${k}-${id}`}
                        inputMode="numeric"
                        value={d}
                        aria-label={`Dotation ${c.lib[k]}, ${l.name}`}
                        disabled={!ok}
                        onCommit={(v) => {
                          setEnvValue(k, id, num(v));
                          saved();
                        }}
                      />
                    ) : (
                      <span className="num">{fE(d)}</span>
                    )}
                  </td>
                  <td className="r num">{m ? fP((d / m) * 100) : '–'}</td>
                  <td className="r num" style={over(pr, d)}>
                    {fE(pr)}
                  </td>
                </tr>
              );
            })}
            <tr>
              <td>
                <b>Total</b>
              </td>
              <td className="r num">
                <b>{fE(MS)}</b>
              </td>
              <td className="r num">
                <b>{fE(tot)}</b>
              </td>
              <td className="r num">
                <b>{fP((tot / MS) * 100)}</b>
              </td>
              <td className="r num">
                <b>
                  {fE(
                    env(
                      teams.map((t) => t.id),
                      k,
                    ).prop,
                  )}
                </b>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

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
  if (isDum(user()))
    return (
      <>
        <NRAllocation />
        {(['pp', 'pe', 'rc', 'gl'] as EnvKey[]).map((k) => <PrimeSplit key={k} k={k} />)}
      </>
    );
  return (
    <>
      <NRAllocation />
      {(scopeTeams().length > 1 || selectedPath().length > 0) && <HomePath />}
      <EurSection k="pp" ok={ok} />
      <EurSection k="pe" ok={ok} />
      <EurSection k="rc" ok={ok} />
      <EurSection k="gl" ok={ok} />
      {canRes() && <ReserveSection ok={ok} />}
      <p className="note">Dotation NR en année pleine · {fE(scopeTeams().reduce((a, t) => a + dotOf(t, "nr"), 0) * nrCost())}</p>
    </>
  );
}
