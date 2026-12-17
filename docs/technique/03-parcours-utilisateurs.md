# 03. Parcours utilisateurs

Ce document décrit les profils, les écrans et les parcours **[Existant]** de `main`. Il complète [PARCOURS.md](../PARCOURS.md), écrit pour les utilisateurs, avec les règles qui s'appliquent à chaque étape (RG-xx, voir [02-regles-metier.md](02-regles-metier.md)) et ce qui change dans la cible **[Proposé]**.

## 1. Profils

| Profil | Rôle technique | Périmètre (habilitation) | Ce qu'il fait |
|---|---|---|---|
| Manager | `manager` | Son équipe (libellé ou code FSDUM/SDUM) | Examine ses salariés, propose les mesures, valide sa saisie, corrige un dossier renvoyé, fait les annonces |
| Chef de service (N+1) | `mdm` | Une SDUM ou un service | Valide ou renvoie les dossiers de ses équipes (1re étape) ; peut ajuster une mesure avant de valider |
| Membre du CODIR | `dir` | Une DUM | Répartit les NR de sa direction ; valide ou renvoie les dossiers (2e étape) |
| Direction | `dir` | `-` (aucun) | Validation finale des dossiers ; attribue les NR stratégiques (réserve CODIR) ; voit tout |
| RH | `rh` | – | Prépare et administre la campagne : calendrier, règles, enveloppes, attribution des NR aux directions, exceptions, import, organisation, délégations ; valide les changements de plage ; signale des anomalies ; attribue les NR stratégiques ; voit les habilitations |
| Administrateur | `admin` | – | Tout ce que font les RH, et seul à donner ou retirer des rôles et des droits (Paramètres › Droits), sauf les siens |
| Saisie sur un périmètre | `saisie` | Équipe, service, SDUM ou direction | Comme un manager, sur toutes les équipes du périmètre (ex. un adjoint qui saisit pour plusieurs équipes) |
| Vue sur un périmètre | `lecteur` | Équipe, service, SDUM ou direction | Voit en lecture seule les propositions, fiches, enveloppes et reportings des équipes du périmètre |

La coordination n'existe plus : ses habilitations sont devenues RH (commit `99690a9`).
**[Existant]** Le rôle vient de l'habilitation tenue sur le serveur ; le frontend le traduit en profil du circuit (`session.ts` : `appliquerMoi`, `profilDe`). Une personne peut **cumuler plusieurs habilitations** (ex. RH qui manage aussi une équipe) : elle choisit son rôle actif dans le menu de son profil, et l'application se recharge avec ce rôle (`choisirRole`, `POST /api/moi/role`). En démonstration (sans serveur), un sélecteur permet de prendre n'importe quel profil.

## 2. Écrans

| Écran | Vue | Profils | Contenu |
|---|---|---|---|
| Accueil | `Accueil.tsx` | tous | Un accueil par profil : avancement, prochaine action, liste « À faire », enveloppes, indicateurs (`dash`) |
| Mes propositions / Propositions | `Saisie.tsx` | tous | Descente par niveau (direction, SDUM, service, équipe) ou « Afficher tous les salariés », filtres (équipe, GF, ancienneté, statut, alertes), examen de chaque salarié (`RevSelect`), saisie par nature, actions en lot, onglets avancements / primes, dossiers à valider |
| Fiche salarié | `Fiche.tsx` | tous | Revue salarié par salarié : situation, repères, projection de l'année, historique 5 ans, place dans l'unité (anonymisée), mesures, date, priorité, type, plage visée, commentaire |
| Dossiers à valider | `ReviewFlow.tsx`, sur l'Accueil et les Propositions | tous | Dossiers d'équipe : valider ma saisie (manager), valider ou renvoyer, validation en lot. L'écran « Validations » séparé a été retiré (commit `713df8b`) |
| Annonces | `Annonces.tsx` | manager | Texte d'annonce à copier, « Annonce faite » |
| Enveloppes | `Enveloppes.tsx` | tous sauf manager | Dotation, proposé, validé par dispositif et par équipe |
| Reportings | `Bilan.tsx` | tous | Bilan proposé / validé, filtres, exports CSV, SI RH et synthèse |
| Organigramme | `Orga.tsx` | tous | Hiérarchie DUM → SDUM → service → équipe, managers, N+1 |
| Paramètres | `Admin.tsx` + `views/admin/*` | RH, Direction ; un membre du CODIR ne voit que « Répartition NR » | 11 rubriques, listées dans le menu de gauche (ci-dessous) |
| Accès refusé | `Acces.tsx` | personne sans habilitation | « Votre accès à REM n'est pas encore ouvert », avec son NNI à transmettre aux RH |
| Aide | `Aide.tsx` | tous | Aide en ligne |

