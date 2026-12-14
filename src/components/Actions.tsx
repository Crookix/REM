import type { Measure } from '../domain/types';
import { lc } from '../domain/format';
import { alertOpen, alerts, EMP, plageChg, rhFlag, rhOk, S, sendBack, TYPES, user, validate } from '../state/model';
import { emit, notify, openModal } from '../state/ui';

/** Actions possibles sur une mesure selon le profil : la direction valide ou renvoie, les RH contrôlent. */
export function hasActions(m: Measure) {
  const r = user().role;
  return (r === 'dir' && m.st === 'transmise') || (r === 'rh' && m.st !== 'validee' && m.st !== 'brouillon');
}

export function askValidate(k: string) {
  const m = S.m[k];
  if (alertOpen(m))
    openModal({
      title: 'Valider malgré l’alerte RH',
      text: `${EMP[m.nni].nom}, ${lc(TYPES[m.t].lib)}. ${alerts(m).join(' ')}`,
      label: 'Justification, gardée dans l’historique de la mesure',
      ok: 'Valider avec cette justification',
      min: 10,
      err: 'Écrivez au moins 10 caractères pour justifier la décision.',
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
    text: `${EMP[m.nni].nom}, ${lc(TYPES[m.t].lib)}. Le manager verra votre message et pourra corriger puis transmettre de nouveau.`,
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
    text: `${EMP[m.nni].nom}, ${lc(TYPES[m.t].lib)}. La direction et le manager verront l’anomalie sur la mesure.`,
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
 * Boutons d'action d'une mesure. Pour modifier une proposition, la direction ouvre la fiche du salarié :
 * elle s'y modifie sur place.
 */
export function Actions({ m }: { m: Measure; inFiche?: boolean }) {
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
    );
  }
  if (r === 'rh' && m.st !== 'validee' && m.st !== 'brouillon') {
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
          {m.t === 'gf' && plageChg(m.nni) ? 'Valider le changement de plage' : 'Conforme'}
        </button>,
      );
    out.push(
      <button key="flag" className="btn sm" onClick={() => askFlag(k)}>
        Signaler
      </button>,
    );
  }
  if (!out.length) return null;
  return <>{out}</>;
}
