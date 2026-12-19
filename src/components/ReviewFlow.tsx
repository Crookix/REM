import { enSaisie, bilanRetour, blocagesTransmission, aTransmettre, rappelsValidation, scopeTeams, selectTeam, teamPath, camp, dossier, gOf, locked, myTeams, pendingFor, progress, reviewerName, reviewRoute, reviewTeam, submitTeam, TEAM, TEAMS, user } from '../state/model';
import { emit, go, notify, openModal, ui } from '../state/ui';

/** Ouvre le dossier d'une équipe en examen (Propositions filtré sur l'équipe, actions de correction et de validation). */
export function inspect(id:string) {
  selectTeam(id);
  ui.F = {q:'',team:id,grp:gOf(id),st:'',al:'',gf:'',anc:'',age:''};
  ui.ST = 'av';
  go('saisie');
  emit();
}
/** Confirmation de « Transmettre mes propositions », avec tout ce que le manager doit avoir en tête avant d'envoyer. */
export function validerSaisie(id:string, after?:()=>void) {
  const p = progress([id]);
  const errors = blocagesTransmission(id);
  if (errors.length) {
    openModal({ title: 'Transmission bloquée', text: TEAM[id].nom, items: errors,
      noInput: true, ok: 'Revenir au dossier', onOk: () => {} });
    return;
  }
  const unchanged = !!dossier(id)?.reason && bilanRetour(id)?.changes.length === 0;
  const remaining = p.n-p.exam, n = aTransmettre(id);
  openModal({
    acknowledgement: unchanged ? 'J’ai relu le motif du retour et je maintiens mes propositions.' : undefined,
    title:unchanged ? 'Retransmettre sans modification ?' : 'Transmettre mes propositions',
    text:`${TEAM[id].nom} · ${p.exam} sur ${p.n} salariés examinés.`,
    items:[
      n ? `${n > 1 ? n + ' propositions seront transmises' : '1 proposition sera transmise'}, brouillons compris.` : 'Aucune proposition : l’équipe sera transmise sans mesure.',
      ...rappelsValidation(id).map(x => 'Information · ' + x),
      ...(remaining ? [remaining > 1 ? 'Information · ' + remaining + ' salariés non examinés resteront sans proposition.' : 'Information · 1 salarié non examiné restera sans proposition.'] : []),
      `La saisie sera verrouillée et le dossier transmis à ${reviewerName(reviewRoute(id)[0])}.`,
    ],
    noInput:true,ok:unchanged ? 'Retransmettre sans modification' : 'Confirmer la transmission',
    onOk:() => {submitTeam(id,notify,unchanged);if (!locked(id)) return false;after?.();emit();}
  });
}
function destination(id: string) {
  const d = dossier(id)!;
  const next = d.route[d.step + 1];
  return next ? reviewerName(next) : 'Validation finale';
}

function decide(id:string,back:boolean) {
  const d = dossier(id)!;
  const next = d.route[d.step+1];
  openModal({
    title:back ? 'Demander une correction' : 'Valider le dossier',
    text:TEAM[id].nom + ' · ' + (back ? 'Retour à ' + TEAM[id].mgr + ' pour correction de l’équipe entière.' : next ? 'Transmission à '+reviewerName(next) : 'Validation finale : toutes les mesures de l’équipe seront validées.'),
    items:back ? undefined : rappelsValidation(id).map(x => 'Information · ' + x),
    label:'Correction demandée au manager', noInput:!back, min:back ? 5 : 0,err:'Précisez la correction demandée en 5 caractères minimum.',
    ok:back ? 'Envoyer la demande' : next ? 'Valider et transmettre' : 'Valider le dossier et ses mesures',
    onOk:v => {reviewTeam(id,back ? v : null,notify);emit();}
  });
}
export function ReviewFlow({ showQueue = false }: { showQueue?: boolean }) {
  const u=user(), mgr=enSaisie(u), home=ui.base==='accueil', table=ui.base==='saisie';
  if (!table && !(home && showQueue)) return null;
  const ids = mgr ? myTeams(u) : TEAMS.map(t => t.id);
  const open=camp().statut==='ouverte';
  const rows=ids.filter(id => {
    if (!scopeTeams().includes(id)) return false;
    if (table && (ui.F.team ? ui.F.team !== id : ui.F.grp && gOf(id)!==ui.F.grp)) return false;
    if (mgr) return !!dossier(id) || (open && (home || table));
    return pendingFor(id)===u.id || (table && !!dossier(id) && (ui.F.team===id || dossier(id)?.route.includes(u.id)));
  });
  if (!rows.length) return null;
  const actionable = rows.filter(id => mgr ? !locked(id) : pendingFor(id) === u.id);
  const singleAction = table && actionable.length === 1;
  const waiting = open && home ? rows.filter(id => pendingFor(id) === u.id) : [];
  const content = <section className="review-list" aria-label="Validations et notifications">
    {waiting.length > 1 && <div className="review-item">
      <strong>{waiting.length} dossiers en attente · {progress(waiting).n} salariés</strong>
      <button className="btn" onClick={()=>openModal({
        title:'Valider les dossiers en attente',
        text:waiting.map(id => TEAM[id].nom+' → '+(destination(id))).join(' · '),
        items:waiting.flatMap(id => rappelsValidation(id).map(x => 'Information · ' + TEAM[id].nom+' · '+x)),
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
      const retour = bilanRetour(id);
      const focused=table && ui.F.team===id;
      const route=locked(id) ? d!.route : reviewRoute(id);
      return <article className="review-item" key={id}>
        <div>
          <strong>{teamPath(id)}</strong>
          <div className="review-state">{d?.reason ? 'Correction demandée · '+d.reason :
            mine ? 'À valider · transmis par '+d?.history.at(-1)?.by :
            pending ? (mgr ? 'Saisie verrouillée · ' : '') + 'En attente · '+reviewerName(pending) :
            d ? 'Dossier et mesures validés' : `${p.exam} / ${p.n} salariés examinés`}</div>
          {mine && open && <div>Après validation · {destination(id)}</div>}
          {retour && <div>
            {d?.reason && retour.names.length > 0 && <p>Mesures du dossier à corriger · {retour.names.join(', ')}</p>}
            {retour.changes.length ? <details open={focused}>
              <summary>Avant / après le dernier renvoi ({retour.changes.length})</summary>
              <ul>{retour.changes.map((line,i) => <li key={i}>{line}</li>)}</ul>
            </details> : <strong>Aucune modification depuis le renvoi</strong>}
          </div>}
          <details>
            <summary>Circuit de validation</summary>
            <p>Manager · {TEAM[id].mgr} → {route.map(reviewerName).join(' → ')}</p>
            {d?.history.map((h,i) => <p key={i}>{h.at} · {h.by} · {h.action}</p>)}
          </details>
        </div>
        <div className="review-actions">
          {mgr && open && !locked(id) && <button className={singleAction && p.exam === p.n ? 'btn pri' : 'btn'} onClick={()=>validerSaisie(id)}>Transmettre mes propositions</button>}
          {mine && !focused && <button className={singleAction ? "btn pri" : "btn"} onClick={()=>inspect(id)}>Examiner le dossier</button>}
          {mine && focused && open && <>
            <button className="btn" onClick={()=>decide(id,true)}>Demander une correction</button>
            <button className="btn pri" onClick={()=>decide(id,false)}>Valider le dossier</button>
          </>}
        </div>
      </article>;
    })}
  </section>;
  return content;
}