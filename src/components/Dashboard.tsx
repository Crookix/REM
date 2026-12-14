import { fE, fP, frDec } from '../domain/format';
import { canRes, dash, env, ENVS } from '../state/model';
import { EnvCell, Gauge } from './Gauge';

const pc = (a: number, b: number) => (b ? fP((a / b) * 100) : '–');
const pc0 = (a: number, b: number) => (b ? Math.round((a / b) * 100) + ' %' : '–');

/** Lignes libellé / valeur d'un bloc. */
function Lines({ rows }: { rows: [string, string, string?][] }) {
  return (
    <dl className="dl">
      {rows.map(([l, v, sub]) => (
        <div key={l}>
          <dt>{l}</dt>
          <dd>
            {v}
            {sub && <span className="mut"> {sub}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Bloc d'enveloppe en euros : enveloppe, taux, consommé, restant et jauge. */
function EurBlock({ t, dot, taux, cons }: { t: string; dot: number; taux?: number; cons: number }) {
  const over = cons > dot;
  return (
    <div className="dsub">
      <h4>{t}</h4>
      <Lines
        rows={[
          ['Enveloppe', fE(dot), taux != null ? `(${fP(taux)})` : undefined],
          ['Consommé', fE(cons), `(${pc(cons, dot)})`],
          [over ? 'Dépassement' : 'Restant', fE(Math.abs(dot - cons))],
        ]}
      />
      <Gauge d={{ dot, prop: cons, val: 0 }} u="eur" sm />
    </div>
  );
}

/** Tableau de bord du périmètre : mesures salariales, rémunération variable, PVPA et égalité professionnelle. */
export function Dashboard({ ids }: { ids: string[] }) {
  const d = dash(ids),
    st = d.st,
    nrOver = st.consNR > st.dotNR;
  const eg = (f: number, h: number) => {
    const n = f + h;
    return (
      <div className="eg">
        <div className="eg-bar" role="img" aria-label={n ? `${pc(f, n)} de femmes, ${pc(h, n)} d’hommes` : 'Aucune donnée'}>
          <span className="eg-f" style={{ width: n ? (f / n) * 100 + '%' : '0' }} />
          <span className="eg-h" style={{ width: n ? (h / n) * 100 + '%' : '0' }} />
        </div>
        <div className="eg-l">
          <span>
            <i className="sw-f" />
            Femmes <b>{pc0(f, n)}</b> <span className="mut">({f})</span>
          </span>
          <span>
            <i className="sw-h" />
            Hommes <b>{pc0(h, n)}</b> <span className="mut">({h})</span>
          </span>
        </div>
      </div>
    );
  };
  return (
    <div className="dash">
      <section className="dcard wide" aria-labelledby="d-ms">
        <h3 id="d-ms">Mesures salariales</h3>
        <div className="dgrid">
          <div className="dsub">
            <h4>Statutaires</h4>
            <div className="dfig">
              {st.consNR} <small>sur {st.dotNR} NR</small>
            </div>
            <Lines
              rows={[
                ['Enveloppe', `≈ ${fE(st.dotEur)}`, `(${pc(st.dotEur, st.masse)})`],
                ['Consommé', fE(st.consEur), `(${pc(st.consEur, st.masse)})`],
                [nrOver ? 'Dépassement' : 'Restant', `${Math.abs(st.dotNR - st.consNR)} NR`],
              ]}
            />
            <Gauge d={{ dot: st.dotNR, prop: st.consNR, val: 0 }} u="nr" sm />
            <p className="note mt0">Mesures P1 ou sans priorité ; % de la masse des statutaires.</p>
          </div>
          {d.ns.n > 0 ? (
            <EurBlock t={`Non statutaires (${d.ns.n})`} dot={d.ns.dot} cons={d.ns.cons} />
          ) : (
            <div className="dsub">
              <h4>Non statutaires</h4>
              <p className="mut">Aucun salarié non statutaire dans ce périmètre.</p>
            </div>
          )}
          <div className="dsub">
            <h4>Masse salariale annuelle</h4>
            <div className="dfig">
              +{pc(d.masse.hausse, d.masse.tot)}
            </div>
            <Lines
              rows={[
                ['Hausse en année pleine', fE(d.masse.hausse)],
                ['Masse fixe actuelle', fE(d.masse.tot)],
                [ENVS.gl.lib, fE(d.masse.dot), `(${pc(d.masse.dot, d.masse.tot)})`],
              ]}
            />
          </div>
          {canRes() && (
            <div className="dsub rs">
              <EnvCell k="rs" ids={[]} />
              <p className="note mt0">
                {env([], 'rs').val} NR validé{env([], 'rs').val > 1 ? 's' : ''}.
              </p>
            </div>
          )}
        </div>
      </section>
      <section className="dcard" aria-labelledby="d-rvi">
        <h3 id="d-rvi">Rémunération variable individuelle</h3>
        <div className="dgrid">
          {d.rvi.map((r) => (
            <EurBlock key={r.k} t={r.lib} dot={r.dot} taux={r.taux} cons={r.cons} />
          ))}
        </div>
      </section>
      <section className="dcard" aria-labelledby="d-pv">
        <h3 id="d-pv">{ENVS.pe.lib}</h3>
        <EurBlock t="Enveloppe du périmètre" dot={d.pv.dot} taux={d.pv.taux} cons={d.pv.cons} />
      </section>
      <section className="dcard" aria-labelledby="d-jdd">
        <h3 id="d-jdd">JDD</h3>
        <div className="dsub">
          <h4>Salariés hors forfait jours</h4>
          {d.jdd.elig ? (
            <>
              <div className="dfig">
                {frDec(Math.round(d.jdd.jours * 100) / 100)} <small>jour{d.jdd.jours > 1 ? 's' : ''}</small>
              </div>
              <Lines
                rows={[
                  ['Montant', fE(d.jdd.eur)],
                  ['Bénéficiaires', `${d.jdd.ben} sur ${d.jdd.elig}`],
                ]}
              />
            </>
          ) : (
            <p className="mut">Aucun salarié hors forfait jours dans ce périmètre.</p>
          )}
        </div>
      </section>
      <section className="dcard" aria-labelledby="d-eg">
        <h3 id="d-eg">Égalité professionnelle</h3>
        <div className="dsub">
          <h4>Dans l’effectif</h4>
          {eg(d.eg.f, d.eg.h)}
        </div>
        <div className="dsub">
          <h4>Dans les avancements, P1 et sans priorité</h4>
          {eg(d.eg.bf, d.eg.bh)}
        </div>
      </section>
    </div>
  );
}
