import { useEffect, useRef } from 'react';
import { Icon } from '../components/Icon';
import { isDum, camp, canAdm, setCampStatus, setUser, user } from '../state/model';
import { connecte } from '../state/session';
import { emit, notify, ui, type AdminTab } from '../state/ui';
import { Bareme } from './admin/Bareme';
import { Campagnes } from './admin/Campagnes';
import { Delegations } from './admin/Delegations';
import { Donnees } from './admin/Donnees';
import { Droits } from './admin/Droits';
import { EnvAdmin } from './admin/EnvAdmin';
import { Param } from './admin/Param';
import { Regles } from './admin/Regles';
import { Exceptions } from './admin/Exceptions';

const TABS: [AdminTab, string][] = [
  ['campagnes', 'Campagnes'],
  ['param', 'Calendrier et dispositifs'],
  ['regles', 'Règles des mesures'],
  ['exceptions', 'Exceptions'],
  ['env', 'Enveloppes'],
  ['bareme', 'Barème'],
  ['donnees', 'Données RH'],
  ['delegations', 'Délégations'],
  ['droits', 'Droits'],
];
const PANELS: Record<AdminTab, () => React.ReactNode> = {
  campagnes: Campagnes,
  param: Param,
  regles: Regles,
  exceptions: Exceptions,
  env: EnvAdmin,
  bareme: Bareme,
  donnees: Donnees,
  delegations: Delegations,
  droits: Droits,
};

export function openCamp(id: string) {
  setCampStatus(id, 'ouverte');
  notify('Saisie ouverte : les managers peuvent préparer leurs propositions.', true);
}

export function Admin() {
  const u = user(),
    c = camp();
  const tabRef = useRef<HTMLButtonElement>(null);
  const focusTab = useRef(false);
  useEffect(() => {
    if (focusTab.current) {
      tabRef.current?.focus();
      focusTab.current = false;
    }
  });
  if (!['rh', 'dir', 'coord'].includes(u.role))
    return (
      <div className="empty">
        <h1 className="h-s">Paramètres</h1>
        <b>L’administration est réservée aux RH, à la direction et à la coordination.</b>
        {connecte() ? (
          <p>Si vous en avez besoin, demandez une habilitation à votre correspondant RH.</p>
        ) : (
          <>
            <p>Dans cette démo, vous pouvez prendre le profil RH pour la découvrir.</p>
            <button className="btn pri" onClick={asRH}>
              Passer au profil RH
            </button>
          </>
        )}
      </div>
    );
  if (isDum(u)) return <><h1>Enveloppes de ma direction</h1><EnvAdmin /></>;
  const Panel = PANELS[ui.AT] || Campagnes;
  return (
    <>
      <div className="head">
        <div>
          <h1>Paramètres</h1>
          {ui.AT !== 'env' && <p className="lede">{canAdm() ? 'Enregistrement automatique' : 'Seules les enveloppes sont modifiables.'}</p>}
        </div>
      </div>
      {c.statut === 'preparation' && canAdm() && (
        <div className="callout b">
          <Icon n="info" s={18} />
          <div style={{ flex: 1 }}>
            {c.nom} est en préparation. Les managers la verront en lecture seule tant que la saisie n’est pas ouverte.
          </div>
          <button
            className="btn sm pri"
            onClick={() => {
              openCamp(c.id);
              emit();
            }}
          >
            Ouvrir la saisie
          </button>
        </div>
      )}
      <nav className="settings-nav" aria-label="Paramètres">
        {[
          {title: 'Campagne', keys: ['param', 'regles', 'exceptions', 'campagnes']},
          {title: 'Budget', keys: ['env', 'bareme']},
          {title: 'Organisation et accès', keys: ['donnees', 'delegations', 'droits']},
        ].map(({title, keys}) => (
          <div key={title}>
            <strong>{title}</strong>
            {TABS.filter(([k]) => keys.includes(k)).map(([k, l]) => (
              <button key={k} id={`tab-${k}`} aria-pressed={ui.AT === k}
                ref={ui.AT === k ? tabRef : undefined}
                onClick={() => { ui.AT = k; focusTab.current = true; emit(); }}>{l}</button>
            ))}
          </div>
        ))}
      </nav>
      <div id="apanel" role="region" aria-labelledby={`tab-${ui.AT}`}>
        <Panel />
      </div>
    </>
  );
}

function asRH() {
  setUser('ig');
  notify('Vous consultez maintenant en tant qu’Inès Gauthier, RH.');
}
