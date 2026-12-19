import { useEffect } from 'react';
import { Icon } from '../components/Icon';
import { isDum, camp, canAdm, setCampStatus, setUser, user } from '../state/model';
import { connecte } from '../state/session';
import { adminHash, emit, goAdmin, notify, ui, type AdminTab } from '../state/ui';
import { Alertes } from './admin/Alertes';
import { Campagne } from './admin/Campagne';
import { Codes } from './admin/Codes';
import { Codir } from './admin/Codir';
import { Delegations } from './admin/Delegations';
import { Donnees } from './admin/Donnees';
import { Droits } from './admin/Droits';
import { Editions } from './admin/Editions';
import { EnvAdmin } from './admin/EnvAdmin';
import { Profils } from './admin/Profils';
import { Historique } from './admin/Historique';
import { Mesures } from './admin/Mesures';
import { Referentiels } from './admin/Referentiels';

/** Les rubriques, dans l'ordre où les RH s'en servent, avec ce qu'on y trouve. */
const TABS: Record<AdminTab, { l: string; d: string; P: () => React.ReactNode }> = {
  campagne: { l: 'Calendrier et statut', d: 'Nom, calendrier et statut de la campagne.', P: Campagne },
  mesures: {
    l: 'Mesures salariales',
    d: 'Pour chaque mesure : date d’effet, enveloppe, éligibilité et taux par défaut.',
    P: Mesures,
  },
  env: { l: 'Répartition des enveloppes', d: 'Définissez les dotations des directions et des équipes.', P: EnvAdmin },
  profils: {
    l: 'Primes et profils',
    d: 'Le catalogue des primes, les profils de salariés qui y donnent droit et les salariés de chaque profil.',
    P: Profils,
  },
  alertes: { l: 'Alertes', d: 'Les salariés à regarder en priorité : sans NR ou dans le même GF depuis longtemps.', P: Alertes },
  referentiels: {
    l: 'Référentiels',
    d: 'Fichier Paramètre : SNB et barème, taux des primes, NR par GF, plages, repères RH, tranches d’âge, motifs.',
    P: Referentiels,
  },
  donnees: { l: 'Imports et organisation', d: 'Extraction RH, équipes, managers et N+1.', P: Donnees },
  codir: { l: 'CODIR', d: 'Responsable de chaque direction : valide et répartit les NR.', P: Codir },
  delegations: { l: 'Délégations', d: 'Qui voit quoi, et les délégations de saisie.', P: Delegations },
  droits: { l: 'Droits', d: 'Qui peut faire quoi dans l’application.', P: Droits },
  editions: {
    l: 'Bordereaux et faits générateurs',
    d: 'Bordereaux des CSP par date de session et fichiers numérotés pour le SI de paie (ACR, ACRNS, EVIC, JDD).',
    P: Editions,
  },
  codes: { l: 'Codes d’export', d: 'Codes transmis aux SI de paie pour chaque mesure.', P: Codes },
  historique: { l: 'Historique', d: 'Tous les changements de paramétrage de la campagne.', P: Historique },
};
export const ADMIN_GROUPS: { title: string; description: string; keys: AdminTab[] }[] = [
  {
    title: 'Campagne',
    description: 'Fixez les échéances, les règles des mesures salariales et les seuils d’alerte.',
    keys: ['campagne', 'mesures', 'alertes', 'editions'],
  },
  {
    title: 'Budget',
    description: 'Répartissez les enveloppes entre les directions et les équipes.',
    keys: ['env'],
  },
  {
    title: 'Organisation',
    description: 'Importez les données RH et définissez les profils de primes, les rattachements, les délégations et les droits.',
    keys: ['donnees', 'profils', 'codir', 'delegations', 'droits'],
  },
  {
    title: 'Référentiels et traçabilité',
    description: 'Consultez les règles de calcul, les codes d’export et l’historique des paramètres.',
    keys: ['referentiels', 'codes', 'historique'],
  },
];

export const ADMIN_LABEL = Object.fromEntries(Object.entries(TABS).map(([k, v]) => [k, v.l])) as Record<AdminTab, string>;

export function openCamp(id: string) {
  setCampStatus(id, 'ouverte');
  notify('Saisie ouverte : les managers peuvent préparer leurs propositions.', true);
}

function AdminNav({ tab }: { tab: AdminTab }) {
  return (
    <nav className="atabs" aria-label="Rubriques des paramètres">
      <label className="field atabs-sel" htmlFor="a-rub">
        Rubrique
        <select id="a-rub" value={tab} onChange={(e) => goAdmin(e.target.value as AdminTab)}>
          {ADMIN_GROUPS.map((g) => (
            <optgroup key={g.title} label={g.title}>
              {g.keys.map((k) => (
                <option key={k} value={k}>
                  {TABS[k].l}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
    </nav>
  );
}

export function Admin() {
  const u = user(),
    c = camp();
  const permis = ['rh', 'dir'].includes(u.role) && !isDum(u),
    tab: AdminTab = TABS[ui.AT] ? ui.AT : 'campagne';
  // l'adresse suit la rubrique affichée, même ouverte autrement (changement de profil…)
  useEffect(() => {
    const want = '#' + adminHash(tab);
    if (permis && ui.base === 'admin' && location.hash !== want) history.replaceState(null, '', want);
  });
  if (!['rh', 'dir'].includes(u.role))
    return (
      <div className="empty">
        <h1 className="h-s">Paramètres</h1>
        <b>L’administration est réservée aux RH et à la direction.</b>
        {connecte() ? (
          <p>Si vous en avez besoin, demandez une habilitation à votre correspondant RH.</p>
        ) : (
          <>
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
        <div className="head">
          <div>
            <h1>Répartition NR</h1>
          </div>
        </div>
        <EnvAdmin />
      </>
    );
  const T = TABS[tab];
  const group = ADMIN_GROUPS.find((g) => g.keys.includes(tab))!;
  return (
    <>
      <div className="head">
        <div>
          <p className="crumb">Paramètres › <strong className="admin-category">{group.title}</strong></p>
          <h1>{T.l}</h1>
          <p className="lede">{tab === 'env' ? (c.statut === 'cloturee' ? 'Campagne clôturée. Les dotations sont en lecture seule.' : T.d) : group.description}</p>
        </div>
        {group.title === 'Organisation' && (
          <a className="btn" href="#orga">Voir l’organigramme</a>
        )}
      </div>
      <AdminNav tab={tab} />
      {c.statut === 'preparation' && canAdm() && (
        <div className="callout b">
          <Icon n="info" s={18} />
          <div style={{ flex: 1 }}>
            {c.nom} est en préparation.
          </div>
          <button
            className={tab === 'campagne' ? "btn sm pri" : "btn sm"}
            onClick={() => {
              openCamp(c.id);
              emit();
            }}
          >
            Ouvrir la saisie
          </button>
        </div>
      )}
      {c.statut === 'ouverte' && canAdm() && tab !== 'historique' && tab !== 'droits' && (
        <div className="callout w">
          <Icon n="alert" s={18} />
          <div style={{ flex: 1 }}>
            Saisie ouverte : un changement s’applique tout de suite aux managers.
          </div>
          <button
            className="btn sm"
            onClick={() => goAdmin('historique')}
          >
            Voir l’historique
          </button>
        </div>
      )}
      <div id="apanel">
        <T.P />
      </div>
    </>
  );
}

function asRH() {
  setUser('ig');
  notify('Vous consultez maintenant en tant qu’Inès Gauthier, RH.');
}
