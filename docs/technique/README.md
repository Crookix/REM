# Documentation technique REM

Cette documentation décrit l'application REM (suivi des campagnes de rémunération) telle qu'elle existe dans le code au 15 décembre 2026 (commit `ed12855`), puis ce qu'il faut construire pour la doter d'un **backend Python** et d'une **base de données**, en conservant le frontend React/TypeScript.

Elle s'adresse à l'équipe qui reprendra l'application : développeurs backend et frontend, architecte, RSSI et équipe d'exploitation.

## Conventions de lecture

Chaque section indique la nature de ce qu'elle décrit :

| Marqueur | Signification |
|---|---|
| **[Existant]** | Présent dans le code actuel, avec une référence `fichier:ligne` ou un nom de fonction. |
| **[Proposé]** | Évolution recommandée pour la cible (backend Python, base de données, annuaire). Rien de tel n'existe aujourd'hui. |
| **[À valider]** | Hypothèse ou information manquante. Chaque point est repris dans [10-points-a-valider.md](10-points-a-valider.md) avec un identifiant `PV-xx`. |

Les règles de gestion sont numérotées `RG-xx` dans [02-regles-metier.md](02-regles-metier.md) et citées par ce numéro dans les autres documents.

## Constat principal

**[Existant]** Il n'y a **pas de backend**. L'application est un frontend monopage (React 19, TypeScript, Vite) qui :

- porte toute la logique métier dans le navigateur (`src/state/model.ts`, environ 1 100 lignes) ;
- stocke tout son état dans le `localStorage` du navigateur sous la clé `rem-demo-v1` ;
- démarre sur des données fictives (`src/domain/demo.ts`) ;
- lit l'extraction Excel RH « Outil Reconnaissance » dans le navigateur (`src/domain/importRH.ts`, bibliothèque SheetJS) ;
- n'a **aucune authentification** : un menu « Vous êtes » permet de prendre n'importe quel profil ;
- produit ses exports (Excel consolidé, fichiers SI RH, bilan) en texte copié dans le presse-papiers.

Les contrats d'API, le modèle de base de données et l'intégration à l'annuaire sont donc des **propositions** construites à partir de ce que fait le code. Ils reprennent ses règles à l'identique, sauf mention contraire.

## Sommaire

| # | Document | Contenu |
|---|---|---|
| 01 | [Architecture](01-architecture.md) | Composants actuels, responsabilités, architecture cible avec backend Python |
| 02 | [Règles métier](02-regles-metier.md) | Catalogue des règles de gestion RG-xx, calculs, statuts, alertes, enveloppes, exports |
| 03 | [Parcours utilisateurs](03-parcours-utilisateurs.md) | Profils, écrans, parcours par profil, interactions |
| 04 | [Contrats d'API](04-contrats-api.md) | Endpoints REST, formats, erreurs, droits par endpoint |
| – | [openapi.yaml](openapi.yaml) | Spécification OpenAPI 3.1 correspondante |
| 05 | [Diagramme de classes](05-diagramme-classes.md) | Objets métier, attributs, relations (existant et cible) |
| 06 | [Diagrammes de séquence](06-diagrammes-sequence.md) | Interactions principales entre frontend, API, base et annuaire |
| 07 | [Authentification et autorisations](07-authentification.md) | Mécanismes actuels, matrice des droits, intégration à l'annuaire |
| 08 | [Modèle de données](08-modele-donnees.md) | Entités, relations, contraintes, opérations, volumétrie |
| – | [schema.sql](schema.sql) | DDL PostgreSQL de départ |
| 09 | [Réimplémentation Python](09-reimplementation-python.md) | Pile technique, découpage en modules, adaptations du frontend, plan de migration |
| 10 | [Points à valider](10-points-a-valider.md) | Informations manquantes, ambiguïtés et anomalies relevées dans le code |

## Hypothèses de travail

Ces choix n'ont pas encore été confirmés (voir [10-points-a-valider.md](10-points-a-valider.md)) :

- annuaire d'entreprise : **Microsoft Entra ID** (OpenID Connect), rôles portés par des groupes, NNI émis dans le jeton (PV-01, PV-02) ;
- base de données : **PostgreSQL 16** ; framework : **FastAPI**, SQLAlchemy 2 et Alembic (PV-03) ;
- import RH : **traité côté serveur** (envoi du fichier), pour en garder la trace (PV-04).

Les documents restent valables si l'une de ces hypothèses change. Seules les sections « cible » concernées seront à ajuster.

## Glossaire

| Terme | Définition |
|---|---|
| **Campagne** | Exercice annuel de rémunération (ex. « Campagne 2027 ») : calendrier, enveloppes, paramètres et mesures. |
| **Mesure** | Proposition individuelle pour un salarié dans une campagne : NR, changement de GF, augmentation individuelle, prime de performance, prime exceptionnelle. |
| **NNI** | Identifiant salarié (format observé : une lettre et cinq chiffres, ex. `H40218`). |
| **GF** | Groupe fonctionnel (classification statutaire IEG). |
| **NR** | Niveau de rémunération : ligne de la grille IEG (60 à 370 par pas de 5). « +1 NR » = monter d'un cran dans la grille. |
| **Échelon** | Colonne de la grille IEG (4 à 12), liée à l'ancienneté. |
| **Grille IEG / barème** | Table NR × échelon donnant le salaire mensuel brut. Le salaire annuel vaut 13 mensualités. |
| **Statutaire / non statutaire (NS)** | Un statutaire a un GF et un NR. Un non statutaire est hors grille et reçoit une augmentation individuelle en euros. |
| **Enveloppe (dispositif)** | Budget d'une équipe pour un type de mesure : `nr` (unités NR), `pp` (prime de performance), `pe` (prime exceptionnelle), `rc` (reconnaissance des non statutaires), `gl` (enveloppe globale en masse salariale). |
| **Dotation** | Montant alloué d'une enveloppe. |
| **Équipe** | Unité de saisie confiée à un manager. Issue d'une FSDUM, SDUM ou DUM lors de l'import. |
| **Regroupement** | Niveau au-dessus des équipes (pôle, SDUM ou DUM). |
| **DUM / SDUM / FSDUM** | Niveaux d'organisation de l'extraction RH (direction, sous-direction, fonction de sous-direction). |
| **Délégation** | Droit temporaire donné à un manager sur une autre équipe, en saisie ou en lecture. |
| **RVI / PVPA** | Rémunération variable individuelle, part variable : libellés des primes après import réel (remplacent « Prime de performance » et « Prime exceptionnelle »). |
| **Ariel ACR / EVIC, FG Non Stat** | Formats de fichiers d'intégration au SI RH (paie). |
| **M3E** | Position dans le dispositif de classification des cadres (champ informatif de l'extraction). |
