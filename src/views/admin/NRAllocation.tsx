import { useState } from 'react';
import { teamPath, allocateNR, camp, isDum, dumOwner, locked, dotOf, env, grantNR, grps, headsSt, nrGroup, prorataNR, user, USERS } from '../../state/model';
import { emit, notify } from '../../state/ui';

type Group = ReturnType<typeof nrGroup>;
const parse = (s:string) => /^\d+$/.test(s) && Number.isSafeInteger(Number(s)) ? Number(s) : NaN;

export function NRAllocation() {
  const groups = grps().map(nrGroup);
  const mine = isDum(user()) ? groups.filter(g => dumOwner(g.group) === user().id) : groups;
  const total = mine.reduce((n,g) => n + (g.grant?.limit || 0),0);
  const pending = mine.filter(g => !g.grant).reduce((n,g) => n + g.assigned,0);
  const placed = mine.reduce((n,g) => n + (g.grant ? g.assigned : 0),0);
  return <section className="nr-budget">
    <h2>{isDum(user()) ? 'Mes directions' : 'Dotations NR par direction'}</h2>
    {!mine.length ? <p className="note">Aucune dotation NR attribuée à votre profil par la DRH.</p> : <>
      <div className="nr-totals">
        <span><b>{total}</b> NR attribués par la DRH</span>
        <span><b>{placed}</b> répartis</span>
        <span><b>{total-placed}</b> à répartir</span>
      </div>
      {pending > 0 && <p className="note">{pending} NR déjà en équipe restent à confirmer par la DRH, hors des totaux ci-dessus.</p>}
      {mine.map(g => <GroupCard key={JSON.stringify([camp().id,camp().statut,user().id,g.group,g.grant,g.members.map(id => dotOf(id,'nr'))])} g={g} />)}
    </>}
  </section>;
}

function GroupCard({g}: {g:Group}) {
  const {group,grant,teams,assigned} = g;
  const [owner,setOwner] = useState(grant?.owner || dumOwner(group) || '');
  const [amount,setAmount] = useState(String(grant?.limit ?? assigned));
  const [reset,setReset] = useState(false);
  const [draft,setDraft] = useState<Record<string,string>>(() => Object.fromEntries(teams.map(t => [t.id,String(dotOf(t.id,'nr'))])));
  const open = camp().statut !== 'cloturee';
  const hr = open && user().role === 'rh';
  const edit = open && isDum(user()) && grant?.owner === user().id;
  const limit = parse(amount);
  const values = Object.fromEntries(teams.map(t => [t.id,parse(draft[t.id])]));
  const used = edit ? Object.values(values).reduce((a,b) => a+b,0) : reset ? 0 : assigned;
  const left = limit-used;
  const valid = Number.isSafeInteger(left) && left >= 0;
  const changed = teams.some(t => values[t.id] !== dotOf(t.id,'nr'));
  const save = (ok:boolean) => {
    notify(ok ? (hr ? 'Dotation transmise au responsable.' : 'Répartition enregistrée.') : 'Vérifiez la dotation et les droits de modification.',ok);
    emit();
  };
  return <article className="nr-card">
    <header>
      <h3>{group}</h3>
      <span>{grant ? grant.limit + ' NR · ' + USERS.find(u => u.id === grant.owner)?.nom : g.changed ? 'Rattachements modifiés · à confirmer' : 'En attente de la DRH'}</span>
    </header>
    {hr && <div className="nr-fields">
      <label>Membre du CODIR<select disabled={teams.some(t => locked(t.id))} value={owner} onChange={e => setOwner(e.target.value)}>
        <option value="">Choisir un responsable</option>
        {USERS.filter(isDum).map(u => <option value={u.id} key={u.id}>{u.nom}</option>)}
      </select></label>
      <label>Dotation NR<input inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value)} /></label>
    </div>}
    {hr && assigned > 0 && <label className="nr-reset"><input type="checkbox" checked={reset} onChange={e => setReset(e.target.checked)} /> Remettre les {assigned} NR déjà répartis à zéro à la transmission</label>}
    {teams.map(t => <div key={t.id} className="nr-line">
      <div>{teamPath(t.id)}<small>{headsSt(t.id)} statutaires · {env([t.id],'nr').prop} NR proposés</small></div>
      {edit ? <input aria-label={t.nom + ' en NR'} inputMode="numeric" value={draft[t.id]}
        onChange={e => setDraft({...draft,[t.id]:e.target.value})} /> : <b>{dotOf(t.id,'nr')} NR</b>}
    </div>)}
    <footer>
      <span role="status" className={valid ? '' : 'nr-error'}>
        {!Number.isSafeInteger(left) ? 'Saisir un nombre entier positif ou nul' : left < 0 ? `Dépassement de ${-left} NR` :
          !grant && !hr ? `${assigned} NR existants` : `${used} / ${limit} NR · ${left ? left + ' à répartir' : 'Répartition complète'}`}
      </span>
      {hr && <button className="btn pri" disabled={!valid || !owner || (!reset && owner === grant?.owner && limit === grant?.limit)}
        onClick={() => save(grantNR(group,owner,limit,reset))}>Transmettre au responsable</button>}
      {edit && <>
        <button className="btn" disabled={!teams.some(t => headsSt(t.id))} onClick={() => {
          const suggested = prorataNR(group);
          setDraft(Object.fromEntries(teams.map(t => [t.id,String(suggested[t.id])])));
        }}>Au prorata des effectifs</button>
        <button className="btn pri" disabled={!valid || !changed} onClick={() => save(allocateNR(group,values))}>Enregistrer la répartition</button>
      </>}
    </footer>
  </article>;
}