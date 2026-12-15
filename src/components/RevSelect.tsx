import { useApp, emit, notify } from '../state/ui';
import { EMP, camp, liveMeasures, locked, myTeams, revMode, setRev, user, type RevMode } from '../state/model';

/** Le manager peut-il changer l'examen de ce salarié ? */
export const canRev = (n: string) =>
  !locked(EMP[n].team) && myTeams(user()).includes(EMP[n].team) && camp().statut === 'ouverte';

/** Liste déroulante de l'examen par le manager : À examiner, Sans mesure (sans proposition), Validé. */
export function RevSelect({ n, label }: { n: string; label?: string }) {
  useApp();
  const has = liveMeasures(n).length > 0,
    v = has ? revMode(n) : revMode(n) ? 'none' : '';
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
      {has ? <option value="ok">Validé</option> : <option value="none">Sans mesure</option>}
    </select>
  );
}
