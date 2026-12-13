import { useEffect, useRef } from 'react';
import { Icon } from '../components/Icon';
import { camp, canAdm, setCampStatus, setUser, STATUTS, user } from '../state/model';
import { connecte } from '../state/session';
import { emit, notify, ui, type AdminTab } from '../state/ui';
import { Bareme } from './admin/Bareme';
import { Campagnes } from './admin/Campagnes';
import { Delegations } from './admin/Delegations';
import { Donnees } from './admin/Donnees';
import { Droits } from './admin/Droits';
import { EnvAdmin } from './admin/EnvAdmin';
import { Param } from './admin/Param';

const TABS: [AdminTab, string][] = [
  ['campagnes', 'Campagnes'],
  ['param', 'Paramétrage'],
  ['env', 'Enveloppes'],
  ['bareme', 'Barème'],
  ['donnees', 'Données et rattachements'],
  ['delegations', 'Délégations'],
  ['droits', 'Droits'],
];
const PANELS: Record<AdminTab, () => React.ReactNode> = {
  campagnes: Campagnes,
  param: Param,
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
        <h1 className="h-s">Administration</h1>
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
  const Panel = PANELS[ui.AT] || Campagnes;
  return (
    <>
      <div className="head">
        <div>
          <h1>Administration</h1>
          <p className="lede">
            Vous travaillez sur <b>{c.nom}</b>, {STATUTS[c.statut].toLowerCase()}.{' '}
            {canAdm()
              ? 'Chaque modification est enregistrée immédiatement et peut être annulée.'
              : u.role === 'dir'
                ? 'Vous pouvez ajuster les enveloppes ; le reste du paramétrage est géré par les RH.'
                : ''}
          </p>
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
      <div className="atabs" role="tablist" aria-label="Rubriques d’administration">
        {TABS.map(([k, l]) => (
          <button
            key={k}
            role="tab"
            id={`tab-${k}`}
            aria-selected={ui.AT === k}
            aria-controls="apanel"
            tabIndex={ui.AT === k ? 0 : -1}
            ref={ui.AT === k ? tabRef : undefined}
            onClick={() => {
              ui.AT = k;
              focusTab.current = true;
              emit();
            }}
          >
            {l}
          </button>
        ))}
      </div>
      <div id="apanel" role="tabpanel" aria-labelledby={`tab-${ui.AT}`}>
        <Panel />
      </div>
    </>
  );
}

function asRH() {
  setUser('ig');
  notify('Vous consultez maintenant en tant qu’Inès Gauthier, RH.');
}
