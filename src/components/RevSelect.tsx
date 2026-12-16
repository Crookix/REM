import { useApp, emit, notify } from '../state/ui';
import { EMP, camp, liveMeasures, locked, myTeams, revMode, setRev, user, type RevMode } from '../state/model';

/** Le manager peut-il changer l'examen de ce salarié ? */
export const canRev = (n: string) =>
  !locked(EMP[n].team) && myTeams(user()).includes(EMP[n].team) && camp().statut === 'ouverte';

/**
 * Liste déroulante de l'examen par le manager, tant que le salarié n'a aucune mesure :
 * À examiner ou Sans mesure. Dès qu'une mesure existe, le salarié est examiné et la liste disparaît.
 */
export function RevSelect({ n, label }: { n: string; label?: string }) {
  useApp();
  if (liveMeasures(n).length > 0) return null;
  const v = revMode(n) ? 'none' : '';
  return (
    <select
      className="revsel"
      aria-label={label || `Examen de ${EMP[n].nom}`}
      value={v}
      onChange={(ev) => {
        setRev(n, ev.target.value as RevMode, notify);
        emit();
      }}
    >
      <option value="">À examiner</option>
      <option value="none">Sans mesure</option>
    </select>
  );
}
