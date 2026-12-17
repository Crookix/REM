import { useState, type ReactNode } from 'react';
import { camp, dotOf, dumOwner, env, grps, headsSt, hierarchy, isDum, locked, nrGroup, prorataNR, saveNR, user, USERS } from '../../state/model';
import { emit, notify } from '../../state/ui';

type Group = ReturnType<typeof nrGroup>;
export type Node = { key: string; name: string; ids: string[]; kids: Node[]; team?: string };
const parse = (s: string) => /^\d+$/.test(s.trim()) && Number.isSafeInteger(Number(s)) ? Number(s) : NaN;

/** Arbre sous-direction › service › équipe d'une direction (le premier niveau, la direction, est la carte elle-même). */
export function tree(teams: string[]): Node[] {
  const root: Node = { key: '', name: '', ids: [], kids: [] };
  for (const id of teams) {
    let cur = root;
    hierarchy(id).slice(1).forEach((lvl, i, all) => {
      let n = cur.kids.find(k => k.key === lvl.key);
      if (!n) cur.kids.push(n = { key: lvl.key, name: lvl.name, ids: [], kids: [], team: i === all.length - 1 ? id : undefined });
      n.ids.push(id);
      cur = n;
    });
  }
  const sort = (ns: Node[]) => { ns.sort((a, b) => a.name.localeCompare(b.name, 'fr')); ns.forEach(n => sort(n.kids)); return ns; };
  return sort(root.kids);
}

export function NRAllocation() {
  const groups = grps().map(nrGroup).filter(g => g.members.length);
  const mine = isDum(user()) ? groups.filter(g => g.grant?.owner === user().id || dumOwner(g.group) === user().id) : groups;
  const granted = mine.filter(g => g.grant);
  const total = granted.reduce((n, g) => n + g.grant!.limit, 0);
  const placed = granted.reduce((n, g) => n + g.assigned, 0);
  const [opened, setOpened] = useState<Set<string>>(() => new Set(mine.length === 1 ? [mine[0].group] : []));
  const toggle = (group: string) => { const s = new Set(opened); if (s.has(group)) s.delete(group); else s.add(group); setOpened(s); };
  return <section className="nr-budget">
    <h2>{isDum(user()) ? 'Mes directions' : 'Dotations NR par direction'}</h2>
    {!mine.length ? <p className="note">Aucune dotation NR attribuée à votre profil par la DRH.</p> : <>
      {(granted.length > 0 || !isDum(user())) && <div className="nr-totals">
        <span><b>{total}</b> NR attribués</span>
        <span><b>{placed}</b> répartis</span>
        <span><b>{total - placed}</b> à répartir</span>
        {mine.length > granted.length && <span><b>{mine.length - granted.length}</b> {mine.length - granted.length > 1 ? 'directions sans dotation' : 'direction sans dotation'}</span>}
      </div>}
      {mine.map(g => <GroupCard key={JSON.stringify([camp().id, camp().statut, user().id, g.group, g.grant, g.members.map(id => dotOf(id, 'nr'))])} g={g} open={opened.has(g.group)} toggle={() => toggle(g.group)} />)}
    </>}
  </section>;
}

