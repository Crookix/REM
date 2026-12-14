import type { MType } from '../domain/types';
import {
  canEdit,
  gm,
  MOTIFS,
  motOf,
  plageChg,
  plageCible,
  plageOf,
  plagesCibles,
  PRIOS,
  setMot,
  setPlageCible,
  setPri,
} from '../state/model';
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

/**
 * Plage visée par un changement de GF. Le choix n'est proposé que si le nouveau GF est à cheval sur deux
 * plages ; un changement de plage s'affiche toujours, car il doit être validé par les RH.
 */
export function PlageField({ n, id, sm }: { n: string; id: string; sm?: boolean }) {
  const m = gm(n, 'gf');
  if (!m || !m.val) return null;
  const L = plagesCibles(n),
    cur = plageOf(n),
    cible = plageCible(n),
    chg = plageChg(n);
  const lib = (p: { m3e: string; min: number; max: number }) => `${p.m3e} (GF ${p.min} à ${p.max})`;
  return (
    <>
      {L.length > 1 ? (
        <select
          className={'cell sel' + (sm ? ' sm' : '')}
          id={id}
          aria-label="Plage visée"
          value={cible?.m3e || ''}
          disabled={!canEdit(n, 'gf')}
          onChange={(ev) => {
            setPlageCible(n, ev.target.value, notify);
            emit();
          }}
        >
          {L.map((p) => (
            <option key={p.m3e} value={p.m3e}>
              Plage {lib(p)}
            </option>
          ))}
        </select>
      ) : (
        cible && <span className="sub">Plage {lib(cible)}</span>
      )}
      {chg ? (
        <span className="hint w">
          {m.rhOk ? `Changement de plage ${chg.de.m3e} vers ${chg.a.m3e}, validé par les RH` : 'Changement de plage, à valider par RH'}
        </span>
      ) : (
        cur && L.length > 1 && <span className="sub">reste en plage {cur.m3e}</span>
      )}
    </>
  );
}
