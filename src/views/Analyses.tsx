import { useState } from 'react';
import { fE, fP, frDec } from '../domain/format';
import { libPrime } from '../domain/referentiel';
import type { Employee } from '../domain/types';
import {
  benefParNR,
  boitesRvi,
  dispositifsDe,
  freqNR3,
  jddPlageSexe,
  NR_COLS,
  PLAGE_COLS,
  promotion,
  rviPlageSexe,
  tranchesRvi,
  type Boite,
  type LigneSexe,
} from '../state/analyses';
import { Y } from '../state/model';

/** Analyses de l'outil Excel (onglet « Analyses ») sur le périmètre affiché (spec 005, B6, RG-158). */
export function Analyses({ emps }: { emps: Employee[] }) {
  if (!emps.length) return null;
  return (
    <>
      <FreqNR emps={emps} />
      <div className="cols ana-cols">
        <Promotions emps={emps} />
        <BenefNR emps={emps} />
      </div>
      <Rvi emps={emps} />
      <Jdd emps={emps} />
    </>
  );
}

const dec = (n: number | null, d = 2) => (n == null ? '–' : frDec(Math.round(n * 10 ** d) / 10 ** d));
const pct = (n: number | null) => (n == null ? '–' : fP(n));

function FreqNR({ emps }: { emps: Employee[] }) {
  const f = freqNR3(emps),
    y = Y(),
    mx = Math.max(1, ...f.rows.map((r) => r.n)),
    // lignes au-delà du dernier nombre de NR atteint retirées (au moins jusqu'à 3 NR)
    der = Math.max(3, ...f.rows.filter((r) => r.n).map((r) => r.nr));
  if (!f.total) return null;
  return (
    <section className="sec ana" data-ana="freq">
      <h2>
        Fréquence des NR sur 3 ans ({y - 2} à {y})
      </h2>
      {f.rows.filter((r) => r.nr <= der).map((r) => (
        <div className="hb" key={r.nr}>
          <span>{r.lib}</span>
          <div className="tr2" data-tip={`${r.lib} sur 3 ans : ${r.n} salarié${r.n > 1 ? 's' : ''}, ${fP(Math.round(r.pct * 10) / 10)}`}>
            <div className="full" style={{ width: (r.n / mx) * 100 + '%' }} />
          </div>
          <span className="num">
            {r.n} <span className="mut">({fP(Math.round(r.pct * 10) / 10)})</span>
          </span>
        </div>
      ))}
      <p className="note">
        {f.total} salarié{f.total > 1 ? 's' : ''} de la population de référence
        {f.sansCode ? `, dont ${f.sansCode} sans code DATA (NR des années précédentes inconnus)` : ''}.
      </p>
    </section>
  );
}

