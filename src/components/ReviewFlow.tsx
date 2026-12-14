import { selectedPath, hierarchy, scopeTeams, selectTeam, teamPath, camp, canAdm, configureReview, dossier, gOf, locked, myTeams, orgMdms, pendingFor, progress,
  readyForDecision, resendReturned, returnedAfterReview, reviewerName, reviewRoute, reviewTeam, supervisorId, grps, dumOwner, submitTeam, TEAM, TEAMS, user, USERS } from '../state/model';
import { emit, go, notify, openModal, ui } from '../state/ui';

export function ReviewSettings() {
  const c = camp();
  const disabled = !canAdm() || c.statut === 'cloturee';
  const dirs = USERS.filter(u => u.role === 'dir');
  return <details className="review-settings">
    <summary>CODIR et circuit de validation</summary>
    <div className="nr-fields">
      <label>Directrice · validation finale<select disabled={disabled || TEAMS.some(t => locked(t.id))}
        value={c.director || dirs[0]?.id} onChange={e => {configureReview('',e.target.value);emit();}}>
        {dirs.map(u => <option key={u.id} value={u.id} disabled={grps().some(g => dumOwner(g) === u.id)}>{u.nom}</option>)}
      </select></label>
    </div>
    {grps().map(g => <p key={g}><b>{g}</b>{dumOwner(g) ? (reviewerName(dumOwner(g)!) !== g ? ' · '+reviewerName(dumOwner(g)!) : '') : ' · Responsable à affecter dans Enveloppes'}</p>)}
    {TEAMS.map(t => <div key={t.id} className="nr-fields">
      <label>{teamPath(t.id)} · N+1<select disabled={disabled || locked(t.id)}
        value={supervisorId(t.id)}
        onChange={e => {configureReview(t.id,e.target.value);emit();}}>
        <option value="">Rattachement direct à la direction</option>
        {orgMdms().map(u => <option key={u.id} value={u.id}>{u.nom}</option>)}
      </select></label>
      <span>{(locked(t.id) ? dossier(t.id)!.route : reviewRoute(t.id)).map(reviewerName).join(' → ')}</span>
    </div>)}
  </details>;
}

