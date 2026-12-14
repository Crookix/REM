import type { ReactNode } from 'react';
import { changeScope } from '../components/ScopePicker';
import { hierarchy, selectedPath } from '../state/model';
import { GrpSelect, MgrSelect, TeamSelect } from '../components/OrgSelects';
import { fAn } from '../domain/format';
import type { Team } from '../domain/types';
import { ancGF, canAdm, E, ENTITE, grps, directorId, dumOwner, supervisorId, reviewerName, S, scopeEmps, scopeTeams, TEAM, USERS } from '../state/model';
import { emit, openFiche, ui } from '../state/ui';

export function Orga() {

  const adm = canAdm(),
    o = S.org || {},
    OF = ui.OF,
    dir = USERS.find((x) => x.id === directorId());
  const tms = scopeTeams().map((id) => TEAM[id]),
    moved = Object.keys(o.mv || {}).length,
    vis = (t: Team) => !OF.t || OF.t === t.id;
  const groups = [...new Set(tms.map((t) => t.grp || ENTITE))]

    .sort((a, b) => a.localeCompare(b))
    .map((g) => ({ g, ts: tms.filter((t) => (t.grp || ENTITE) === g) }));
  const ids=new Set(tms.map(t=>t.id));
  const population=E.filter(e=>ids.has(e.team));
  const unitCount=(key:'dumCode'|'sdumCode'|'fsdumCode')=>new Set(population.map(e=>e[key]).filter(Boolean)).size;
  const setOF = (k: keyof typeof OF, v: string) => {
    OF[k] = v;
    emit();
  };

  const team = (t: Team) => {
    const es = E.filter((e) => e.team === t.id).sort((a, b) => b.gf - a.gf || a.nom.localeCompare(b.nom));
    const disputed = !!S.imp && new Set(es.map(e=>e.mgrRaw).filter(Boolean)).size>1;
    const unassigned = S.imp ? es.filter(e=>!e.mgrRaw).length : 0;
    const st = es.filter((e) => !e.ns),
      nsN = es.length - st.length,
      med = st.length ? st.map((e) => ancGF(e.nni)!).sort((a, b) => a - b)[Math.floor((st.length - 1) / 2)] : 0;
    return (
      <article className="onode on-t" key={t.id}>
        {supervisorId(t.id) && reviewerName(supervisorId(t.id)) !== t.sdum && <div className="org-service">{reviewerName(supervisorId(t.id))}</div>}
        <h3 className="on-n"><button className="lnk" onClick={()=>changeScope(hierarchy(t.id).map(n=>n.key))}>{t.nom}</button></h3>
        <div className="on-r">
          {disputed && !o.mg?.[t.id] ? 'Manager proposé' : 'Manager'} {adm ? <MgrSelect t={t} cls="osel" /> : <b>{t.mgr}</b>}
        </div>
        {disputed && !o.mg?.[t.id] && <p className="note">Deux managers ou plus dans l’extraction. Le plus fréquent est proposé pour la démo.</p>}
        {!!unassigned && <p className="note">{unassigned} fiche{unassigned>1?'s':''} sans manager renseigné</p>}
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
        <details open={OF.d === 'tous' || selectedPath().length === hierarchy(t.id).length}>
          <summary>Voir les {es.length} salariés</summary>
          <ul className="on-l">
            {es.map((e) => (
              <li key={e.nni}>
                <div>
                  <button className="nm" onClick={() => openFiche(e.nni)}>
                    {e.nom}
                  </button>
                  {S.imp && !e.mgrRaw && <span className="sub">Manager absent du fichier</span>}
                  {disputed && e.mgrRaw && <span className="sub">Manager du fichier · {e.mgrRaw}</span>}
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

  function branch(rows:Team[], depth:number):ReactNode {
    const children=new Map<string,Team[]>();
    for(const t of rows) {
      const node=hierarchy(t.id)[depth];
      if(!node) continue;
      const group=children.get(node.key) || [];
      group.push(t);
      children.set(node.key,group);
    }
    return [...children.values()].map(items=>{
      const nodes=hierarchy(items[0].id), node=nodes[depth];
      if(depth===nodes.length-1) return team(items[0]);
      const ids=new Set(items.map(t=>t.id));
      return <section className="org-branch" key={node.key}>
        <button className="branch-head" onClick={()=>changeScope(nodes.slice(0,depth+1).map(n=>n.key))}>
          <b>{node.name}</b>
          <span>{E.filter(e=>ids.has(e.team)).length} salariés ›</span>
        </button>
        {branch(items,depth+1)}
      </section>;
    });
  }
  return (
    <>
      <div className="head">
        <div>
          <h1>Organigramme</h1>
          <p className="lede">
            {S.imp && unitCount('dumCode') ? ` ${unitCount('dumCode')} directions · ${unitCount('sdumCode')} sous-directions · ${unitCount('fsdumCode')} services` : ENTITE} · {scopeEmps().length} salariés
          </p>
        </div>
      </div>
      <div className="bar">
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
                  <h2 className="on-n"><button className="lnk" onClick={()=>changeScope([hierarchy(g.ts[0].id)[0].key])}>{g.g}</button></h2>
                  {reviewerName(dumOwner(g.g) || '') !== g.g && <b>{dumOwner(g.g) ? reviewerName(dumOwner(g.g)!) : 'Responsable à affecter'}</b>}
                  <span className="sub">
                    {g.ts.length} structure{g.ts.length > 1 ? 's' : ''},{' '}
                    {g.ts.reduce((a, t) => a + E.filter((e) => e.team === t.id).length, 0)} salariés
                  </span>
                </div>
                <div className="org-ts">{branch(g.ts.filter(vis),1)}</div>
              </section>
            ) : null,
          )}
        </div>
      </div>
    </>
  );
}