function Promotions({ emps }: { emps: Employee[] }) {
  const l = promotion(emps);
  if (!l[l.length - 1].eff) return null;
  return (
    <section data-ana="promo">
      <h2>Taux de promotion {Y()}</h2>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Collège</th>
              <th className="r">Changements de GF</th>
              <th className="r">Effectif de référence</th>
              <th className="r">Taux</th>
            </tr>
          </thead>
          <tbody>
            {l.map((r) => (
              <tr key={r.k} className={r.k === 'tous' ? 'tot' : undefined}>
                <td>{r.lib}</td>
                <td className="r num">{r.gf}</td>
                <td className="r num">{r.eff}</td>
                <td className="r num">{fP(Math.round(r.taux * 10) / 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function BenefNR({ emps }: { emps: Employee[] }) {
  const l = benefParNR(emps);
  if (!emps.some((e) => !e.ns)) return null;
  return (
    <section data-ana="bnr">
      <h2>Bénéficiaires par nombre de NR</h2>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Collège</th>
              {NR_COLS.map((c) => (
                <th className="r" key={c}>
                  {c}
                </th>
              ))}
              <th className="r">Total</th>
            </tr>
          </thead>
          <tbody>
            {l.map((r) => (
              <tr key={r.k} className={r.k === 'tous' ? 'tot' : undefined}>
                <td>{r.lib}</td>
                {r.n.map((n, i) => (
                  <td className="r num" key={i}>
                    {n}
                  </td>
                ))}
                <td className="r num">{r.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Rvi({ emps }: { emps: Employee[] }) {
  const ds = dispositifsDe(emps),
    [d0, setD] = useState(''),
    d = ds.includes(d0) ? d0 : ds[0];
  if (!d) return null;
  const tr = tranchesRvi(emps, d),
    bx = boitesRvi(emps, d),
    st = rviPlageSexe(emps, d),
    cols = PLAGE_COLS.filter((c) => tr.ben[c.k]);
  return (
    <section className="sec ana" data-ana="rvi">
      <div className="ana-head">
        <h2>RVI par plage M3E</h2>
        {ds.length > 1 && (
          <label>
            Dispositif
            <select value={d} onChange={(e) => setD(e.target.value)}>
              {ds.map((x) => (
                <option key={x} value={x}>
                  {libPrime(x)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {!tr.total ? (
        <p role="status" className="note">
          Aucune {libPrime(d)} attribuée pour l’instant.
        </p>
      ) : (
        <>
          <h3>Dispersion des montants</h3>
          <Boites l={bx.filter((b) => b.n)} />
          <h3>Taux attribués par tranche</h3>
          <div className="scroll">
            <table className="ana-t">
              <thead>
                <tr>
                  <th>Taux de {libPrime(d)}</th>
                  <th className="r">Salariés</th>
                  {cols.map((c) => (
                    <th className="r" key={c.k}>
                      {c.l}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tr.rows
                  .filter((r) => r.n)
                  .map((r) => (
                    <tr key={r.l}>
                      <td>{r.l}</td>
                      <td className="r num">{r.n}</td>
                      {cols.map((c) => (
                        <td className="r num" key={c.k}>
                          {r.pct[c.k] ? fP(Math.round(r.pct[c.k]! * 10) / 10) : ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                <tr className="tot">
                  <td>Total</td>
                  <td className="r num">{tr.total}</td>
                  {cols.map((c) => (
                    <td className="r num" key={c.k}>
                      {tr.ben[c.k]}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
      <h3>Taux par plage et par sexe</h3>
      <TableSexe
        l={st}
        cols={['Taux mini', 'Taux moyen', 'Taux maxi', 'Écart-type']}
        cells={(r) => [pct(r.min && Math.round(r.min * 100) / 100), pct(r.moy && Math.round(r.moy * 100) / 100), pct(r.max && Math.round(r.max * 100) / 100), dec(r.autre)]}
      />
    </section>
  );
}

function Jdd({ emps }: { emps: Employee[] }) {
  const l = jddPlageSexe(emps);
  if (!l.length || !l[l.length - 1].elig) return null;
  return (
    <section className="sec ana" data-ana="jdd">
      <h2>JDD par plage M3E et par sexe</h2>
      <TableSexe
        l={l}
        cols={['Jours mini', 'Jours moyen', 'Jours maxi', 'Coût global', 'Coût moyen par éligible']}
        cells={(r) => [dec(r.min, 1), dec(r.moy, 1), dec(r.max, 1), fE(r.autre || 0), r.autre2 == null ? '–' : fE(r.autre2)]}
      />
    </section>
  );
}

function TableSexe({ l, cols, cells }: { l: LigneSexe[]; cols: string[]; cells: (r: LigneSexe) => string[] }) {
  // lignes Féminin et Masculin sans éligible retirées ; la ligne Total de chaque plage reste
  const rows = l.filter((r) => r.elig || r.sexe === 'Total');
  return (
    <div className="scroll">
      <table className="ana-t">
        <thead>
          <tr>
            <th>Plage M3E</th>
            <th>Sexe</th>
            <th className="r">Éligibles</th>
            <th className="r">Bénéficiaires</th>
            {cols.map((c) => (
              <th className="r" key={c}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.plage + r.sexe} className={r.sexe === 'Total' ? 'tot' : undefined}>
              <td>{i === 0 || rows[i - 1].plage !== r.plage ? r.plage : ''}</td>
              <td>{r.sexe}</td>
              <td className="r num">{r.elig}</td>
              <td className="r num">{r.ben}</td>
              {cells(r).map((c, j) => (
                <td className="r num" key={j}>
                  {r.ben || j >= 3 ? c : '–'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Boîtes à moustaches de Tukey : minimum, 1er quartile, médiane, 3e quartile et maximum, une ligne par plage. */
function Boites({ l }: { l: Boite[] }) {
  const lo = Math.min(...l.map((b) => b.min)),
    hi = Math.max(...l.map((b) => b.max)),
    pad = (hi - lo) * 0.04 || 1,
    W = 300,
    x = (v: number) => ((v - lo + pad) / (hi - lo + 2 * pad)) * W;
  return (
    <figure className="ana-box">
      {l.map((b) => (
        <div className="hb" key={b.k}>
          <span>
            {b.l} <span className="mut">({b.n})</span>
          </span>
          <svg
            viewBox={`0 0 ${W} 22`}
            width="100%"
            height="22"
            role="img"
            aria-label={`${b.l} : minimum ${fE(b.min)}, 1er quartile ${fE(b.q1)}, médiane ${fE(b.med)}, 3e quartile ${fE(b.q3)}, maximum ${fE(b.max)}, moyenne ${fE(b.moy)}`}
          >
            <line x1={x(b.min)} x2={x(b.max)} y1={11} y2={11} stroke="var(--edge)" strokeWidth={2} />
            <line x1={x(b.min)} x2={x(b.min)} y1={5} y2={17} stroke="var(--edge)" strokeWidth={2} />
            <line x1={x(b.max)} x2={x(b.max)} y1={5} y2={17} stroke="var(--edge)" strokeWidth={2} />
            <rect x={x(b.q1)} y={3} width={Math.max(1, x(b.q3) - x(b.q1))} height={16} rx={3} fill="var(--blue-w)" stroke="var(--prop)" />
            <line x1={x(b.med)} x2={x(b.med)} y1={3} y2={19} stroke="var(--act)" strokeWidth={2} />
          </svg>
          <span className="num" data-tip={`Moyenne ${fE(b.moy)}`}>
            {fE(b.med)}
          </span>
        </div>
      ))}
      <figcaption className="gleg">
        <span>
          <i className="sw-p" />
          Du 1er au 3e quartile
        </span>
        <span>
          <i className="sw-g" />
          Du minimum au maximum
        </span>
        <span>
          <i className="sw-n" />
          Médiane
        </span>
      </figcaption>
    </figure>
  );
}
