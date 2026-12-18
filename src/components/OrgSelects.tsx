import type { Employee, Team } from '../domain/types';
import { E, EMP, ENTITE, grps, orgSet, TEAMS } from '../state/model';
import { emit, notify } from '../state/ui';

const set = (kind: 'mv' | 'tg' | 'tm' | 'mg', k: string, v: string) => {
  orgSet(kind, k, v, notify);
  emit();
};

/** Manager d'une équipe : choisi parmi ses salariés. */
export function MgrSelect({ t, cls = 'osel b' }: { t: Team; cls?: string }) {
  const mg = E.filter((e) => e.team === t.id)
    .map((e) => e.nom)
    .sort((a, b) => a.localeCompare(b));
  if (!mg.includes(t.mgr)) mg.unshift(t.mgr);
  return (
    <select
      id={`mg-${t.id}`}
      className={cls}
      aria-label={`Manager de ${t.nom}`}
      value={t.mgr}
      onChange={(e) => set('mg', t.id, e.target.value)}
    >
      {mg.map((n) => (
        <option key={n}>{n}</option>
      ))}
    </select>
  );
}

/** Regroupement (SDUM, DUM ou pôle) d'une équipe. */
export function GrpSelect({ t, cls = 'osel' }: { t: Team; cls?: string }) {
  return (
    <select
      className={cls}
      aria-label={`Direction de ${t.nom}`}
      value={t.grp || ENTITE}
      onChange={(e) => set('tg', t.id, e.target.value)}
    >
      {grps().map((g) => (
        <option key={g}>{g}</option>
      ))}
    </select>
  );
}

/** Équipe d'un salarié. */
export function TeamSelect({ e, cls = 'osel s' }: { e: Employee; cls?: string }) {
  return (
    <select
      id={`mv-${e.nni}`}
      className={cls}
      aria-label={`Équipe de ${e.nom}`}
      value={e.team}
      onChange={(ev) => set('mv', e.nni, ev.target.value)}
    >
      {TEAMS.map((x) => (
        <option key={x.id} value={x.id}>
          {x.nom}
        </option>
      ))}
    </select>
  );
}

/**
 * Choix d'un salarié du fichier par son nom ou son NNI (Direction, responsable de direction, chef de service),
 * qu'il manage une équipe ou non. Le choix part dès qu'un salarié de la liste est reconnu.
 */
export function PersonPicker({ label, current, onPick, cls = 'osel' }: { label: string; current?: string; onPick: (nni: string) => void; cls?: string }) {
  return (
    <span className="pp-wrap">
      {current ? <b>{current}</b> : <i>À affecter</i>}
      <input
        type="search"
        className={cls + ' pp'}
        list="pp-salaries"
        autoComplete="off"
        aria-label={label}
        placeholder={current ? 'Changer : nom ou NNI' : 'Nom ou NNI'}
        onChange={(ev) => {
          const v = ev.target.value.trim();
          const nni = /\(([^()]+)\)\s*$/.exec(v)?.[1] || v.toUpperCase();
          if (EMP[nni]) {
            ev.target.value = '';
            onPick(nni);
          }
        }}
      />
    </span>
  );
}
/** Liste des salariés proposée par PersonPicker : à placer une fois par écran. */
export function SalariesList() {
  return (
    <datalist id="pp-salaries">
      {E.map((x) => (
        <option key={x.nni} value={`${x.nom} (${x.nni})`} />
      ))}
    </datalist>
  );
}
