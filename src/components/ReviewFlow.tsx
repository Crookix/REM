import { aTransmettre, rappelsValidation, selectedPath, hierarchy, scopeTeams, selectTeam, teamPath, camp, dossier, gOf, locked, myTeams, pendingFor, progress, reviewerName, reviewRoute, reviewTeam, submitTeam, TEAM, TEAMS, user } from '../state/model';
import { emit, go, notify, openModal, ui } from '../state/ui';

/** Ouvre le dossier d'une équipe en examen (Propositions filtré sur l'équipe, boutons Renvoyer et Valider). */
export function inspect(id:string) {
  selectTeam(id);
  ui.F = {q:'',team:id,grp:gOf(id),st:'',al:'',gf:'',anc:''};
  ui.ST = 'av';
  go('saisie');
  emit();
}
/** Confirmation de « Valider ma saisie », avec tout ce que le manager doit avoir en tête avant d'envoyer. */
export function validerSaisie(id:string, after?:()=>void) {
  const p = progress([id]);
  const remaining = p.n-p.exam, n = aTransmettre(id);
  openModal({
    title:'Valider ma saisie',
    text:`${TEAM[id].nom} · ${p.exam} sur ${p.n} salariés examinés.`,
    items:[
      n ? `${n > 1 ? n + ' propositions seront transmises' : '1 proposition sera transmise'}, brouillons compris.` : 'Aucune proposition : l’équipe sera transmise sans mesure.',
      ...rappelsValidation(id),
      ...(remaining ? [remaining > 1 ? remaining + ' salariés non examinés resteront sans proposition.' : '1 salarié non examiné restera sans proposition.'] : []),
      `La saisie sera verrouillée et transmise à ${reviewerName(reviewRoute(id)[0])}.`,
    ],
    noInput:true,ok:'Valider et verrouiller',
    onOk:() => {submitTeam(id,notify);after?.();emit();}
  });
}
function decide(id:string,back:boolean) {
  const d = dossier(id)!;
  const next = d.route[d.step+1];
  openModal({
    title:back ? 'Renvoyer au manager' : 'Valider le dossier',
    text:TEAM[id].nom + ' · ' + (back ? 'La saisie sera rouverte pour cette équipe.' : next ? 'Transmission à '+reviewerName(next) : 'Validation finale : toutes les mesures de l’équipe seront validées.'),
    items:back ? undefined : rappelsValidation(id),
    label:'Correction demandée', noInput:!back, min:back ? 5 : 0,err:'Indiquez le motif du retour.',
    ok:back ? 'Renvoyer' : next ? 'Valider et transmettre' : 'Valider le dossier et ses mesures',
    onOk:v => {reviewTeam(id,back ? v : null,notify);emit();}
  });
}
export function ReviewFlow() {
  const u=user(), mgr=u.role==='manager', home=ui.base==='accueil', table=ui.base==='saisie';
  if (!home && !table) return null;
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
        items:waiting.flatMap(id => rappelsValidation(id).map(x => TEAM[id].nom+' · '+x)),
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
      return <article className="review-item" key={id}>
        <div>
          <strong>{teamPath(id)}</strong>
          <div className="review-state">{d?.reason ? 'Correction demandée · '+d.reason :
            mine ? 'À valider · transmis par '+d?.history.at(-1)?.by :
            pending ? (mgr ? 'Saisie verrouillée · ' : '') + 'En attente · '+reviewerName(pending) :
            d ? 'Dossier et mesures validés' : `${p.exam} / ${p.n} salariés examinés`}</div>
          <details>
            <summary>Circuit de validation</summary>
            <p>Manager · {TEAM[id].mgr} → {route.map(reviewerName).join(' → ')}</p>
            {d?.history.map((h,i) => <p key={i}>{h.at} · {h.by} · {h.action}</p>)}
          </details>
        </div>
        <div className="review-actions">
          {mgr && open && !locked(id) && <button className="btn pri" onClick={()=>validerSaisie(id)}>Valider ma saisie</button>}
          {mine && !focused && <button className="btn pri" onClick={()=>inspect(id)}>Examiner le dossier</button>}
          {mine && focused && open && <>
            <button className="btn" onClick={()=>decide(id,true)}>Renvoyer au manager</button>
            <button className="btn pri" onClick={()=>decide(id,false)}>Valider le dossier</button>
          </>}
        </div>
      </article>;
    })}
  </section>;
  if (home && rows.some(id=>hierarchy(id).length>selectedPath().length)) {
    if (mgr && !rows.some(id=>dossier(id))) return null;
    return <details className="review-settings" key={u.id+JSON.stringify(selectedPath())}>
      <summary>{mgr ? 'Suivi des validations' : waiting.length+' dossier'+(waiting.length>1?'s':'')+' à valider'}</summary>
      {content}
    </details>;
  }
  return content;
}