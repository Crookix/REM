# Documentation technique REM

Cette documentation décrit l'application REM (suivi des campagnes de rémunération) telle qu'elle existe sur la branche `main` au 15 décembre 2026 (commit `99690a9`), puis ce qu'il faut construire pour remplacer le serveur actuel par un **backend Python** relié à une **base de données**, en conservant le frontend React/TypeScript.

Elle s'adresse à l'équipe qui reprendra l'application : développeurs backend et frontend, architecte, RSSI et équipe d'exploitation. Elle complète les documents déjà présents : [AUDIT.md](../AUDIT.md) (audit de l'interface), [PARCOURS.md](../PARCOURS.md) (parcours par profil) et [DEPLOIEMENT.md](../DEPLOIEMENT.md) (installation du serveur actuel).

## Conventions de lecture

Chaque section indique la nature de ce qu'elle décrit :

| Marqueur | Signification |
|---|---|
| **[Existant]** | Présent dans le code de `main`, avec le nom du fichier et de la fonction. |
| **[Proposé]** | Évolution recommandée pour la cible (backend Python, base de données, annuaire). Rien de tel n'existe aujourd'hui. |
| **[À valider]** | Hypothèse ou information manquante. Chaque point est repris dans [10-points-a-valider.md](10-points-a-valider.md) avec un identifiant `PV-xx`. |

Les règles de gestion sont numérotées `RG-xx` dans [02-regles-metier.md](02-regles-metier.md) et citées par ce numéro dans les autres documents.

## Constat principal

**[Existant]** L'application a deux parties, qui ne partagent que l'identité de la personne connectée :

1. **Un frontend monopage** (React 19, TypeScript, Vite) qui porte **toute la logique métier** dans le navigateur (`src/state/model.ts`, environ 2 450 lignes) et stocke **toutes les données de campagne** dans le `localStorage` sous la clé `rem-demo-v1` : import de l'extraction RH, mesures, circuit de validation, enveloppes, paramètres, exceptions, journal. Il démarre sur des données fictives (`src/domain/demo.ts`) et lit l'extraction Excel « Outil Reconnaissance » dans le navigateur (SheetJS). Les exports SI RH sont du texte copié dans le presse-papiers.
2. **Un petit serveur Node.js** (`server/`, sans framework, modules intégrés plus `openid-client`) qui :
   - sert le site construit (`dist/`) avec des en-têtes de sécurité stricts ;
   - authentifie la personne par le **SSO Gardian** (OpenID Connect, code + PKCE), par un en-tête posé par un proxy SSO, ou en mode développement ;
   - tient les **habilitations** (NNI, rôle, périmètre ; plusieurs par personne), les sessions et un journal dans une base **SQLite** intégrée à Node (`DATA_DIR/rem.sqlite`) ;
   - expose trois groupes de routes d'API : `GET /api/moi` (qui suis-je), `POST /api/moi/role` (changer de rôle actif) et `/api/habilitations` (gestion des droits par l'administrateur, écran Paramètres › Droits).

Sans serveur (`npm run dev`, hébergement statique), le frontend reste en démonstration avec un sélecteur de profil.

Conséquence : avec le serveur, la personne est bien identifiée et reçoit le rôle de son habilitation, et les habilitations sont contrôlées par le serveur ; mais **les données de campagne et les contrôles de droits métier restent dans son navigateur**. Chaque personne a sa propre copie des données ; rien n'est partagé entre utilisateurs ; un utilisateur averti peut modifier son `localStorage`. La prochaine étape annoncée par le README est de mettre les données de campagne sur le serveur, filtrées par périmètre. C'est l'objet des sections [Proposé] de cette documentation.

## Sommaire

| # | Document | Contenu |
|---|---|---|
| 01 | [Architecture](01-architecture.md) | Composants actuels (frontend, serveur Node), responsabilités, architecture cible Python |
| 02 | [Règles métier](02-regles-metier.md) | Catalogue des règles de gestion RG-xx : mesures, règles par type, exceptions, enveloppes, circuit, calculs, exports |
| 03 | [Parcours utilisateurs](03-parcours-utilisateurs.md) | Profils, écrans, parcours par profil |
| 04 | [Contrats d'API](04-contrats-api.md) | Routes existantes du serveur Node, endpoints REST cibles, formats, erreurs, droits |
| – | [openapi.yaml](openapi.yaml) | Spécification OpenAPI 3.1 (existant et cible) |
| 05 | [Diagramme de classes](05-diagramme-classes.md) | Objets métier, attributs, relations |
| 06 | [Diagrammes de séquence](06-diagrammes-sequence.md) | Connexion Gardian, saisie, circuit de validation, NR, import, exports |
| 07 | [Authentification et autorisations](07-authentification.md) | Gardian, habilitations, matrice des droits, écarts, adaptations pour l'annuaire |
| 08 | [Modèle de données](08-modele-donnees.md) | Base actuelle (SQLite), modèle cible, contraintes, volumétrie |
| – | [schema.sql](schema.sql) | DDL PostgreSQL de départ pour la cible |
| 09 | [Réimplémentation Python](09-reimplementation-python.md) | Pile, découpage en modules, adaptations du frontend, migration depuis Node et le navigateur |
| 10 | [Points à valider](10-points-a-valider.md) | Informations manquantes, décisions, anomalies et écarts relevés |

## Hypothèses de travail

Ces choix ne sont pas encore confirmés (voir [10-points-a-valider.md](10-points-a-valider.md)) :

- annuaire : **Gardian**, déjà branché en OIDC dans `server/`. Le NNI est lu dans un attribut du jeton (`OIDC_CLAIM_NNI`, `sub` par défaut) dont le nom réel reste à obtenir (PV-01, PV-02) ;
- base de données : **PostgreSQL 16** ; framework : **FastAPI**, SQLAlchemy 2 et Alembic (PV-03). Le README de `main` évoque aussi SQLite par défaut ou SQL Server : le DDL fourni est portable à quelques types près ;
- import RH : **traité côté serveur** (envoi du fichier), pour en garder la trace et filtrer les données par périmètre (PV-04) ;
- les habilitations restent tenues **dans REM** par l'administrateur (comme aujourd'hui), et non par des groupes de l'annuaire (PV-05).

