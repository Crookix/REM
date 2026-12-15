import { fE, fP, frDec } from "../domain/format";
import { canRes, dash, env, ENVS } from "../state/model";
import { EnvCell, Gauge } from "./Gauge";
import { Icon } from "./Icon";

const pc = (a: number, b: number) => (b ? fP((a / b) * 100) : "–");
const pc0 = (a: number, b: number) =>
  b ? Math.round((a / b) * 100) + " %" : "–";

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
function EurBlock({
  t,
  dot,
  taux,
  cons,
}: {
  t: string;
  dot: number;
  taux?: number;
  cons: number;
}) {
  const over = cons > dot;
  return (
    <div className="dsub">
      <h4>{t}</h4>
      <Lines
        rows={[
          ["Enveloppe", fE(dot), taux != null ? `(${fP(taux)})` : undefined],
          ["Consommé", fE(cons), `(${pc(cons, dot)})`],
          [over ? "Dépassement" : "Restant", fE(Math.abs(dot - cons))],
        ]}
      />
      <Gauge d={{ dot, prop: cons, val: 0 }} u="eur" sm />
    </div>
  );
}

/** Anneau d'avancement : la part consommée de l'enveloppe, qui passe en orange au-delà. */
function Ring({ v, max }: { v: number; max: number }) {
  const r = 22,
    c = 2 * Math.PI * r,
    ratio = max > 0 ? v / max : v > 0 ? 1 : 0,
    over = ratio > 1;
  return (
    <svg
      className={"ring" + (over ? " over" : "")}
      viewBox="0 0 56 56"
      aria-hidden="true"
    >
      <circle className="ring-t" cx="28" cy="28" r={r} />
      <circle
        className="ring-v"
        cx="28"
        cy="28"
        r={r}
        strokeDasharray={`${Math.min(ratio, 1) * c} ${c}`}
        transform="rotate(-90 28 28)"
      />
      <text x="28" y="32.5" textAnchor="middle">
        {max > 0 ? Math.round(ratio * 100) + " %" : "–"}
      </text>
    </svg>
  );
}

/** Une carte chiffrée : le chiffre en grand, ce qu'il reste à dire en dessous, et l'avancement en anneau. */
export function Kpi({
  id,
  ic,
  label,
  value,
  unit,
  sub,
  over,
  ring,
  main,
}: {
  id: string;
  ic: "saisie" | "bilan" | "enveloppes" | "user" | "check" | "validation";
  label: string;
  value: string | number;
  unit?: string;
  sub: string;
  over?: boolean;
  ring: [number, number];
  main?: boolean;
}) {
  return (
    <article className={"kpi" + (main ? " k-main" : "")} aria-labelledby={id}>
      <div className="kpi-h">
        <span className="kpi-ic" aria-hidden="true">
          <Icon n={ic} s={18} />
        </span>
        <h3 id={id}>{label}</h3>
      </div>
      <div className="kpi-v">
        {value} {unit && <small>{unit}</small>}
      </div>
      <p className={"kpi-s" + (over ? " over" : "")}>{sub}</p>
      <Ring v={ring[0]} max={ring[1]} />
    </article>
  );
}

