import { useState, type ReactNode } from 'react';
import { MgrSelect, TeamSelect } from '../components/OrgSelects';
import { fAn } from '../domain/format';
import type { Team } from '../domain/types';
import {
  ancGF, camp, canAdm, directorId, dumCandidates, dumOwnerName, E, ENTITE, hierarchy, orgDiagnostic, orgMdms, scopeEmps, scopeTeams,
  setDirector, setDumOwner, setSupervisor, supervisorId, TEAM, USERS,
} from '../state/model';
import { Icon } from '../components/Icon';
import { emit, notify, openFiche } from '../state/ui';


type Node = { key: string; kind: string; name: string; depth: number; teams: Team[]; children: Node[]; leaf?: Team };

/** Arbre DUM › SDUM › Service › Équipe des équipes visibles. */
function tree(teams: Team[], depth = 0): Node[] {
  const by = new Map<string, Team[]>();
  for (const t of teams) {
    const n = hierarchy(t.id)[depth];
    if (n) by.set(n.key, [...(by.get(n.key) || []), t]);
  }
  return [...by.values()]
    .map((ts) => {
      const h = hierarchy(ts[0].id), n = h[depth], leaf = depth === h.length - 1 ? ts[0] : undefined;
      return { key: n.key, kind: leaf ? 'Équipe' : n.kind, name: n.name, depth, teams: ts, leaf, children: leaf ? [] : tree(ts, depth + 1) };
    })
    .sort((a, b) => +!!a.leaf - +!!b.leaf || a.name.localeCompare(b.name, 'fr'));
}
const heads = (ts: Team[]) => E.filter((e) => ts.some((t) => t.id === e.team)).length;
/** Chef de service commun à toutes les équipes, s'il est unique. */
const sup = (ts: Team[]) => {
  const s = new Set(ts.map((t) => supervisorId(t.id)));
  return s.size === 1 ? [...s][0] : undefined;
};
const nom = (id?: string) => {
  const u = USERS.find((x) => x.id === id);
  return u?.nom;
};

