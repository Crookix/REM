import { useMemo, useRef, useState } from 'react';
import { ini } from '../domain/format';
import { selectTeam, teamPath, scopeEmps, scopeTeams, TEAM, user, isDum, myTeams } from '../state/model';
import { emit, go, navFor, openFiche, ui } from '../state/ui';
import { Icon } from './Icon';
import { useFocusTrap } from './useFocusTrap';

interface Opt {
  id: string;
  grp: string;
  l: string;
  sub: string;
  av?: string;
  run: () => void;
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

export function openSearch() {
  ui.pal = true;
  emit();
}
const close = () => {
  ui.pal = false;
  emit();
};

/**
 * Recherche rapide (Ctrl K ou /) : un salarié, une équipe ou un écran, dans le périmètre de la personne.
 * Combobox avec liste : flèches pour se déplacer, Entrée pour ouvrir, Échap pour fermer.
 */
export function Search() {
  const ref = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  useFocusTrap(ref, true, 'input');
  const opts = useMemo<Opt[]>(() => {
    const t = norm(q.trim());
    const emps = scopeEmps()
      .filter((e) => !t || norm(e.nom + ' ' + e.nni + ' ' + e.poste).includes(t))
      .slice(0, t ? 8 : 5)
      .map<Opt>((e) => ({
        id: 'e-' + e.nni,
        grp: 'Salariés',
        l: e.nom,
        sub: `${e.poste}, ${TEAM[e.team].nom}`,
        av: ini(e.nom),
        run: () => openFiche(e.nni),
      }));
    const teams = scopeTeams()
      .filter((id) => !t || norm(teamPath(id) + ' ' + TEAM[id].mgr).includes(t))
      .slice(0, 4)
      .map<Opt>((id) => ({
        id: 't-' + id,
        grp: 'Équipes',
        l: TEAM[id].nom,
        sub: teamPath(id) + ' · ' + TEAM[id].mgr,
        run: () => {
          selectTeam(id);
          ui.F.team = id;
          ui.F.grp = TEAM[id].grp;
          go('saisie');
        },
      }));
    const pages = navFor(user().role, isDum(user()), myTeams(user()).length > 0)
      .flatMap((s) => s.items)
      .filter((p) => !t || norm(p.l).includes(t) || (p.id === 'bilan' && 'reportings'.includes(t)))
      .map<Opt>((p) => ({ id: 'p-' + p.id, grp: 'Écrans', l: p.l, sub: '', run: () => go(p.id) }));
    return [...emps, ...teams, ...pages];
  }, [q]);
  const cur = Math.min(i, Math.max(0, opts.length - 1));
  const pick = (o?: Opt) => {
    if (!o) return;
    close();
    o.run();
  };
  let lastGrp = '';
  return (
    <div className="pal" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="pal-box" ref={ref} role="dialog" aria-modal="true" aria-label="Recherche rapide">
        <div className="pal-in">
          <Icon n="search" s={20} />
          <input
            role="combobox"
            aria-expanded="true"
            aria-controls="pal-list"
            aria-autocomplete="list"
            aria-activedescendant={opts[cur] ? 'po-' + opts[cur].id : undefined}
            aria-label="Rechercher un salarié, une équipe ou un écran"
            placeholder="Rechercher un salarié, une équipe, un écran"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setI(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setI((cur + 1) % Math.max(1, opts.length));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setI((cur - 1 + opts.length) % Math.max(1, opts.length));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                pick(opts[cur]);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                close();
              }
            }}
          />
        </div>
        <ul className="pal-list" id="pal-list" role="listbox" aria-label="Résultats">
          {opts.length === 0 && (
            <li className="pal-grp" role="presentation">
              Rien ne correspond à « {q} » dans votre périmètre.
            </li>
          )}
          {opts.map((o, k) => {
            const head = o.grp !== lastGrp;
            lastGrp = o.grp;
            return [
              head ? (
                <li key={'g' + o.grp} className="pal-grp" role="presentation">
                  {o.grp}
                </li>
              ) : null,
              <li
                key={o.id}
                id={'po-' + o.id}
                role="option"
                aria-selected={k === cur}
                className="pal-opt"
                onMouseMove={() => k !== cur && setI(k)}
                onClick={() => pick(o)}
              >
                {o.av ? (
                  <span className="av" aria-hidden="true">
                    {o.av}
                  </span>
                ) : null}
                <span>
                  {o.l}
                  {o.sub && <span className="text-note">{o.sub}</span>}
                </span>
              </li>,
            ];
          })}
        </ul>
        <div className="pal-foot" aria-hidden="true">
          <span>↑ ↓ pour choisir</span>
          <span>Entrée pour ouvrir</span>
          <span>Échap pour fermer</span>
        </div>
      </div>
    </div>
  );
}
