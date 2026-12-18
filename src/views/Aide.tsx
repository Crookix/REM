import { Icon } from '../components/Icon';
import { phaseText } from '../components/Ruler';
import { fE, fL } from '../domain/format';
import type { Role } from '../domain/types';
import { isDum, camp, ENVS, nrCost, refC, user } from '../state/model';
import { DEMO_PUBLIQUE } from '../state/session';

const ROLE_TXT: Record<Role, string[]> = {
  manager: [
    'Vous proposez les mesures de votre équipe : NR, changement de GF, primes, augmentations des non statutaires.',
    'Vous pouvez dépasser une enveloppe : le circuit de validation le verra.',
    '« Transmettre mes propositions » ouvre le récapitulatif. « Confirmer la transmission » verrouille la saisie. Une demande de correction la rouvre.',
    'Après validation par la Direction, préparez chaque annonce. À la fin de l’entretien, choisissez « Marquer comme annoncée ».',
  ],
  mdm: [
    'Vous validez les dossiers reçus ou demandez une correction au manager.',
    'Vous voyez l’avancement de chaque équipe et pouvez relancer un manager.',
  ],
  dir: [
    'Vous faites la validation finale des dossiers d’équipe : elle valide toutes leurs mesures. Vous pouvez ajuster une proposition ou demander une correction au manager en précisant le motif.',
    'Vous pouvez ajuster les enveloppes dans Paramètres › Budget › Répartition des enveloppes.',
  ],
  lecteur: [
    'Vous consultez les propositions, les fiches et les enveloppes de votre périmètre. « Bilans et analyses » présente les résultats en lecture seule.',
  ],
  rh: [
    'Vous préparez la campagne : calendrier, enveloppes, barème, import des données, délégations.',
    'Vous validez les changements de plage et pouvez signaler une anomalie sur une mesure.',
    'À la clôture, vous produisez le fichier d’intégration du SI RH.',
  ],
};

/** Aide contextuelle : toujours au même endroit (bouton Aide, en haut à droite). */
export function Aide({ onClose }: { onClose: () => void }) {
  const c = camp(),
    r = user().role;
  return (
    <>
      <div className="dh">
        <div>
          <h2 id="dtitle" tabIndex={-1}>
            Aide
          </h2>
          <div className="mut" style={{ fontSize: 14 }}>
            {phaseText(c)}
          </div>
        </div>
        <div className="dh-acts">
          <button className="x" onClick={onClose} aria-label="Fermer l’aide">
            <Icon n="x" s={18} />
          </button>
        </div>
      </div>
      <div className="db help">
        <h3>Votre rôle dans la campagne</h3>
        <ul className="rules">
          {(isDum(user()) ? ['Répartissez les NR entre vos équipes.', 'Validez les dossiers pour les transmettre à la Direction ou demandez une correction au manager.'] : ROLE_TXT[r]).map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>

        <h3>Calendrier</h3>
        <dl>
          <dt>Ouverture</dt>
          <dd>{fL(c.ouv)}</dd>
          <dt>Transmission</dt>
          <dd>{fL(c.trans)}, date limite pour les managers</dd>
          <dt>Validation finale</dt>
          <dd>{fL(c.arb)}, dossiers validés par la Direction</dd>
          <dt>Clôture</dt>
          <dd>{c.clo ? `Date indicative : ${fL(c.clo)}. ` : "Date indicative non définie. "}Clôture manuelle par les RH, puis consultation seule.</dd>
        </dl>

        <h3>Les mots de la campagne</h3>
        <dl>
          <dt>GF</dt>
          <dd>Groupe fonctionnel : le niveau de l’emploi tenu.</dd>
          <dt>NR</dt>
          <dd>
            Niveau de rémunération dans le barème. Un NR de plus vaut en moyenne {fE(nrCost())} brut par an dans
            l’unité.
          </dd>
          <dt>Échelon</dt>
          <dd>
            Ancienneté dans le barème ; il change tout seul avec les années. La date du prochain échelon vient de
            l’extraction RH : un passage dans l’année apparaît dans les repères et dans la projection de la fiche.
          </dd>
          <dt>SNB</dt>
          <dd>
            Salaire national de base : le barème en découle (SNB × coefficients du fichier Paramètre). Sa revalorisation, en %, s’applique à tout le barème à partir de la date
            fixée par les RH.
          </dd>
          <dt>Priorité</dt>
          <dd>
            Obligatoire pour transmettre un avancement. P1 compte dans la campagne ; P2 et P3 sont des intentions pour la
            suite de l’année, hors enveloppe.
          </dd>
          <dt>Changement de GF</dt>
          <dd>Passage au GF suivant. Il ajoute 2 NR et compte pour 2 dans l’enveloppe NR.</dd>
          <dt>{ENVS.gl.lib}</dt>
          <dd>
            Ce que coûtent en année pleine les NR, les GF et les augmentations des non statutaires, comparé à un
            pourcentage de la masse salariale.
          </dd>
          <dt>Année pleine</dt>
          <dd>Le coût sur douze mois, comme si la mesure s’appliquait au 1er janvier.</dd>
          <dt>Non statutaire</dt>
          <dd>Salarié hors barème : son augmentation se saisit en euros par an.</dd>
          <dt>Alerte RH</dt>
          <dd>
            Un repère, pas un blocage : avancement trop récent, 3 NR ou plus, taux de prime au-dessus du repère, ou
            anomalie signalée.
          </dd>
        </dl>

        <h3>Règles de calcul</h3>
        <ul className="rules">
          <li>Chaque NR individuel consomme 1 unité de l’enveloppe NR, un changement de GF en consomme 2.</li>
          <li>Le nouveau salaire se calcule avec le barème, sur 13 mois.</li>
          <li>
            Prime : montant = fixe annuel brut × taux ÷ 100. Saisir l’un recalcule l’autre ; un avancement ne change
            pas l’assiette.
          </li>
          <li>Chaque mesure pérenne est proratisée depuis sa date d’effet pour le coût de l’année.</li>
        </ul>

        {!DEMO_PUBLIQUE && !!refC().tutos?.length && (
          <>
            <h3>Tutoriels</h3>
            <ul className="rules">
              {refC().tutos!.filter((t) => /^https:\/\//i.test(t.url)).map((t) => (
                <li key={t.url}>
                  <a href={t.url} target="_blank" rel="noopener noreferrer">
                    {t.lib || t.url}
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
        <h3>Raccourcis clavier</h3>
        <dl>
          <dt>Ctrl K ou /</dt>
          <dd>Rechercher un salarié, une équipe ou un écran</dd>
          <dt>Flèches haut et bas</dt>
          <dd>Changer un nombre de NR</dd>
          <dt>Échap</dt>
          <dd>Fermer la fiche, l’aide ou une fenêtre</dd>
        </dl>
      </div>
    </>
  );
}