export function Orga() {
  const adm = canAdm() && camp().statut !== 'cloturee';
  const [edit, setEdit] = useState(false);
  const [pick, setPick] = useState<string[]>([]);
  const on = edit && adm;
  const roots = tree(scopeTeams().map((id) => TEAM[id]));
  const dir = directorId();

  // un niveau ouvert à la fois ; un niveau sans choix (une seule branche) s'ouvre seul
  const rows: { nodes: Node[]; sel?: Node; parentSup?: string }[] = [];
  let level = roots, parentSup: string | undefined;
  for (let d = 0; level.length; d++) {
    const sel = level.find((n) => n.key === pick[d]) || (level.length === 1 && !level[0].leaf ? level[0] : undefined);
    rows.push({ nodes: level, sel, parentSup });
    if (!sel || sel.leaf) break;
    if (sel.kind !== 'DUM') parentSup = sup(sel.teams) ?? parentSup;
    level = sel.children;
  }
  const choose = (d: number, n: Node) => setPick([...rows.slice(0, d).map((r) => r.sel?.key || ''), ...(rows[d].sel === n ? [] : [n.key])]);
  const leaf = rows[rows.length - 1].sel?.leaf;

  const supSelect = (ids: string[], value: string | undefined, name: string) => (
    <select className="osel" value={value && nom(value) ? value : ''} aria-label={`Manager de ${name}`}
      onChange={(e) => (setSupervisor(ids, e.target.value, notify), emit())}>
      <option value="" disabled>{value ? 'À affecter' : 'Plusieurs'}</option>
      {orgMdms().map((u) => <option key={u.id} value={u.id}>{u.nom}</option>)}
    </select>
  );
  const person = (label: string, id: string | undefined, input?: ReactNode) => (
    <div className="ob-who">
      <span>{label}</span>
      {on && input ? input : nom(id) ? <b>{nom(id)}</b> : <i>À affecter</i>}
    </div>
  );

  function who(n: Node, parentSup?: string): ReactNode {
    if (n.kind === 'DUM') {
      const name = dumOwnerName(n.name);
      const mgrs = dumCandidates(n.name);
      const matchId = name ? (mgrs.find(m => m.nom === name)?.id || '') : '';
      return (
        <div className="ob-mgr">
          {on ? (
            <select className="osel" value={matchId} aria-label={`Responsable de ${n.name}`}
              onChange={(e) => (setDumOwner(n.name, e.target.value, notify), emit())}>
              <option value="" disabled>{'À affecter'}</option>
              {mgrs.map((u) => <option key={u.id} value={u.id}>{u.nom}</option>)}
            </select>
          ) : name ? <b>{name}</b> : <i>{'À affecter'}</i>}
        </div>
      );
    }
    if (n.leaf) {
      return (
        <div className="ob-mgr">
          {on ? <MgrSelect t={n.leaf} cls="osel" /> : <b>{n.leaf.mgr}</b>}
        </div>
      );
    }
    const s = sup(n.teams);
    const show = on || ((n.depth === 1 || s !== parentSup) && !!s && nom(s) !== n.name);
    if (!show) return null;
    return (
      <div className="ob-mgr">
        {on ? supSelect(n.teams.map((t) => t.id), s, n.name) : nom(s) ? <b>{nom(s)}</b> : <i>À affecter</i>}
      </div>
    );
  }

  return (
    <>
      <div className="head">
        <div>
          <h1>Organigramme</h1>
          <p className="lede">{ENTITE} · {scopeEmps().length} salariés</p>
        </div>
      </div>
      {adm && (() => { const issues = orgDiagnostic(); return issues.length ? (
        <div className="org-alert" role="status">
          <Icon n="alert" s={16} />
          <div>
            <b>Organisation à compléter</b>
            <ul>{issues.map((i, k) => <li key={k}>{i.label}</li>)}</ul>
          </div>
          {!on && <button className="btn pri sm" onClick={() => setEdit(true)}>Corriger</button>}
        </div>
      ) : null; })()}
      {adm && (
        <div className="bar">
          <button className={'btn' + (on ? ' pri' : '')} aria-pressed={on} onClick={() => setEdit(!on)}>
            {on ? 'Terminer' : 'Modifier'}
          </button>
        </div>
      )}
      <div className="obt">
        <div className="ob-row">
          <div className="ob ob-root">
            <div className="ob-h"><span className="ob-name">{ENTITE}</span></div>
            {person('Direction', dir,
              <select className="osel" value={dir || ''} aria-label="Direction" onChange={(e) => (setDirector(e.target.value, notify), emit())}>
                {USERS.filter((u) => u.role === 'dir').map((u) => <option key={u.id} value={u.id}>{u.nom}</option>)}
              </select>)}
            <div className="ob-k">{scopeEmps().length} salariés</div>
          </div>
        </div>
        {rows.map((r, d) => (
          <div className="ob-row" key={d} role="group" aria-label={r.nodes[0].kind}>
            {r.nodes.map((n) => (
              <div key={n.key} className={'ob' + (r.sel === n ? ' sel' : '') + (r.sel && r.sel !== n ? ' dim' : '')}>
                <button className="ob-h" aria-expanded={r.sel === n} onClick={() => choose(d, n)}>
                  <span className="ob-name">{n.name}</span>
                </button>
                {who(n, r.parentSup)}
                <div className="ob-k">
                  {heads(n.teams)} salariés{!n.leaf && n.teams.length > 1 ? ` · ${n.teams.length} équipes` : ''}
                </div>
              </div>
            ))}
          </div>
        ))}
        {leaf && (
          <section className="ob-emps" aria-label={`Salariés de ${leaf.nom}`}>
            <h2>{leaf.nom}</h2>
            <ul>
              {E.filter((e) => e.team === leaf.id)
                .sort((a, b) => +(b.nom === leaf.mgr) - +(a.nom === leaf.mgr) || a.nom.localeCompare(b.nom, 'fr'))
                .map((e) => (
                  <li key={e.nni}>
                    <div>
                      <button className="nm" onClick={() => openFiche(e.nni)}>{e.nom}</button>
                      {e.nom === leaf.mgr && <span className="tag">manager</span>}
                      <span className="sub">{e.ns ? 'Non statutaire' : `GF ${e.gf} · NR ${e.nr} · ${fAn(ancGF(e.nni)!)} dans le GF`}</span>
                    </div>
                    {on && <TeamSelect e={e} />}
                  </li>
                ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
