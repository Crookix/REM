import { useState } from 'react';
import { CommitInput } from '../../components/CommitInput';
import { fE, fP, frDec, num } from '../../domain/format';
import type { EnvKey } from '../../domain/types';
import {
  camp,
  canEnv,
  canRes,
  dotOf,
  env,
  headsSt,
  masse,
  masseNS,
  nrCost,
  setEnvMode,
  setEnvParam,
  setEnvValue,
  splitNR,
  TEAMS,
} from '../../state/model';
import { emit, notify } from '../../state/ui';

const saved = () => {
  notify('Enveloppe enregistrée.', true);
  emit();
};
const fr2 = (x: number) => x.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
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

/** Enveloppe en euros (primes, reconnaissance) : montant par équipe ou % de la masse salariale. */
function EurSection({ k, ok }: { k: EnvKey; ok: boolean }) {
  const c = camp(),
    cf = c.cfg[k],
    ms = k === 'rc' ? masseNS : masse,
    MS = TEAMS.reduce((a, t) => a + ms(t.id), 0),
    tot = TEAMS.reduce((a, t) => a + dotOf(t.id, k), 0);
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
          <span className="mut" style={{ fontSize: 14 }}>
            Montants arrondis à la centaine d’euros.
          </span>
        </div>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Équipe</th>
              <th className="r">{k === 'rc' ? 'Masse non statutaire' : 'Masse salariale'}</th>
              <th className="r">Dotation</th>
              <th className="r">Part de la masse</th>
              <th className="r">Déjà proposé</th>
            </tr>
          </thead>
          <tbody>
            {TEAMS.map((t) => {
              const d = dotOf(t.id, k),
                pr = env([t.id], k).prop;
              return (
                <tr key={t.id}>
                  <td>{t.nom}</td>
                  <td className="r num">{fE(ms(t.id))}</td>
                  <td className="r">
                    {cf.mode === 'eur' ? (
                      <CommitInput
                        className="cell w"
                        id={`e-${k}-${t.id}`}
                        inputMode="numeric"
                        value={d}
                        aria-label={`Dotation ${c.lib[k]}, ${t.nom}`}
                        disabled={!ok}
                        onCommit={(v) => {
                          setEnvValue(k, t.id, num(v));
                          saved();
                        }}
                      />
                    ) : (
                      <span className="num">{fE(d)}</span>
                    )}
                  </td>
                  <td className="r num">{ms(t.id) ? fP((d / ms(t.id)) * 100) : '–'}</td>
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
                      TEAMS.map((t) => t.id),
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
      <p className="note">
        Cette réserve n’est visible que des RH et de la direction, qui l’attribuent depuis la fiche salarié. Elle ne
        compte ni dans l’enveloppe NR des équipes ni dans l’enveloppe globale.
      </p>
    </section>
  );
}

export function EnvAdmin() {
  const c = camp(),
    ok = canEnv() && c.statut !== 'cloturee',
    nr = c.cfg.nr,
    totNR = TEAMS.reduce((a, t) => a + dotOf(t.id, 'nr'), 0),
    H = TEAMS.reduce((a, t) => a + headsSt(t.id), 0);
  const [split, setSplit] = useState<string | null>(null);
  return (
    <>
      <p className="lede" style={{ marginBottom: 22 }}>
        Fixez la dotation de chaque équipe, en montant ou en pourcentage de sa masse salariale (fixe annuel brut issu de
        l’import). Les managers voient leurs enveloppes dès l’ouverture de la saisie.
      </p>
      <section>
        <div className="head" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>{c.lib.nr} (en NR)</h2>
          <Seg
            k="nr"
            ok={ok}
            opts={[
              ['u', 'Nombre par équipe'],
              ['ratio', 'NR par salarié'],
            ]}
          />
        </div>
        <div className="stline">
          {nr.mode === 'ratio' ? (
            <>
              <label
                className="field"
                htmlFor="e-nr-ratio"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
              >
                NR attribués par salarié{' '}
                <CommitInput
                  className="cell pct"
                  id="e-nr-ratio"
                  inputMode="decimal"
                  value={frDec(nr.ratio || 0)}
                  disabled={!ok}
                  onCommit={(v) => {
                    setEnvParam('nr', 'ratio', num(v));
                    saved();
                  }}
                />
              </label>
              <span className="mut" style={{ fontSize: 14 }}>
                Arrondi au NR le plus proche pour chaque équipe.
              </span>
            </>
          ) : (
            <>
              <label className="field" htmlFor="nrtot" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                Répartir un total de{' '}
                <input
                  className="cell"
                  id="nrtot"
                  inputMode="numeric"
                  value={split ?? String(totNR)}
                  disabled={!ok}
                  onChange={(e) => setSplit(e.target.value)}
                />{' '}
                NR
              </label>
              <button
                className="btn sm"
                disabled={!ok}
                onClick={() => {
                  const tot = Math.max(0, Math.round(num(split ?? totNR)));
                  if (!tot) {
                    notify('Indiquez un nombre total de NR à répartir.');
                    return;
                  }
                  splitNR(tot);
                  setSplit(null);
                  notify(`${tot} NR répartis au prorata de l’effectif.`, true);
                }}
              >
                Répartir au prorata de l’effectif
              </button>
            </>
          )}
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Équipe</th>
                <th className="r">Statutaires</th>
                <th className="r">Dotation NR</th>
                <th className="r">NR par salarié</th>
                <th className="r">Déjà proposé</th>
              </tr>
            </thead>
            <tbody>
              {TEAMS.map((t) => {
                const d = dotOf(t.id, 'nr'),
                  pr = env([t.id], 'nr').prop;
                return (
                  <tr key={t.id}>
                    <td>{t.nom}</td>
                    <td className="r num">{headsSt(t.id)}</td>
                    <td className="r">
                      {nr.mode === 'u' ? (
                        <CommitInput
                          className="cell"
                          id={`e-nr-${t.id}`}
                          inputMode="numeric"
                          value={d}
                          aria-label={`Dotation NR, ${t.nom}`}
                          disabled={!ok}
                          onCommit={(v) => {
                            setEnvValue('nr', t.id, num(v));
                            saved();
                          }}
                        />
                      ) : (
                        <span className="num">{d}</span>
                      )}
                    </td>
                    <td className="r num">{fr2(d / (headsSt(t.id) || 1))}</td>
                    <td className="r num" style={over(pr, d)}>
                      {pr}
                    </td>
                  </tr>
                );
              })}
              <tr>
                <td>
                  <b>Total</b>
                </td>
                <td className="r num">
                  <b>{H}</b>
                </td>
                <td className="r num">
                  <b>{totNR}</b>
                </td>
                <td className="r num">
                  <b>{fr2(totNR / H)}</b>
                </td>
                <td className="r num">
                  <b>
                    {
                      env(
                        TEAMS.map((t) => t.id),
                        'nr',
                      ).prop
                    }
                  </b>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <EurSection k="pp" ok={ok} />
      <EurSection k="pe" ok={ok} />
      <EurSection k="rc" ok={ok} />
      <EurSection k="gl" ok={ok} />
      {canRes() && <ReserveSection ok={ok} />}
      <p className="note">
        L’enveloppe globale se compare au coût en année pleine des NR et GF proposés (grille IEG) et des augmentations
        des non statutaires. Elle ne remplace pas les deux enveloppes : elle les additionne en masse salariale.
      </p>
      <p className="note">
        Coût indicatif d’un NR : environ {fE(nrCost())} brut annuel (13 mois) avec la grille IEG 2027, soit{' '}
        {fE(totNR * nrCost())} en année pleine pour l’enveloppe totale.
      </p>
    </>
  );
}
