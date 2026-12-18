import { useEffect, useState } from 'react';
import type { MType } from '../domain/types';
import {
  canEdit,
  excs,
  excTxt,
  gm,
  MOTIFS,
  motOf,
  plageChg,
  plageCible,
  plageOf,
  plagesCibles,
  PRIOS,
  setDate,
  setMot,
  Y,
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
        cible && <span className="text-note">Plage {lib(cible)}</span>
      )}
      {chg ? (
        <span className="hint w">
          {m.rhOk ? `Changement de plage ${chg.de.m3e} vers ${chg.a.m3e}, validé par les RH` : 'Changement de plage, à valider par RH'}
        </span>
      ) : (
        cur && L.length > 1 && <span className="text-note">reste en plage {cur.m3e}</span>
      )}
    </>
  );
}

/**
 * Date d'effet d'une mesure. Vide = à saisir (NR mobilité, changement de GF) : le champ est signalé.
 * mois : NR mobilité, saisie d'un mois, l'effet est toujours le 1er.
 */
export function DateField({
  id,
  value,
  types,
  n,
  disabled,
  mois,
  sm,
  label,
}: {
  id: string;
  value: string;
  types: MType[];
  n: string;
  disabled: boolean;
  mois?: boolean;
  sm?: boolean;
  label?: string;
}) {
  const shown = mois ? value.slice(0, 7) : value;
  const [v, setV] = useState(shown);
  useEffect(() => setV(shown), [shown]);
  const lo = mois ? `${Y()}-01` : `${Y()}-01-01`,
    hi = mois ? `${Y()}-12` : `${Y()}-12-31`;
  const save = () => {
    if (v === shown) return;
    if (!v || v < lo || v > hi) {
      setV(shown);
      notify(`Choisissez une date en ${Y()}.`);
      return;
    }
    setDate(n, types, mois ? v + '-01' : v, notify);
    emit();
  };
  const need = !disabled && !value;
  return (
    <input
      type={mois ? 'month' : 'date'}
      className={'cell d' + (sm ? ' sm' : '') + (need ? ' need' : '')}
      id={id}
      aria-label={label}
      aria-invalid={need || undefined}
      title={need ? 'Date d’effet à saisir' : undefined}
      placeholder={mois ? 'aaaa-mm' : undefined}
      value={v}
      min={lo}
      max={hi}
      disabled={disabled}
      onChange={(e) => setV(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === 'Enter' && save()}
    />
  );
}

/** Repère des exceptions RH d'un salarié, avec leur détail au survol. */
export function ExcBadge({ n }: { n: string }) {
  const l = excs(n);
  if (!l.length) return null;
  return (
    <span className="exc-b" title={l.map((x) => `${excTxt(x)} (${x.motif})`).join('\n')}>
      {l.length} exception{l.length > 1 ? 's' : ''} RH
    </span>
  );
}