function inspect(id:string) {
  selectTeam(id);
  ui.F = {q:'',team:id,grp:gOf(id),st:'',al:false,gf:'',anc:''};
  ui.ST = 'av';
  go('saisie');
  emit();
}
function submit(id:string) {
  const p = progress([id]);
  const remaining = p.n-p.exam;
  openModal({
    title:'Valider ma saisie',
    text:`${TEAM[id].nom} · ${p.exam} sur ${p.n} salariés examinés. ${remaining > 1 ? remaining + ' salariés non examinés resteront sans proposition. ' : remaining ? '1 salarié non examiné restera sans proposition. ' : ''}La saisie sera verrouillée et transmise à ${reviewerName(reviewRoute(id)[0])}.`,
    noInput:true,ok:'Valider et verrouiller',
    onOk:() => {submitTeam(id,notify);emit();}
  });
}
function decide(id:string,back:boolean) {
  const d = dossier(id)!;
  const next = d.route[d.step+1];
  openModal({
    title:back ? 'Renvoyer au manager' : 'Valider le dossier',
    text:TEAM[id].nom + ' · ' + (back ? 'La saisie sera rouverte pour cette équipe.' : next ? 'Transmission à '+reviewerName(next) : 'Les mesures seront disponibles pour arbitrage individuel.'),
    label:'Correction demandée', noInput:!back, min:back ? 5 : 0,err:'Indiquez le motif du retour.',
    ok:back ? 'Renvoyer' : next ? 'Valider et transmettre' : 'Confirmer la validation',
    onOk:v => {reviewTeam(id,back ? v : null,notify);emit();}
  });
}
export function ReviewFlow() {
  const u=user(), mgr=u.role==='manager', home=ui.base==='accueil', table=ui.base==='saisie';
  if (!home && !table && ui.base!=='arbitrage') return null;
  const ids = mgr ? myTeams(u) : TEAMS.map(t => t.id);
  const open=camp().statut==='ouverte';
  const rows=ids.filter(id => {
    if (!scopeTeams().includes(id)) return false;
    if (table && (ui.F.team ? ui.F.team !== id : ui.F.grp && gOf(id)!==ui.F.grp)) return false;
    if (mgr) return !!dossier(id) || (open && (home || table));
    return pendingFor(id)===u.id || (table && !!dossier(id) && (ui.F.team===id || dossier(id)?.route.includes(u.id)));
  });
  if (!rows.length) return null;
  const waiting = open && home ? rows.filter(id => pendingFor(id) === u.id) : [];
  const content = <section className="review-list" aria-label="Validations et notifications">
    {waiting.length > 1 && <div className="review-item">
      <strong>{waiting.length} dossiers en attente · {progress(waiting).n} salariés</strong>
      <button className="btn" onClick={()=>openModal({
        title:'Valider les dossiers en attente',
        text:waiting.map(id => TEAM[id].nom+' → '+(reviewerName(dossier(id)!.route[dossier(id)!.step+1] || u.id))).join(' · '),
        noInput:true,ok:'Confirmer les '+waiting.length+' validations',
        onOk:()=>{
          waiting.forEach(id => reviewTeam(id,null,()=>{}));
          notify(waiting.length+' dossiers validés.');
          emit();
        }
      })}>Valider les {waiting.length} dossiers</button>
    </div>}
    {rows.map(id => {
      const d=dossier(id), pending=pendingFor(id), mine=pending===u.id;
      const p=progress([id]);
      const focused=table && ui.F.team===id;
      const route=locked(id) ? d!.route : reviewRoute(id);
      const back=mgr ? returnedAfterReview(id).length : 0;
      return <article className="review-item" key={id}>
        <div>
          <strong>{teamPath(id)}</strong>
          <div className="review-state">{d?.reason ? 'Correction demandée · '+d.reason :
            mine ? 'À valider · transmis par '+d?.history.at(-1)?.by :
            pending ? (mgr ? 'Saisie verrouillée · ' : '') + 'En attente · '+reviewerName(pending) :
            back ? `Dossier validé · ${back} mesure${back>1?'s':''} renvoyée${back>1?'s':''} par la Directrice, à corriger` :
            d ? 'Dossier validé par la Directrice' : `${p.exam} / ${p.n} salariés examinés`}</div>
          <details>
            <summary>Circuit de validation</summary>
            <p>Manager · {TEAM[id].mgr} → {route.map(reviewerName).join(' → ')}</p>
            {d?.history.map((h,i) => <p key={i}>{h.at} · {h.by} · {h.action}</p>)}
          </details>
        </div>
        <div className="review-actions">
          {mgr && open && !locked(id) && <button className="btn pri" onClick={()=>submit(id)}>Valider ma saisie</button>}
          {back > 0 && open && <button className="btn pri" onClick={()=>{resendReturned(id,notify);emit();}}>Retransmettre {back > 1 ? 'les '+back+' mesures corrigées' : 'la mesure corrigée'}</button>}
          {mine && !focused && <button className="btn pri" onClick={()=>inspect(id)}>Examiner le dossier</button>}
          {mine && focused && open && <>
            <button className="btn" onClick={()=>decide(id,true)}>Renvoyer au manager</button>
            <button className="btn pri" onClick={()=>decide(id,false)}>Valider le dossier</button>
          </>}
          {readyForDecision(id) && open && table && <button className="btn pri" onClick={()=>{ui.AT2=id;ui.AF='todo';go('arbitrage');emit();}}>Arbitrer les mesures</button>}
        </div>
      </article>;
    })}
  </section>;
  if (home && rows.some(id=>hierarchy(id).length>selectedPath().length)) {
    if (mgr && !rows.some(id=>dossier(id))) return null;
    if (mgr && rows.some(id=>returnedAfterReview(id).length)) return content;
    return <details className="review-settings" key={u.id+JSON.stringify(selectedPath())}>
      <summary>{mgr ? 'Suivi des validations' : waiting.length+' dossier'+(waiting.length>1?'s':'')+' à valider'}</summary>
      {content}
    </details>;
  }
  return content;
}