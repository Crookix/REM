import type { Measure } from '../domain/types';
import { lc } from '../domain/format';
import { EMP, libMesure, plageChg, refC, rhFlag, rhOk, user } from '../state/model';
import { emit, notify, openModal } from '../state/ui';

/** Seuls gestes restant sur une mesure isolée : les RH valident un changement de plage ou signalent une anomalie. */
const rhCan = (m: Measure) => user().role === 'rh' && m.st !== 'validee' && m.st !== 'brouillon';
const plageAValider = (m: Measure) => m.t === 'gf' && !!m.val && !m.rhOk && !!plageChg(m.nni);

export function hasActions(m: Measure) {
  return rhCan(m);
}

export function askFlag(k: string, m: Measure) {
  openModal({
    title: 'Signaler une anomalie',
    text: `${EMP[m.nni].nom}, ${lc(libMesure(m.nni, m.t))}. Le circuit de validation et le manager verront l’anomalie sur la mesure.`,
    choices: refC().motifs,
    choiceLabel: 'Motif',
    label: 'Précision',
    ok: 'Signaler',
    min: 5,
    err: 'Choisissez un motif ou décrivez l’anomalie en quelques mots.',
    onOk: (v, motif) => {
      rhFlag(k, motif ? (v ? `${motif} : ${v}` : motif) : v, notify);
      emit();
    },
  });
}

/** Boutons d'action d'une mesure (RH uniquement). Les mesures se valident avec le dossier de l'équipe. */
export function Actions({ m }: { m: Measure; inFiche?: boolean }) {
  if (!rhCan(m)) return null;
  const k = m.nni + ':' + m.t;
  return (
    <>
      {plageAValider(m) && (
        <button
          className="btn sm"
          onClick={() => {
            rhOk(k, notify);
            emit();
          }}
        >
          Valider le changement de plage
        </button>
      )}
      <button className="btn sm" onClick={() => askFlag(k, m)}>
        Signaler
      </button>
    </>
  );
}
