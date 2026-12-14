import { useState } from 'react';
import { GrpSelect, MgrSelect, TeamSelect } from '../components/OrgSelects';
import { fAn } from '../domain/format';
import type { Team } from '../domain/types';
import { ancGF, canAdm, E, ENTITE, grps, directorId, dumOwner, supervisorId, reviewerName, S, scopeEmps, scopeTeams, TEAM, USERS } from '../state/model';
import { emit, openFiche, ui } from '../state/ui';

export function Orga() {
  const [picked,setPicked] = useState('');
  const adm = canAdm(),
    o = S.org || {},
    OF = ui.OF,
    dir = USERS.find((x) => x.id === directorId());
  const tms = scopeTeams().map((id) => TEAM[id]),
    moved = Object.keys(o.mv || {}).length,
    vis = (t: Team) => !OF.t || OF.t === t.id;
  const directions = [...new Set(tms.map(t => t.grp || ENTITE))];
  const active = directions.includes(picked) ? picked : '';
  const groups = [...new Set(tms.map((t) => t.grp || ENTITE))]
    .filter(g => !active || active === g)
    .sort((a, b) => a.localeCompare(b))
    .map((g) => ({ g, ts: tms.filter((t) => (t.grp || ENTITE) === g) }));
  const setOF = (k: keyof typeof OF, v: string) => {
    OF[k] = v;
    emit();
  };

  const team = (t: Team) => {
    const es = E.filter((e) => e.team === t.id).sort((a, b) => b.gf - a.gf || a.nom.localeCompare(b.nom));
    const st = es.filter((e) => !e.ns),
      nsN = es.length - st.length,
      med = st.length ? st.map((e) => ancGF(e.nni)!).sort((a, b) => a - b)[Math.floor((st.length - 1) / 2)] : 0;
    return (
      <article className="onode on-t" key={t.id}>
        {supervisorId(t.id) && <div className="org-service">{t.service && <b>{t.service} · </b>}{reviewerName(supervisorId(t.id))}</div>}
        <h3 className="on-n">{t.nom}</h3>
        <div className="on-r">
          Manager {adm ? <MgrSelect t={t} cls="osel" /> : <b>{t.mgr}</b>}
        </div>
        <p className="on-k">
          <span>
            <b>{es.length}</b> salariés
          </span>
          <span>
            GF {st.length ? Math.min(...st.map((e) => e.gf)) : '–'} à {st.length ? Math.max(...st.map((e) => e.gf)) : '–'}
          </span>
          <span>{fAn(med)} dans le GF en médiane</span>
          {nsN > 0 && (
            <span>
              {nsN} non statutaire{nsN > 1 ? 's' : ''}
            </span>
          )}
        </p>
        {adm && groups.length + (grps().length - groups.length) > 1 && (
          <div className="on-r">
            Direction <GrpSelect t={t} />
          </div>
        )}
        <details open={OF.d === 'tous' || OF.t === t.id}>
          <summary>Voir les {es.length} salariés</summary>
          <ul className="on-l">
            {es.map((e) => (
              <li key={e.nni}>
                <div>
                  <button className="nm" onClick={() => openFiche(e.nni)}>
                    {e.nom}
                  </button>
                  {e.nom === t.mgr && (
                    <>
                      {' '}
                      <span className="tag">manager</span>
                    </>
                  )}
                  <span className="sub">
                    {e.ns ? 'Non statutaire' : `GF ${e.gf}, NR ${e.nr}, ${fAn(ancGF(e.nni)!)} dans le GF`}
                    {(o.mv || {})[e.nni] ? ', changé d’équipe' : ''}
                  </span>
                </div>
                {adm && <TeamSelect e={e} />}
              </li>
            ))}
          </ul>
        </details>
      </article>
    );
  };

  return (
    <>
      <div className="head">
        <div>
          <h1>Organigramme</h1>
          <p className="lede">
            {ENTITE} : {tms.length} équipe{tms.length > 1 ? 's' : ''}, {scopeEmps().length} salariés.{' '}
          </p>
        </div>
      </div>
      <div className="bar">
        <label className="field" htmlFor="of-direction">
          Direction · DUM
          <select id="of-direction" value={active} onChange={e => {setPicked(e.target.value); setOF('t','');}}>
            <option value="">Toutes mes directions</option>
            {directions.map(g => <option key={g} value={g}>{g} · {USERS.find(x => x.id === dumOwner(g))?.nom || 'À affecter'}</option>)}
          </select>
        </label>
        <label className="field" htmlFor="of-t">
          Service / équipe
          <select id="of-t" value={OF.t} onChange={(e) => setOF('t', e.target.value)}>
            <option value="">Toutes les équipes</option>
            {groups.map((g) => (
              <optgroup key={g.g} label={g.g}>
                {g.ts.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.service ? t.service + " / " : ""}{t.nom}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="field" htmlFor="of-d">
          Affichage
          <select id="of-d" value={OF.d} onChange={(e) => setOF('d', e.target.value)}>
            <option value="equipes">Équipes repliées</option>
            <option value="tous">Avec tous les salariés</option>
          </select>
        </label>
        {moved > 0 && (
          <span className="count">
            {moved} salarié{moved > 1 ? 's' : ''} changé{moved > 1 ? 's' : ''} d’équipe
          </span>
        )}
      </div>
      <div className="org">
        <div className="onode on-top">
          <b className="on-n">{ENTITE}</b>
          {dir && (
            <span className="sub">
              CODIR · Directrice · {dir.nom}
            </span>
          )}
        </div>
        <div className="org-g">
          {groups.map((g) =>
            g.ts.some(vis) ? (
              <section className="org-c" key={g.g}>
                <div className="onode on-m">
                  <h2 className="on-n">{g.g}</h2>
                  <b>{dumOwner(g.g) ? reviewerName(dumOwner(g.g)!) : 'DUM à affecter'}</b>
                  <span className="sub">
                    {g.ts.length} équipe{g.ts.length > 1 ? 's' : ''},{' '}
                    {g.ts.reduce((a, t) => a + E.filter((e) => e.team === t.id).length, 0)} salariés
                  </span>
                </div>
                <div className="org-ts">{g.ts.filter(vis).map(team)}</div>
              </section>
            ) : null,
          )}
        </div>
      </div>
    </>
  );
}