Rubriques des Paramètres : **Campagne** (nom, calendrier, statut, jalons), **Mesures salariales** (règles par type, taux de RVI, pré-remplissage), **Enveloppes** (dotations, attribution et répartition des NR, réserve CODIR), **Exceptions salariés**, **Alertes**, **Référentiels** (grille IEG, SNB, plages M3E, mois couverts, valeur du JDD), **Imports et organisation**, **Délégations**, **Droits** (habilitations : qui a quel rôle sur quel périmètre, ajout, modification et retrait par l'administrateur, historique des 50 derniers changements, matrice des droits par profil), **Codes d'export**, **Historique**.

Partout : menu à gauche (calendrier de la campagne, écrans du profil, sommaire de la page ouverte ; replié sur écran étroit), recherche (Ctrl K, ⌘ K ou /), notification avec « Annuler » (RG-120).

## 3. Parcours par profil

### 3.1 RH : préparer et ouvrir la campagne

```mermaid
flowchart TD
  A[Créer la campagne<br/>RG-01, RG-02] --> B[Importer l'extraction RH<br/>RG-100 à RG-102]
  B --> C[Vérifier l'organisation<br/>N+1, managers, regroupements RG-16]
  C --> D[Régler les mesures<br/>règles, taux, plages RG-22, RG-70, RG-74]
  D --> E[Fixer les enveloppes<br/>RVI, PVPA, rc, gl RG-81]
  E --> F[Attribuer les NR aux directions<br/>et désigner les responsables RG-82, RG-83]
  F --> G[Poser les exceptions<br/>JDD, exclusions RG-53]
  G --> H[Pré-remplir les primes<br/>option RG-76]
  H --> I[Désigner la Direction<br/>RG-92]
  I --> J[Ouvrir la saisie<br/>statut ouverte RG-03]
```

En préparation, l'accueil RH présente une liste de contrôle (calendrier, enveloppes, barème, données, délégations) qui mène aux rubriques. Pendant la campagne, les RH suivent les mesures en validation, valident les changements de plage (RG-72), signalent des anomalies (RG-73) et attribuent les NR stratégiques avec la Direction (RG-40, RG-41).

### 3.2 Membre du CODIR : ajuster la répartition de sa direction

1. La DRH fixe le total ou le taux cible de l'unité ; la part de sa direction et de chaque équipe se calcule seule (RG-82).
2. Dans Paramètres > Enveloppes, il ajuste au besoin une équipe ou un service : la valeur reste figée et le reste de sa direction se répartit entre les autres (RG-84).
3. Pendant la validation, il valide ou renvoie les dossiers à la 2e étape (RG-94).

### 3.3 Manager : examiner, proposer, valider sa saisie

```mermaid
flowchart TD
  A[Accueil<br/>« 9 sur 10 salariés examinés »] --> B[Fiche du premier salarié à examiner]
  B --> C{Proposer une mesure ?}
  C -->|oui| D[Saisir NR, GF, AI, RVI, PVPA, JDD<br/>RG-20, RG-30 à RG-35]
  D --> E[Choisir type, priorité, date, plage<br/>RG-21, RG-25 à RG-28, RG-71]
  C -->|non| F[Examen « Sans mesure »<br/>RG-38]
  E --> E2[Examen « Validé »<br/>RG-38] --> G[Salarié suivant]
  F --> G
  G -->|tous examinés| H[Valider ma saisie<br/>RG-93]
  H --> I[Dossier verrouillé, mesures transmises]
  I --> J{Renvoyé ?}
  J -->|oui, avec motif| K[Corriger les mesures renvoyées<br/>RG-31] --> H
  J -->|non, validation finale| L[Annonces<br/>RG-110]
```

Points d'attention :

- « Valider ma saisie » est refusé tant qu'un avancement n'a pas de priorité ou qu'une mesure n'a pas de date d'effet obligatoire ; le message nomme les salariés concernés (RG-93).
- Une fois le dossier verrouillé, le manager ne modifie plus rien sauf après un renvoi ; le commentaire est figé (RG-37).
- Un manager en délégation de saisie fait la même chose sur l'équipe déléguée (RG-18).

### 3.4 Circuit : N+1, CODIR, Direction

```mermaid
flowchart LR
  A[Accueil<br/>« Valider N dossiers »] --> B[Dossiers en attente pour moi<br/>Accueil ou Propositions]
  B --> C[Ouvrir le dossier<br/>mesures, alertes, enveloppes]
  C --> D{Décision}
  D -->|ajuster| E[Modifier une mesure transmise<br/>RG-32] --> D
  D -->|valider| F[Dossier à l'étape suivante<br/>ou validé RG-95]
  D -->|renvoyer + motif| G[Retour au manager<br/>RG-94]
```

Plusieurs dossiers peuvent être validés en lot (RG-97). Le N+1 et le membre du CODIR ne voient que les équipes dont le circuit passe par eux (RG-17).

### 3.5 Administrateur : donner des droits

```mermaid
flowchart TD
  A[Paramètres › Droits] --> B[Chercher un salarié de l'extraction<br/>ou saisir un NNI]
  B --> C[Choisir le profil<br/>Administrateur, RH, Direction, CODIR,<br/>chef de service, manager, saisie, vue]
  C --> D[Choisir le périmètre<br/>équipe, service, SDUM ou direction]
  D --> E{Contrôles}
  E -->|périmètre requis manquant,<br/>doublon, ses propres droits,<br/>dernier administrateur| F[Refus avec message]
  E -->|ok| G[Habilitation enregistrée et journalisée<br/>sessions fermées si rôle ou périmètre changé]
```

Les RH et la Direction voient la liste en lecture ; seul l'administrateur modifie. Un périmètre absent de l'organisation importée est signalé.

### 3.6 Connexion et rôle actif

```mermaid
flowchart TD
  A[Ouverture de REM] --> B{GET api/moi}
  B -->|200| C[Profil du rôle actif<br/>sélecteur de profil masqué]
  C -->|plusieurs rôles| R[Changer de rôle dans le profil<br/>POST api/moi/role] --> A
  B -->|401 + adresse| D[Redirection vers Gardian] --> A
  B -->|403| E[Page « accès pas encore ouvert »<br/>avec le NNI]
  B -->|404 ou réponse non JSON| F[Mode démonstration<br/>sélecteur de profil]
  B -->|autre| G[Page « REM ne peut pas vous identifier »]
```

## 4. Ce qui change dans la cible [Proposé]

| Parcours | Aujourd'hui | Cible |
|---|---|---|
| Partage des données | Chaque navigateur a sa copie : un dossier transmis n'arrive pas chez le N+1 | Données sur le serveur : le dossier transmis apparaît immédiatement dans les dossiers à valider du N+1 |
| Import RH | Lu dans le navigateur de la personne qui importe ; efface toutes les mesures | Envoyé au serveur, rapport d'analyse avant application, import incrémental par NNI (PV-14) |
| Profils après import | Générés à partir de l'extraction (`m1`, `dum:…`, `sdum:…`) et rapprochés de l'habilitation par libellé | Utilisateurs = habilitations du serveur, rattachées aux équipes par code ; plus de profils générés |
| Habilitations | Écran « Droits » géré par l'administrateur, périmètres par libellé | Même écran, périmètres choisis par code de l'organisation (PV-08) |
| Notifications | Messages à l'écran (« Notification envoyée ») | Courriel ou Teams à la transmission, au renvoi et à la validation finale (PV-21) |
| Mode démonstration | Sélecteur de profil sans serveur | Conservé pour la démo statique uniquement, désactivé quand l'API répond |
