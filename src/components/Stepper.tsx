import { useEffect, useState } from 'react';
import { num } from '../domain/format';
import { Icon } from './Icon';

/**
 * Nombre entier borné, avec − et + : on ne peut pas sortir des bornes.
 * Flèches haut et bas au clavier ; une valeur tapée s'enregistre à la sortie du champ ou avec Entrée.
 */
export function Stepper({
  id,
  value,
  min = 0,
  max = 5,
  disabled,
  label,
  big,
  onCommit,
}: {
  id?: string;
  value: number;
  min?: number;
  max?: number;
  disabled?: boolean;
  label: string;
  big?: boolean;
  onCommit: (v: number) => void;
}) {
  const [v, setV] = useState(String(value));
  useEffect(() => setV(String(value)), [value]);
  const put = (x: number) => {
    const c = Math.max(min, Math.min(max, Math.round(x)));
    setV(String(c));
    if (c !== value) onCommit(c);
  };
  const cls = 'stepper' + (big ? ' lg' : '') + (disabled ? ' off' : value ? ' on' : '');
  return (
    <span className={cls}>
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Retirer un, ${label}`}
        disabled={disabled || value <= min}
        onClick={() => put(value - 1)}
      >
        <Icon n="minus" s={big ? 18 : 15} />
      </button>
      <input
        id={id}
        role="spinbutton"
        inputMode="numeric"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        value={v}
        disabled={disabled}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => v !== String(value) && put(num(v))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            put(value + 1);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            put(value - 1);
          } else if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Ajouter un, ${label}`}
        disabled={disabled || value >= max}
        onClick={() => put(value + 1)}
      >
        <Icon n="plus" s={big ? 18 : 15} />
      </button>
    </span>
  );
}