## Glossaire

| Terme | Définition |
|---|---|
| **Campagne** | Exercice annuel de rémunération : calendrier, enveloppes, paramètres, règles, mesures, dossiers. |
| **Mesure** | Proposition individuelle pour un salarié dans une campagne. Sept natures : `nr` (NR individuel), `gf` (changement de GF), `ai` (augmentation individuelle d'un non statutaire), `pp` (RVI / prime de performance), `pe` (PVPA / prime exceptionnelle), `jd` (JDD), `rs` (NR stratégique pris sur la réserve CODIR). |
| **Type de mesure** | Sous-type repris de la colonne « Mesure à attribuer » de l'extraction : NR avt choix, NR mobilité, GF ADP, GF mobilité, AI Reconnaissance, AI Professionnalisation. Chaque type a sa règle (date d'effet, saisie, enveloppe, code de paie). |
| **Priorité** | P1 (retenue dans la campagne), P2 ou P3 (indicatives, hors enveloppe). Obligatoire sur les avancements (`nr`, `gf`, `ai`) pour transmettre. |
| **Dossier** | Ensemble des mesures d'une équipe, transmis par le manager et validé étape par étape dans le circuit. |
| **Circuit de validation** | Suite des valideurs d'un dossier : N+1 (chef de service), membre du CODIR responsable de la DUM, Direction. |
| **Réserve CODIR** | Enveloppe de NR stratégiques de l'unité, attribuée par la Direction ou les RH, validée d'office. |
| **NNI** | Identifiant salarié (ex. `H40218`). Sert aussi d'identifiant de connexion. |
| **Habilitation** | Droit d'accès d'une personne : NNI, rôle (`admin`, `rh`, `dir`, `mdm`, `manager`, `saisie`, `lecteur`), périmètre (équipe, service, SDUM ou DUM). Une personne peut en cumuler plusieurs et choisit son rôle actif. Tenue dans la base du serveur. |
| **Administrateur** | Profil RH qui, seul, donne et retire des droits. |
| **Saisie / Vue sur un périmètre** | Droits particuliers : saisir comme un manager, ou voir en lecture seule, toutes les équipes d'un périmètre. |
| **Gardian** | SSO d'entreprise (OpenID Connect). |
| **GF / NR / échelon** | Groupe fonctionnel, niveau de rémunération (ligne de la grille IEG), échelon (colonne 4 à 12). |
| **Grille IEG / barème** | Table NR × échelon du salaire mensuel brut ; annuel = mensuel × 13. Revalorisée par le SNB. |
| **SNB** | Salaire national de base : sa revalorisation (en %) s'applique à la grille à une date d'effet. |
| **Plage M3E** | Position A à I, définie par un GF mini et un GF maxi. Un changement de GF qui change de plage doit être validé par les RH. |
| **RVI / PVPA** | Rémunération variable individuelle et part variable : primes calculées sur les masses salariales RVI et PVPA de l'extraction. |
| **JDD** | Jours de disponibilité versés aux salariés hors forfait jours, valorisés au salaire mensuel ÷ 21,67. |
| **Exception RH** | Dérogation posée par les RH sur un salarié avec un motif : éligibilité aux JDD forcée, exclusion de la campagne. |
| **Enveloppe** | Budget d'une équipe pour un dispositif : `nr`, `pp`, `pe`, `rc` (reconnaissance des non statutaires), `gl` (masse globale), `rs` (réserve CODIR). |
| **DUM / SDUM / FSDUM** | Niveaux d'organisation de l'extraction RH (direction, sous-direction, fonction de sous-direction). |
| **Délégation** | Droit temporaire donné à un manager sur une autre équipe, en saisie ou en lecture. |
| **Ariel ACR / EVIC, FG Non Stat** | Formats de fichiers d'intégration au SI RH (paie). |
