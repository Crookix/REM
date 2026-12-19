import { useState } from 'react';
import { fD, fE, fP } from '../domain/format';
import { HomePath, LevelName, levelHead, levelRows } from '../components/ScopePicker';
import { selectedPath, TYPES, S, bilanData, masseProj, parTranche, snb, snbEffet, scopeEmps, scopeTeams, voitMotifs, Y } from '../state/model';
import { bilanLabel, openFiche } from '../state/ui';
import { Analyses } from './Analyses';

export function Bilan() {
  return <Report key={S.user + '/' + S.cur} />;
}

const statuses: Record<string,string> = { brouillon: 'Brouillon', transmise: 'En validation', validee: 'Validée', renvoyee: 'À corriger' };

function Report() {
  const team = '';
  const [type,setType] = useState('');
  const [status,setStatus] = useState('');
  const filter = {team,type,status};
  const tids = scopeTeams();
  const employees = scopeEmps().sort((a,b) => a.nom.localeCompare(b.nom));
  const b = bilanData('prop', filter);
  // une ligne par direction, puis par niveau en dépliant (sommes des équipes de la ligne)
  const head = levelHead(tids);
  const lines = levelRows(tids).map((l) => {
    const ts = l.ids.map((id) => b.teams[id]);
    const sum = (f: (t: (typeof ts)[number]) => number) => ts.reduce((a, t) => a + f(t), 0);
    return {
      ...l,
      yr: sum((t) => t.yr),
      full: sum((t) => t.full),
      cnt: { nr: sum((t) => t.cnt.nr), gf: sum((t) => t.cnt.gf), pp: sum((t) => t.cnt.pp), pe: sum((t) => t.cnt.pe) },
      ben: sum((t) => t.ben.size),
    };
  });
  const mx = Math.max(1, ...lines.map(l => l.full));
  const filtered = !!(team || type || status);
  return (
    <>
      <div className="head">
        <div>
          <h1>{bilanLabel}</h1>
        </div>
      </div>
      <div className="report-filters">
        <label>Dispositif<select value={type} onChange={e => setType(e.target.value)}>
          <option value="">Tous les dispositifs</option>
          {Object.entries(TYPES).map(([id,t]) => <option key={id} value={id}>{t.lib}</option>)}
        </select></label>
        <label>Statut<select value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">Tous les statuts</option>
          {Object.entries(statuses).map(([id,l]) => <option key={id} value={id}>{l}</option>)}
        </select></label>
        <button className="btn" disabled={!filtered} onClick={() => {setType('');setStatus('');}}>Réinitialiser</button>
      </div>
      {!b.ben.size && <p role="status" className="note">Aucune mesure comptabilisée pour cette sélection.</p>}
      <div className="figs">
        <div>
          <div className="ilab">Surcoût sur {Y()}</div>
          <div className="ifig">{fE(b.yr)}</div>
        </div>
        <div>
          <div className="ilab">Surcoût en année pleine</div>
          <div className="ifig">{fE(b.full)}</div>
        </div>
        <div>
          <div className="ilab">Primes attribuées</div>
          <div className="ifig">{fE(b.pr)}</div>
        </div>
        <div>
          <div className="ilab">Bénéficiaires</div>
          <div className="ifig">
            {b.ben.size}
            <small> sur {employees.length}</small>
          </div>
        </div>
      </div>
      {(tids.length > 1 || selectedPath().length > 0) && <HomePath />}
      <div className="cols">
        <section>
          <h2>Surcoût des augmentations par {head.toLowerCase()}</h2>
          {lines.map((T) => (
            <div className="hb" key={T.path.join('/') + T.ids[0]}>
              <span><LevelName row={T} /></span>
              <div className="tr2" data-tip={`${T.name} : ${fE(T.yr)} sur ${Y()}, ${fE(T.full)} en année pleine`}>
                <div className="full" style={{ width: (T.full / mx) * 100 + '%' }} />
                <div className="yr" style={{ width: (T.yr / mx) * 100 + '%' }} />
              </div>
              <span className="num">{fE(T.full)}</span>
            </div>
          ))}
          <div className="gleg">
            <span>
              <i className="sw-k" />
              Part sur {Y()}
            </span>
            <span>
              <i className="sw-g" />
              Reste de l’année pleine
            </span>
          </div>
        </section>
        <section>
          <h2>Répartition des mesures</h2>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>{head}</th>
                  <th className="r">NR</th>
                  <th className="r">GF</th>
                  <th className="r">Prime perf.</th>
                  <th className="r">Prime exc.</th>
                  <th className="r">Bénéf.</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => (
                  <tr key={l.path.join('/') + l.ids[0]}>
                    <td><LevelName row={l} /></td>
                    <td className="r num">{l.cnt.nr}</td>
                    <td className="r num">{l.cnt.gf}</td>
                    <td className="r num">{l.cnt.pp}</td>
                    <td className="r num">{l.cnt.pe}</td>
                    <td className="r num">{l.ben}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <MasseProj team={team} validated={status === 'validee'} />
      {voitMotifs() && <ParTranche />}
      <Analyses emps={employees} />
      <section className="sec">
        <h2>Fiche individuelle</h2>
        <div className="out">
          <div>
            <select aria-label="Choisir un salarié" value="" disabled={!employees.length}
              onChange={(e) => { if (e.target.value) openFiche(e.target.value); }}>
              <option value="">Choisir un salarié</option>
              {employees.map((e) => <option key={e.nni} value={e.nni}>{e.nom} · {e.nni}</option>)}
            </select>
          </div>
        </div>
      </section>
    </>
  );
}

/** Masse salariale fixe projetée : échelons, mesures de la campagne et SNB. */
function MasseProj({team, validated}: {team:string; validated:boolean}) {
  const p = masseProj(validated, team),
    y = Y(),
    t = snb();
  const sg = (x: number) => (x >= 0 ? '+' : '−') + fE(Math.abs(x));
  const pc = (x: number) => (p.base ? ` (${fP((x / p.base) * 100)})` : '');
  return (
    <section className="sec">
      <h2>Masse salariale fixe projetée au 31 décembre {y}</h2>
      <table className="proj w-md">
        <tbody>
          <tr>
            <th scope="row">Masse fixe actuelle</th>
            <td className="r num">{fE(p.base)}</td>
          </tr>
          <tr>
            <th scope="row">
              Passages d’échelon <span className="mut">({p.nPass} salarié{p.nPass > 1 ? 's' : ''})</span>
            </th>
            <td className="r num">
              {sg(p.ech)}
              <span className="mut">{pc(p.ech)}</span>
            </td>
          </tr>
          <tr>
            <th scope="row">Mesures de la campagne</th>
            <td className="r num">
              {sg(p.mes)}
              <span className="mut">{pc(p.mes)}</span>
            </td>
          </tr>
          <tr>
            <th scope="row">
              SNB {t.toLocaleString('fr-FR')} % <span className="mut">au {fD(snbEffet())}</span>
            </th>
            <td className="r num">
              {sg(p.snb)}
              <span className="mut">{pc(p.snb)}</span>
            </td>
          </tr>
          <tr className="tot">
            <th scope="row">Masse fixe au 31 décembre</th>
            <td className="r num">{fE(p.fin)}</td>
          </tr>
        </tbody>
      </table>
      <p className="note">
        Versé sur {y} : {fE(p.an)}.
      </p>
    </section>
  );
}

/** Reporting RH : effectifs, bénéficiaires et coût des mesures par tranche d'âge (RG-137). */
function ParTranche() {
  const rows = parTranche();
  if (!rows.length) return null;
  return (
    <section className="sec">
      <h2>Mesures par tranche d’âge</h2>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Tranche d’âge</th>
              <th className="r">Salariés</th>
              <th className="r">Bénéficiaires</th>
              <th className="r">Part</th>
              <th className="r">Avancements (année pleine)</th>
              <th className="r">Primes et JDD</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.code || 'x'}>
                <td>{r.lib}</td>
                <td className="r num">{r.n}</td>
                <td className="r num">{r.ben}</td>
                <td className="r num">{fP(r.n ? Math.round((r.ben / r.n) * 100) : 0)}</td>
                <td className="r num">{fE(r.full)}</td>
                <td className="r num">{fE(r.pr)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