/** Quatre chiffres à lire d'un coup d'œil, au-dessus du détail. */
function Kpis({ d }: { d: ReturnType<typeof dash> }) {
  const st = d.st;
  const nrOver = st.consNR > st.dotNR;
  const pDot = d.rvi.reduce((n, r) => n + r.dot, 0) + d.pv.dot,
    pCons = d.rvi.reduce((n, r) => n + r.cons, 0) + d.pv.cons;
  return (
    <div className="kpis">
      <Kpi
        main
        id="k-nr"
        ic="saisie"
        label="NR des statutaires"
        value={st.consNR}
        unit={`sur ${st.dotNR} NR`}
        sub={
          nrOver
            ? `Dépassement de ${st.consNR - st.dotNR} NR`
            : `${st.dotNR - st.consNR} NR restants`
        }
        over={nrOver}
        ring={[st.consNR, st.dotNR]}
      />
      <Kpi
        id="k-ms"
        ic="bilan"
        label="Hausse de la masse salariale"
        value={"+" + pc(d.masse.hausse, d.masse.tot)}
        sub={`${fE(d.masse.hausse)} sur ${fE(d.masse.dot)}`}
        ring={[d.masse.hausse, d.masse.dot]}
      />
      <Kpi
        id="k-pr"
        ic="enveloppes"
        label="Primes attribuées"
        value={fE(pCons)}
        sub={
          pCons > pDot
            ? `Dépassement de ${fE(pCons - pDot)}`
            : `${fE(pDot - pCons)} restants sur ${fE(pDot)}`
        }
        over={pCons > pDot}
        ring={[pCons, pDot]}
      />
      <Kpi
        id="k-ns"
        ic="user"
        label="Non statutaires"
        value={d.ns.n ? fE(d.ns.cons) : "–"}
        sub={
          d.ns.n
            ? `${d.ns.n} salarié${d.ns.n > 1 ? "s" : ""}, enveloppe de ${fE(d.ns.dot)}`
            : "Aucun dans ce périmètre"
        }
        over={d.ns.cons > d.ns.dot}
        ring={[d.ns.cons, d.ns.dot]}
      />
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
        <div
          className="eg-bar"
          role="img"
          aria-label={
            n ? `${pc(f, n)} de femmes, ${pc(h, n)} d’hommes` : "Aucune donnée"
          }
        >
          <span
            className="eg-f"
            style={{ width: n ? (f / n) * 100 + "%" : "0" }}
          />
          <span
            className="eg-h"
            style={{ width: n ? (h / n) * 100 + "%" : "0" }}
          />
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
    <>
      <Kpis d={d} />
      <div className="dash">
        <section className="dcard wide" aria-labelledby="d-ms">
          <h3 id="d-ms">Mesures salariales</h3>
          <div className="dgrid">
            <div className="dsub">
              <h4>Statutaires</h4>
              <Lines
                rows={[
                  [
                    "Enveloppe",
                    `≈ ${fE(st.dotEur)}`,
                    `(${pc(st.dotEur, st.masse)})`,
                  ],
                  ["Consommé", fE(st.consEur), `(${pc(st.consEur, st.masse)})`],
                  [
                    nrOver ? "Dépassement" : "Restant",
                    `${Math.abs(st.dotNR - st.consNR)} NR`,
                  ],
                ]}
              />
              <Gauge d={{ dot: st.dotNR, prop: st.consNR, val: 0 }} u="nr" sm />
            </div>
            {d.ns.n > 0 ? (
              <EurBlock
                t={`Non statutaires (${d.ns.n})`}
                dot={d.ns.dot}
                cons={d.ns.cons}
              />
            ) : (
              <div className="dsub">
                <h4>Non statutaires</h4>
                <p className="mut">
                  Aucun salarié non statutaire dans ce périmètre.
                </p>
              </div>
            )}
            <div className="dsub">
              <h4>Masse salariale annuelle</h4>
              <Lines
                rows={[
                  ["Hausse en année pleine", fE(d.masse.hausse)],
                  ["Masse fixe actuelle", fE(d.masse.tot)],
                  [
                    ENVS.gl.lib,
                    fE(d.masse.dot),
                    `(${pc(d.masse.dot, d.masse.tot)})`,
                  ],
                ]}
              />
            </div>
            {canRes() && (
              <div className="dsub rs">
                <EnvCell k="rs" ids={[]} />
                <p className="note mt0">
                  {env([], "rs").val} NR validé
                  {env([], "rs").val > 1 ? "s" : ""}.
                </p>
              </div>
            )}
          </div>
        </section>
        <section className="dcard" aria-labelledby="d-rvi">
          <h3 id="d-rvi">Rémunération variable individuelle</h3>
          <div className="dgrid">
            {d.rvi.map((r) => (
              <EurBlock
                key={r.k}
                t={r.lib}
                dot={r.dot}
                taux={r.taux}
                cons={r.cons}
              />
            ))}
          </div>
        </section>
        <section className="dcard" aria-labelledby="d-pv">
          <h3 id="d-pv">{ENVS.pe.lib}</h3>
          <EurBlock
            t="Enveloppe du périmètre"
            dot={d.pv.dot}
            taux={d.pv.taux}
            cons={d.pv.cons}
          />
        </section>
        <section className="dcard" aria-labelledby="d-jdd">
          <h3 id="d-jdd">JDD</h3>
          <div className="dsub">
            <h4>Salariés hors forfait jours</h4>
            {d.jdd.elig ? (
              <>
                <div className="dfig">
                  {frDec(Math.round(d.jdd.jours * 100) / 100)}{" "}
                  <small>jour{d.jdd.jours > 1 ? "s" : ""}</small>
                </div>
                <Lines
                  rows={[
                    ["Montant", fE(d.jdd.eur)],
                    ["Bénéficiaires", `${d.jdd.ben} sur ${d.jdd.elig}`],
                  ]}
                />
              </>
            ) : (
              <p className="mut">
                Aucun salarié hors forfait jours dans ce périmètre.
              </p>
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
    </>
  );
}
