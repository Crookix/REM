import { useEffect, useState, type InputHTMLAttributes } from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'defaultValue'> & {
  value: string | number;
  /** Appelé quand la saisie est validée (sortie du champ ou Entrée), si la valeur a changé. */
  onCommit: (v: string) => void;
};

/**
 * Champ qui n'enregistre qu'à la validation, comme l'événement « change » natif
 * de la maquette : on peut taper librement, la valeur part à la sortie du champ.
 */
export function CommitInput({ value, onCommit, onKeyDown, onBlur, ...rest }: Props) {
  const [v, setV] = useState(String(value));
  useEffect(() => setV(String(value)), [value]);
  return (
    <input
      {...rest}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={(e) => {
        if (v !== String(value)) {
          onCommit(v);
          setV(String(value));
        }
        onBlur?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        onKeyDown?.(e);
      }}
    />
  );
}
