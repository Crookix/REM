import type { MType } from '../domain/types';
import { canEdit, gm, MOTIFS, motOf, PRIOS, setMot, setPri } from '../state/model';
import { emit, notify } from '../state/ui';

/** Liste du type de mesure (« Mesure à attribuer »), active une fois la mesure proposée. */
export function MotSelect({ n, t, id, label, sm }: { n: string; t: MType; id: string; label: string; sm?: boolean }) {
  const m = gm(n, t),
    l = MOTIFS[t]!;
  return (
    <select
      className={'cell sel' + (sm ? ' sm' : '')}
      id={id}
      aria-label={label}
      value={m ? motOf(m)!.v : l[0].v}
      disabled={!m || !m.val || !canEdit(n, t)}
      onChange={(ev) => {
        setMot(n, t, ev.target.value, notify);
        emit();
      }}
    >
      {l.map((o) => (
        <option key={o.v} value={o.v}>
          {o.l}
        </option>
      ))}
    </select>
  );
}


/** Priorité d'un avancement : obligatoire pour transmettre. P2 et P3 restent hors enveloppe. */
export function PriSelect({ n, t, id, label, sm }: { n: string; t: MType; id: string; label: string; sm?: boolean }) {
  const m = gm(n, t),
    on = !!(m && m.val);
  return (
    <select
      className={'cell sel' + (sm ? ' sm' : '') + (on && !m!.pri ? ' need' : '')}
      id={id}
      aria-label={label}
      aria-invalid={on && !m!.pri ? true : undefined}
      value={(on && m!.pri) || ''}
      disabled={!on || !canEdit(n, t)}
      onChange={(ev) => {
        setPri(n, t, ev.target.value, notify);
        emit();
      }}
    >
      <option value="" disabled>
        {on ? 'Priorité à choisir' : 'Priorité'}
      </option>
      {PRIOS.map((o) => (
        <option key={o.v} value={o.v}>
          {o.l}
        </option>
      ))}
    </select>
  );
}