function GroupCard({ g, open, toggle }: { g: Group; open: boolean; toggle: () => void }) {
  const { group, grant, teams, assigned } = g;
  const ids = teams.map(t => t.id);
  const isOpen = camp().statut !== 'cloturee';
  const hr = isOpen && user().role === 'rh';
  const edit = hr || (isOpen && isDum(user()) && grant?.owner === user().id);
  const [owner, setOwner] = useState(grant?.owner || dumOwner(group) || '');
  const [amount, setAmount] = useState(String(grant?.limit ?? assigned));
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(ids.map(id => [id, String(dotOf(id, 'nr'))])));
  const [shut, setShut] = useState<Set<string>>(new Set());
  const limit = hr ? parse(amount) : grant?.limit ?? NaN;
  const values = Object.fromEntries(ids.map(id => [id, parse(draft[id])]));
  const used = ids.reduce((a, id) => a + values[id], 0);
  const left = limit - used;
  const valid = Number.isSafeInteger(left) && left >= 0 && Number.isSafeInteger(used);
  const hint = Number.isSafeInteger(limit) ? prorataNR(ids, limit) : {};
  const changed = ids.some(id => values[id] !== dotOf(id, 'nr')) || (hr && (owner !== grant?.owner || limit !== grant?.limit));
  const sum = (xs: string[], f: (id: string) => number) => xs.reduce((a, id) => a + f(id), 0);
  const ownerName = USERS.find(u => u.id === grant?.owner)?.nom;
  const status = !Number.isSafeInteger(limit) ? (grant || hr ? 'Saisir un nombre entier positif ou nul' : 'À attribuer par la DRH')
    : !Number.isSafeInteger(used) ? 'Saisir un nombre entier positif ou nul'
    : left < 0 ? `Dépassement de ${-left} NR`
    : `${used} / ${limit} NR · ${left ? left + ' à répartir' : 'Répartition complète'}`;
  const save = () => {
    const ok = saveNR(group, values, hr ? owner : undefined, hr ? limit : undefined);
    notify(ok ? 'Répartition enregistrée.' : 'Vérifiez la dotation et les droits de modification.', ok);
    emit();
  };

  /** NR proposés au-delà de la dotation saisie (orange = dépassement). */
  const over = (xs: string[]) => {
    const d = sum(xs, id => values[id]);
    return Number.isSafeInteger(d) && sum(xs, id => env([id], 'nr').prop) > d;
  };
  const row = (n: Node, depth: number): ReactNode[] => {
    const folded = shut.has(n.key);
    const t = n.team;
    const out: ReactNode[] = [<tr key={n.key} className={t ? 'nr-team' : 'nr-node'}>
      <td style={{ paddingLeft: 10 + depth * 20 }}>
        {t ? n.name : <button className="nr-fold" aria-expanded={!folded} onClick={() => {
          const s = new Set(shut); if (folded) s.delete(n.key); else s.add(n.key); setShut(s);
        }}><span aria-hidden="true">{folded ? '▸' : '▾'}</span> {n.name}</button>}
      </td>
      <td className="r num">{sum(n.ids, headsSt)}</td>
      <td className={'r num' + (over(n.ids) ? ' over' : '')}>{sum(n.ids, id => env([id], 'nr').prop)}</td>
      <td className="r num nr-hint">{Number.isSafeInteger(limit) ? sum(n.ids, id => hint[id] || 0) : '–'}</td>
      <td className="r">
        {t && edit ? <input aria-label={n.name + ' en NR'} inputMode="numeric" value={draft[t]}
          onChange={e => setDraft({ ...draft, [t]: e.target.value })} />
          : <b className="num">{Number.isSafeInteger(sum(n.ids, id => values[id])) ? sum(n.ids, id => values[id]) : '–'}</b>}
      </td>
    </tr>];
    if (!t && !folded) n.kids.forEach(k => out.push(...row(k, depth + 1)));
    return out;
  };

  return <article className={'nr-card' + (open ? ' is-open' : '')}>
    <header>
      <button className="nr-head" aria-expanded={open} onClick={toggle}>
        <span aria-hidden="true" className="nr-chev">{open ? '▾' : '▸'}</span>
        <h3>{group}</h3>
      </button>
      <span className="nr-who">{grant ? ownerName : g.changed ? 'Rattachements modifiés · à confirmer' : isDum(user()) ? 'En attente de la DRH' : 'À attribuer'}</span>
      <span className={'nr-count' + (valid || !grant ? '' : ' nr-error')}>{grant ? status : `${assigned} NR en équipe`}</span>
    </header>
    {open && <>
      {hr && <div className="nr-fields">
        <label>Membre du CODIR<select disabled={teams.some(t => locked(t.id))} value={owner} onChange={e => setOwner(e.target.value)}>
          <option value="">Choisir un responsable</option>
          {USERS.filter(isDum).map(u => <option value={u.id} key={u.id}>{u.nom}</option>)}
        </select></label>
        <label>Dotation NR<input inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value)} /></label>
      </div>}
      <div className="scroll">
        <table className="nr-tree">
          <thead><tr>
            <th>Périmètre</th>
            <th className="r">Statutaires</th>
            <th className="r">NR proposés</th>
            <th className="r">Prorata indicatif</th>
            <th className="r">Dotation</th>
          </tr></thead>
          <tbody>{tree(ids).flatMap(n => row(n, 0))}</tbody>
        </table>
      </div>
      {edit && <footer>
        <span role="status" className={valid ? '' : 'nr-error'}>{status}</span>
        <button className="btn" disabled={!Number.isSafeInteger(limit) || !teams.some(t => headsSt(t.id))}
          onClick={() => setDraft(Object.fromEntries(ids.map(id => [id, String(hint[id] ?? 0)])))}>Appliquer le prorata</button>
        <button className="btn pri" disabled={!valid || !changed || (hr && !owner)} onClick={save}>Enregistrer</button>
      </footer>}
    </>}
  </article>;
}
