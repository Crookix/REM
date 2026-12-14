import { useEffect, useRef } from 'react';
import { Icon } from '../components/Icon';
import { isDum, camp, canAdm, setCampStatus, setUser, user } from '../state/model';
import { connecte } from '../state/session';
import { emit, notify, ui, type AdminTab } from '../state/ui';
import { Alertes } from './admin/Alertes';
import { Campagne } from './admin/Campagne';
import { Codes } from './admin/Codes';
import { Delegations } from './admin/Delegations';
import { Donnees } from './admin/Donnees';
import { Droits } from './admin/Droits';
import { EnvAdmin } from './admin/EnvAdmin';
import { Exceptions } from './admin/Exceptions';
import { Historique } from './admin/Historique';
import { Mesures } from './admin/Mesures';
import { Referentiels } from './admin/Referentiels';

/** Les rubriques, dans l'ordre où les RH s'en servent, avec ce qu'on y trouve. */
const TABS: Record<AdminTab, { l: string; d: string; P: () => React.ReactNode }> = {
  campagne: { l: 'Campagne', d: 'Nom, calendrier et statut de la campagne.', P: Campagne },
  mesures: {
    l: 'Mesures salariales',
    d: 'Pour chaque mesure : date d’effet, enveloppe, éligibilité et taux par défaut.',
    P: Mesures,
  },
  env: { l: 'Enveloppes', d: 'Ce que chaque direction et chaque équipe peut attribuer.', P: EnvAdmin },
  exceptions: { l: 'Exceptions salariés', d: 'Les salariés qui sortent des règles, avec leur motif.', P: Exceptions },
  alertes: { l: 'Alertes', d: 'Les salariés à regarder en priorité : sans NR ou dans le même GF depuis longtemps.', P: Alertes },
  referentiels: {
    l: 'Référentiels',
    d: 'Grille IEG, SNB, plages de GF, assiette des primes et valeur du JDD.',
    P: Referentiels,
  },
  donnees: { l: 'Imports et organisation', d: 'Extraction RH, équipes, managers et N+1.', P: Donnees },
  delegations: { l: 'Délégations', d: 'Qui voit quoi, et les délégations de saisie.', P: Delegations },
  droits: { l: 'Droits', d: 'Qui peut faire quoi dans l’application.', P: Droits },
  codes: { l: 'Codes d’export', d: 'Codes transmis aux SI de paie pour chaque mesure.', P: Codes },
  historique: { l: 'Historique', d: 'Tous les changements de paramétrage de la campagne.', P: Historique },
};
const GROUPS: { title: string; keys: AdminTab[] }[] = [
  { title: 'Campagne', keys: ['campagne', 'mesures', 'env', 'exceptions', 'alertes'] },
  { title: 'Référentiels', keys: ['referentiels'] },
  { title: 'Administration', keys: ['donnees', 'delegations', 'droits', 'codes', 'historique'] },
];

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
  if (isDum(u))
    return (
      <>
        <h1>Enveloppes de ma direction</h1>
        <EnvAdmin />
      </>
    );
  const tab = TABS[ui.AT] ? ui.AT : 'campagne',
    T = TABS[tab];
  return (
    <>
      <div className="head">
        <div>
          <h1>Paramètres</h1>
          <p className="lede">
            {canAdm() ? 'Chaque changement est enregistré tout de suite.' : 'Seules les enveloppes sont modifiables.'}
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
      {c.statut === 'ouverte' && canAdm() && tab !== 'historique' && (
        <div className="callout w">
          <Icon n="alert" s={18} />
          <div style={{ flex: 1 }}>
            La saisie est ouverte : un changement s’applique tout de suite aux managers. Il est tracé dans l’historique.
          </div>
          <button
            className="btn sm"
            onClick={() => {
              ui.AT = 'historique';
              emit();
            }}
          >
            Voir l’historique
          </button>
        </div>
      )}
      <nav className="settings-nav" aria-label="Paramètres">
        {GROUPS.map(({ title, keys }) => (
          <div key={title}>
            <strong>{title}</strong>
            {keys.map((k) => (
              <button
                key={k}
                id={`tab-${k}`}
                aria-pressed={tab === k}
                ref={tab === k ? tabRef : undefined}
                onClick={() => {
                  ui.AT = k;
                  focusTab.current = true;
                  emit();
                }}
              >
                {TABS[k].l}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div id="apanel" role="region" aria-labelledby={`tab-${tab}`}>
        <p className="lede mt0" style={{ marginBottom: 18 }}>
          <b>{T.l}</b> · {T.d}
        </p>
        <T.P />
      </div>
    </>
  );
}

function asRH() {
  setUser('ig');
  notify('Vous consultez maintenant en tant qu’Inès Gauthier, RH.');
}
