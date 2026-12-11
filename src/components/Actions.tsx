import type { Measure } from '../domain/types';
import { alertOpen, alerts, EMP, rhFlag, rhOk, S, sendBack, TYPES, user, validate } from '../state/model';
import { emit, notify, openFiche, openModal } from '../state/ui';

/** Actions possibles sur une mesure selon le profil : la direction valide ou renvoie, les RH contrôlent. */
export function hasActions(m: Measure) {
  const r = user().role;
  return (r === 'dir' && m.st === 'transmise') || (r === 'rh' && m.st !== 'validee');
}

export function askValidate(k: string) {
  const m = S.m[k];
  if (alertOpen(m))
    openModal({
      title: 'Outrepasser l’alerte RH',
      text: alerts(m).join(' '),
      label: 'Justification (obligatoire, conservée dans l’historique)',
      ok: 'Valider avec cette justification',
      min: 10,
      err: 'Indiquez au moins 10 caractères pour justifier la décision.',
      onOk: (v) => {
        validate(k, v, notify);
        emit();
      },
    });
  else {
    validate(k, undefined, notify);
    emit();
  }
}

export function askSendBack(k: string) {
  const m = S.m[k];
  openModal({
    title: 'Renvoyer au manager',
    text: `${EMP[m.nni].nom}, ${TYPES[m.t].lib.toLowerCase()}`,
    label: 'Ce que le manager doit corriger',
    ok: 'Renvoyer',
    min: 5,
    err: 'Précisez ce qui doit être corrigé.',
    onOk: (v) => {
      sendBack(k, v, notify);
      emit();
    },
  });
}

export function askFlag(k: string) {
  const m = S.m[k];
  openModal({
    title: 'Signaler une anomalie',
    text: `${EMP[m.nni].nom}, ${TYPES[m.t].lib.toLowerCase()}`,
    label: 'Anomalie constatée',
    ok: 'Signaler',
    min: 5,
    err: 'Décrivez l’anomalie en quelques mots.',
    onOk: (v) => {
      rhFlag(k, v, notify);
      emit();
    },
  });
}

/**
 * Boutons d'action d'une mesure. Dans la fiche (inFiche), « Modifier » ferme la fiche
 * pour revenir au tableau.
 */
export function Actions({ m, inFiche, onClose }: { m: Measure; inFiche?: boolean; onClose?: () => void }) {
  const r = user().role,
    k = m.nni + ':' + m.t;
  const out = [];
  if (r === 'dir' && m.st === 'transmise') {
    out.push(
      <button key="val" className="btn sm pri" onClick={() => askValidate(k)}>
        {alertOpen(m) ? 'Valider malgré l’alerte' : 'Valider'}
      </button>,
      <button key="back" className="btn sm" onClick={() => askSendBack(k)}>
        Renvoyer
      </button>,
      inFiche ? (
        <button key="mod" className="btn sm" onClick={onClose}>
          Modifier dans le tableau
        </button>
      ) : (
        <button key="mod" className="btn sm" onClick={() => openFiche(m.nni)}>
          Modifier
        </button>
      ),
    );
  }
  if (r === 'rh' && m.st !== 'validee') {
    if (!m.rhOk && !m.rh)
      out.push(
        <button
          key="ok"
          className="btn sm"
          onClick={() => {
            rhOk(k, notify);
            emit();
          }}
        >
          Conforme
        </button>,
      );
    out.push(
      <button key="flag" className="btn sm" onClick={() => askFlag(k)}>
        Signaler
      </button>,
    );
  }
  if (!out.length)
    return inFiche ? null : (
      <span className="mut" style={{ fontSize: 13 }}>
        Aucune action
      </span>
    );
  return <>{out}</>;
}
