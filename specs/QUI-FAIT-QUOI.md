# Qui fait quoi, et où, dans REM

Pour chaque fonctionnalité de [FEATURES.md](FEATURES.md) : qui peut la faire (rôle et droits), et à quels endroits de l'application (écran, bouton, menu). Le but est de repérer les doublons et les incohérences : ils sont listés à la fin, en § 8.

Établi le 17 décembre 2026 à partir du code de la PR 40 (répartition automatique), c'est-à-dire `main` plus les PR 38, 39 et 40. Les sources lues sont la navigation (`src/state/ui.ts`, `src/components/Shell.tsx`), les écrans (`src/views/`), les contrôles du modèle (`src/state/model.ts`) et ceux du serveur (`server/app.mjs`).

Les accès et les libellés ci-dessous intègrent les [modifications du 17 décembre](FEATURES.md) sur la branche de la priorité 1. La section 8 conserve les constats antérieurs aux corrections.

> **Correction vérifiée lors de la [contre-recette du lot 7](../docs/RECETTE.md).** Les RH consultent les exceptions de la campagne active clôturée en lecture seule. Le modèle refuse l’ajout, la modification, le retrait et les ajouts groupés. Les deux écrans masquent les actions d’écriture. Le retrait des habilitations de lecture et de saisie avait également fermé l’accès du compte de test à la reconnexion.

## Légende

| Signe | Sens |
|---|---|
| ✅ | peut le faire |
| 🟡 | peut le faire sous condition (la condition est dans la colonne « Où et quand ») |
| 👁️ | voit, sans pouvoir modifier |
| — | ne voit pas, ou ne peut pas |

Colonnes des rôles, dans l'ordre de la hiérarchie :

| Colonne | Habilitation (écran Droits) | Rôle dans l'application | Périmètre |
|---|---|---|---|
| **Admin** | Administrateur | RH, plus la gestion des droits | toute l'unité |
| **RH** | RH | `rh` | toute l'unité |
| **Dir.** | Direction | `dir`, sans direction | toute l'unité, validation finale |
| **CODIR** | Manager sur une direction | `dir`, avec une direction (DUM) | les équipes de sa direction |
| **N+1** | Manager sur un service ou une SDUM | `mdm` (chef de service) | les équipes de son service |
| **Mgr** | Manager sur une équipe | `manager` | son équipe, plus ses délégations |
| **Saisie** | Saisie sur un périmètre | `manager` avec un périmètre | le périmètre (équipe, service, SDUM ou direction) |
| **Vue** | Vue sur un périmètre | `lecteur` | le périmètre, en lecture seule |

## 1. Des habilitations aux rôles

Le serveur ne connaît que les habilitations. L'application les traduit en rôles (`src/state/session.ts`, `profilDe`), et ce sont ces rôles qui ouvrent ou ferment les écrans et les boutons.

```mermaid
flowchart LR
  subgraph Serveur["Serveur : habilitations (SQLite)"]
    HA[admin]
    HR[rh]
    HD["dir sans périmètre"]
    HC["dir + direction"]
    HM["mdm + service ou SDUM"]
    HMg["manager + équipe"]
    HS["saisie + périmètre"]
    HL["lecteur + périmètre"]
  end
  subgraph Appli["Application : rôle actif"]
    RA["RH + admin<br/>Administrateur"]
    RR["RH"]
    RD["Direction"]
    RC["CODIR<br/>(libellé « Manager »)"]
    RN["Chef de service<br/>(libellé « Manager »)"]
    RM["Manager"]
    RS["Manager avec un périmètre<br/>« Saisie sur un périmètre »"]
    RL["Lecteur<br/>« Vue sur un périmètre »"]
  end
  HA --> RA
  HR --> RR
  HD --> RD
  HC --> RC
  HM --> RN
  HMg --> RM
  HS --> RS
  HL --> RL
```

Une personne peut cumuler plusieurs habilitations. Elle choisit alors son **rôle actif** dans le menu de son profil, et l'application suit ce seul rôle. Exception (Adri, 19 déc. 2026, RG-151) : une personne est identifiée par son NNI et ses fonctions de terrain (CODIR de plusieurs directions, chef de service, manager de petites équipes, saisie sur un périmètre) forment **un seul profil**, sans rôle à choisir : elle valide sur ses directions et saisit sur les équipes qu'elle manage, en choisissant seulement les équipes affichées. Le choix de profil ne reste que si elle cumule aussi RH, Direction ou Vue.

### Ce que contrôle le serveur, et ce que contrôle le navigateur

| Contrôle | Où | Qui |
|---|---|---|
| Connexion (SSO Gardian ou en-tête du proxy) | serveur, `/auth/*` | tout salarié habilité |
| Lire les habilitations (`GET /api/habilitations`) | serveur | Admin, RH, Direction |
| Ajouter, modifier ou retirer une habilitation | serveur | Admin seulement, jamais sur lui-même, jamais le dernier administrateur |
| Choisir son rôle actif (`POST /api/moi/role`) | serveur | toute personne qui a plusieurs habilitations |
| Habilitations en ligne de commande (`server/habilitations.mjs`) | poste du serveur | l'exploitant (premier démarrage, secours) |
| **Tout le reste** : campagne, mesures, enveloppes, validation, exceptions, organisation | **navigateur seulement** (`src/state/model.ts`) | selon le rôle actif, voir les tableaux ci-dessous |

## 2. Navigation par rôle

Le menu de gauche est construit par `navFor` (`src/state/ui.ts`). Il a trois rubriques : Campagne, Suivi, Référentiel.

| Entrée du menu | Admin | RH | Dir. | CODIR | N+1 | Mgr | Saisie | Vue |
|---|---|---|---|---|---|---|---|---|
| Campagne › Accueil | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Campagne › Propositions (« Mes propositions » pour un manager) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Campagne › Répartir les NR | — | — | — | ✅ | — | — | — | — |
| Campagne › Annonces | — | — | — | — | — | ✅ | ✅ | — |
| Suivi › Suivi des enveloppes | ✅ | ✅ | ✅ | ✅ | ✅ | — | — | ✅ |
| Suivi › Bilans et analyses | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Référentiel › Organigramme | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Référentiel › Paramètres (12 rubriques) | ✅ | ✅ | 👁️ | — | — | — | — | — |

Accès communs à tous les rôles : le choix de la campagne affichée (haut du menu de gauche), le calendrier et ses jalons (menu de gauche), la recherche (Ctrl K), le tiroir Aide, le profil (rôle actif), « Se déconnecter » en bas du menu (session d'entreprise ou démo publique protégée ; aucune suppression locale) et le bouton « Annuler » du message qui suit une modification.

```mermaid
flowchart TB
  subgraph Manager["Manager, Saisie sur un périmètre"]
    M1[Accueil d'équipe] --> M2[Mes propositions]
    M2 --> M3[Fiche salarié]
    M1 --> M4[Annonces]
    M1 --> M5[Bilans et analyses]
    M1 --> M6[Organigramme]
  end
  subgraph Circuit["Chef de service, CODIR, Direction"]
    C1["Accueil de pilotage<br/>« Ma direction » pour le CODIR"] --> C2[Propositions]
    C1 --> C3[Enveloppes]
    C1 --> C4[Bilans et analyses]
    C1 --> C5[Organigramme]
    C1 -. CODIR seulement .-> C6["Répartir les NR<br/>(Paramètres › Budget › Répartition des enveloppes réduit)"]
    C1 -. Direction seulement .-> C7["Paramètres, en lecture<br/>sauf Enveloppes"]
  end
  subgraph RH["RH, Administrateur"]
    R1["Accueil « Pilotage RH »<br/>avec « Préparer la campagne »"] --> R2[Paramètres]
    R1 --> R3[Propositions]
    R1 --> R4[Enveloppes]
    R1 --> R5[Bilans et analyses]
    R1 --> R6[Organigramme]
    R2 -. Admin seulement .-> R7[Droits : donner et retirer]
  end
```

### Les rubriques de Paramètres

Le menu latéral et la liste « Rubrique » donnent accès aux mêmes écrans. La liste prend le relais sur téléphone ou lorsque le menu est replié. Chaque rubrique conserve son adresse `#admin/...`.

| Groupe | Rubrique | Admin | RH | Dir. | Les autres |
|---|---|---|---|---|---|
| Campagne | Calendrier et statut | ✅ | ✅ | 👁️ | — |
| Campagne | Mesures salariales | ✅ | ✅ | 👁️ | — |
| Budget | Répartition des enveloppes | ✅ | ✅ | ✅ | CODIR : 🟡 sa direction, par « Répartir les NR » |
| Campagne | Alertes | ✅ | ✅ | 👁️ | — |
| Campagne | Bordereaux et faits générateurs | ✅ | ✅ | 👁️ | — |
| Référentiels et traçabilité | Référentiels | ✅ | ✅ | 👁️ | — |
| Organisation | Imports et organisation | ✅ | ✅ | 👁️ | — |
| Organisation | Primes et profils | ✅ | ✅ | 👁️ | — |
| Organisation | CODIR | ✅ | ✅ | 👁️ | — |
| Organisation | Délégations | ✅ | ✅ | 👁️ | — |
| Organisation | Droits | ✅ | 👁️ | 👁️ | — |
| Référentiels et traçabilité | Codes d'export | ✅ | ✅ | 👁️ | — |
| Référentiels et traçabilité | Historique | 👁️ | 👁️ | 👁️ | — |

## 3. Tableau croisé : fonctionnalités × rôles × endroits

### 3.1 Campagne

| Fonctionnalité | Admin | RH | Dir. | CODIR | N+1 | Mgr | Saisie | Vue | Où et quand |
|---|---|---|---|---|---|---|---|---|---|
| Créer une campagne | ✅ | ✅ | — | — | — | — | — | — | Paramètres › Campagne, « Créer une campagne » |
| Supprimer une campagne en préparation | ✅ | ✅ | — | — | — | — | — | — | Paramètres › Campagne, liste des campagnes ; s'il en reste une autre |
| Ouvrir la saisie | ✅ | ✅ | — | — | — | — | — | — | Paramètres › Campagne, liste des campagnes ; **et** bandeau « Ouvrir la saisie » en haut de toutes les rubriques de Paramètres |
| Clôturer une campagne | — | ✅ | — | — | — | — | — | — | Paramètres › Campagne, liste des campagnes ; action manuelle du profil RH, confirmation avec dossiers non finalisés, indépendamment de la date indicative facultative. |
| Nom, calendrier et jalons libres | ✅ | ✅ | 👁️ | 👁️ | 👁️ | 👁️ | 👁️ | 👁️ | Saisie : Paramètres › Campagne, sauf campagne clôturée. Lecture : calendrier du menu de gauche pour tous |
| Action d'un jalon (fermer ou rouvrir la saisie) et saisie par direction | ✅ | ✅ | — | — | — | 👁️ | 👁️ | — | Paramètres › Campagne, colonne « Action » du calendrier (quatre dates comprises, dont le nom se modifie aussi) et section « Saisie par direction ». Le manager (et la délégation de saisie) voit « Saisie fermée » en tête de Mes propositions, champs grisés |
| Préparer la campagne (liste de contrôle) | ✅ | ✅ | — | — | — | — | — | — | Accueil RH, bloc « Préparer … » quand la campagne est en préparation ; chaque ligne ouvre une rubrique de Paramètres |
| Changer de campagne affichée | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | menu de gauche, liste des campagnes |
| Historique des changements | 👁️ | 👁️ | 👁️ | — | — | — | — | — | Paramètres › Historique ; bouton « Voir l'historique » du bandeau « Saisie ouverte » |
| Annuler la dernière action | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | — | bouton « Annuler » du message en bas de l'écran, juste après la modification |

### 3.2 Salariés, organisation, import

| Fonctionnalité | Admin | RH | Dir. | CODIR | N+1 | Mgr | Saisie | Vue | Où et quand |
|---|---|---|---|---|---|---|---|---|---|
| Importer l'extraction « Outil Reconnaissance » | ✅ | ✅ | — | — | — | — | — | — | Paramètres › Imports et organisation, « Import du fichier RH » ; confirmation avec bilan |
| Revenir aux données de démonstration | ✅ | ✅ | — | — | — | — | — | — | Paramètres › Imports et organisation (version standard) ou bouton de réinitialisation de la barre de démonstration, après confirmation. Réinitialise aussi les droits simulés et leur journal ; droits du serveur inchangés. |
| Voir l'organigramme | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Référentiel › Organigramme, limité au périmètre de la personne |
| Changer l'équipe d'un salarié | ✅ | ✅ | — | — | — | — | — | — | **deux endroits** : Organigramme › Modifier (boîte de l'équipe) **et** Paramètres › Imports et organisation, tableau « Équipe de chaque salarié » ; refusé pendant la validation de l'équipe |
| Changer le manager d'une équipe | ✅ | ✅ | — | — | — | — | — | — | Organigramme › Modifier |
| Changer le chef de service (N+1) | ✅ | ✅ | — | — | — | — | — | — | Organigramme › Modifier, n'importe quel salarié du fichier (nom ou NNI) ; aussi onglet « Organisation » du fichier RH et, en simulation, Droits (« Manager » sur un service) ; refusé pour les équipes en validation |
| Changer le responsable d'une direction (CODIR) | ✅ | ✅ | — | — | — | — | — | — | **quatre endroits** : Organigramme › Modifier, Paramètres › CODIR, Paramètres › Droits (une habilitation « Manager » sur une direction le désigne aussi) et l'onglet « Organisation » ou l'onglet des managers du fichier RH à l'import. N'importe quel salarié du fichier |
| Désigner la Direction (validation finale) | ✅ | ✅ | — | — | — | — | — | — | Organigramme › Modifier (n'importe quel salarié du fichier), onglet « Organisation » du fichier RH, ou en simulation Droits (rôle Direction) ; refusé si un dossier est en validation |
| Corriger les points à compléter de l'organisation | ✅ | ✅ | — | — | — | — | — | — | Accueil RH, « N points à compléter dans l'organigramme » ; Organigramme, bandeau et bouton « Corriger » |
| Choisir le périmètre affiché (direction › service › équipe) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | sélecteur de périmètre, commun à tous les écrans ; la liste proposée dépend du périmètre de la personne |
| Délégation d'un manager à un autre (saisie ou lecture) | ✅ | ✅ | 👁️ | — | — | 🟡 | 🟡 | — | Paramètres › Délégations. Le manager délégataire reçoit les équipes déléguées dans son périmètre |

### 3.3 Mesures (saisie des propositions)

| Fonctionnalité | Admin | RH | Dir. | CODIR | N+1 | Mgr | Saisie | Vue | Où et quand |
|---|---|---|---|---|---|---|---|---|---|
| Proposer NR, GF, AI, primes, JDD (montant, priorité, date d'effet, motif) | — | — | 🟡 | 🟡 | 🟡 | ✅ | ✅ | — | **deux endroits** : tableau de Propositions (saisie dans la ligne) **et** fiche salarié, bloc « Proposition » (avec le curseur des primes). Manager et Saisie : équipes de leur périmètre, campagne ouverte, saisie non verrouillée. N+1, CODIR, Direction : seulement l'ajustement d'une mesure transmise, quand le dossier de l'équipe est chez eux |
| Choisir la plage M3E cible d'un changement de GF | — | — | 🟡 | 🟡 | 🟡 | ✅ | ✅ | — | Propositions et fiche, champ « Plage » ; mêmes conditions |
| Marquer un salarié « à examiner », « sans mesure » ou « validé » | — | — | — | — | — | ✅ | ✅ | — | **deux endroits** : colonne d'état du tableau de Propositions **et** fiche salarié ; saisie non verrouillée |
| Attribuer des NR stratégiques (réserve CODIR) | ✅ | ✅ | ✅ | — | — | — | — | — | fiche salarié, bloc « Réserve » ; invisible pour les autres rôles |
| Pré-remplir les primes au taux par défaut | ✅ | ✅ | — | — | — | — | — | — | Paramètres › Mesures salariales, bouton « Pré-remplir » ; le manager ajuste ensuite |
| Valider un changement de plage M3E | ✅ | ✅ | — | — | — | — | — | — | fiche salarié, sous la mesure, « Valider le changement de plage » |
| Signaler une anomalie sur une mesure | ✅ | ✅ | — | — | — | — | — | — | fiche salarié, sous la mesure, « Signaler » |
| Voir les mesures, brouillons compris | ✅ | ✅ | ✅ | ✅ | 🟡 | ✅ | ✅ | 🟡 | fiche salarié, bloc « Décisions » pour RH, Direction et CODIR ; bloc « Proposition » pour le manager et Saisie. N+1 et Vue ne voient un brouillon que s'il porte une alerte |
| Montant à vérifier ou refusé (seuil, plafond) | — | — | 🟡 | 🟡 | 🟡 | ✅ | ✅ | — | contrôle à la saisie, dans Propositions et la fiche ; seuils réglés en Paramètres › Alertes |
| Avertissement congé maternité (taux RVI ou PVPA sous celui de l'an dernier) | — | — | 🟡 | 🟡 | 🟡 | ✅ | ✅ | — | sous le champ, à la saisie et avant la transmission ; motif dans la fiche pour les RH ; ne bloque pas (RG-155) |

### 3.4 Règles, référentiels, profils de primes

| Fonctionnalité | Admin | RH | Dir. | CODIR | N+1 | Mgr | Saisie | Vue | Où et quand |
|---|---|---|---|---|---|---|---|---|---|
| Règles par type de mesure (date d'effet, saisie, enveloppe, éligibilité, taux par défaut) | ✅ | ✅ | 👁️ | — | — | — | — | — | Paramètres › Mesures salariales ; sauf campagne clôturée |
| Codes d'export des mesures | ✅ | ✅ | 👁️ | — | — | — | — | — | Paramètres › Codes d'export |
| Nom, date de session et forclusion des CSP | ✅ | ✅ | 👁️ | — | — | — | — | — | Paramètres › Bordereaux et faits générateurs ; sauf campagne clôturée (RG-159) |
| Télécharger les bordereaux des CSP (BRD et RD AC, REC, LM) d'une date de session | ✅ | ✅ | — | — | — | — | — | — | Paramètres › Bordereaux et faits générateurs ; mesures validées (RG-159) |
| Éditer les faits générateurs numérotés (ACR et ACRNS, EVIC et JDD) | ✅ | ✅ | — | — | — | — | — | — | même écran ; le numéro avance à chaque édition, tracé dans l'historique (RG-160) |
| Alertes (durée sans NR, temps dans le GF) et seuils des montants | ✅ | ✅ | 👁️ | — | — | — | — | — | Paramètres › Alertes |
| Référentiel de l'année : import du fichier Paramètre, SNB et coefficients (barème), taux et taux maximum des primes, NR mini et maxi par GF, plages M3E, assiette, valeur du JDD | ✅ | ✅ | 👁️ | — | — | — | — | — | Paramètres › Référentiels ; sauf campagne clôturée ; import désactivé dans la démo publique (RG-131, RG-132) |
| Repères RH : pas NR moyen, plafond bas salaire, tranches d'âge, motifs, unités → CSP, liens d'aide | ✅ | ✅ | 👁️ | — | — | — | — | — | Paramètres › Référentiels ; CSP et liens hors démo publique |
| Voir les signalements (bas salaire, butée, champ manquant…), filtrer par tranche d'âge, bilan par tranche d'âge | ✅ | ✅ | — | — | — | — | — | — | Propositions, fiche, Bilans ; les managers ne voient pas les repères (RG-136 à RG-139) |
| Catalogue des primes : créer une prime, modifier taux, taux maximum, rubrique | ✅ | ✅ | 👁️ | — | — | — | — | — | Paramètres › Primes et profils ; sauf campagne clôturée (RG-140) |
| Profils : créer, renommer, ordonner, supprimer, règle et primes cochées | ✅ | ✅ | 👁️ | — | — | — | — | — | Paramètres › Primes et profils ; sauf campagne clôturée (RG-141) |
| Voir les salariés d'un profil et les réaffecter (un par un ou par lot) | ✅ | ✅ | 👁️ | — | — | — | — | — | Paramètres › Organisation › Primes et profils, ou fiche du salarié ; sauf campagne clôturée (RG-142) |
| Changer le profil d'un salarié (ou « aucun profil ») | ✅ | ✅ | — | — | — | — | — | — | fiche salarié, bloc « Profil de primes » ; gardé au réimport (RG-142) |
| Profils pré-créés d'après les codes DATA, à l'import | ✅ | ✅ | — | — | — | — | — | — | import de l'extraction, hors démo publique ; renommage et primes modifiables ensuite (RG-152) |
| Voir le code DATA d'un salarié et ses signalements | ✅ | ✅ | — | — | — | — | — | — | fiche, bloc RH ; motifs des listes (RG-153) |
| Saisir une mesure bloquée par le code DATA (parti, non éligible, primes neutralisées, longue maladie) | — | — | — | — | — | — | — | — | personne ; une valeur déjà saisie peut seulement être retirée (RG-153) |
| Voir le profil d'un salarié et ses primes | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | fiche salarié ; le manager ne voit et ne saisit que les primes du profil (RG-143) ; « Sans profil » signalé aux RH seulement |
| Voir l'intercomparaison du salaire fixe d'un salarié (déciles de l'échantillon, position avant et après) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | fiche salarié ; statistiques agrégées, rien sous 10 salariés (RG-157) |
| Voir les analyses (NR sur 3 ans, promotions, bénéficiaires par NR, RVI et JDD par plage et par sexe) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Suivi › Bilans et analyses, sur le périmètre affiché (RG-158) |
| Importer la table d'intercomparaison et les macro-emplois ICH | ✅ | ✅ | — | — | — | — | — | — | Paramètres › Référentiels, avec le fichier Paramètre ; hors démo publique (RG-157) |

### 3.5 Enveloppes

| Fonctionnalité | Admin | RH | Dir. | CODIR | N+1 | Mgr | Saisie | Vue | Où et quand |
|---|---|---|---|---|---|---|---|---|---|
| Fixer le total ou le taux cible de l'unité (NR, PVPA, reconnaissance, globale ; la RVI est la somme des primes, RG-149) | ✅ | ✅ | ✅ | — | — | — | — | — | Paramètres › Budget › Répartition des enveloppes ou « Répartir les enveloppes » sur l’accueil lorsque cette action est proposée |
| Ajuster la part d'une direction | ✅ | ✅ | ✅ | — | — | — | — | — | Paramètres › Budget › Répartition des enveloppes, arbre direction › service › équipe |
| Ajuster la part d'un service ou d'une équipe | ✅ | ✅ | ✅ | 🟡 | — | — | — | — | même arbre. CODIR : seulement sous sa direction, par le menu « Répartir les NR », le bouton d'accueil « Répartir les NR », ou les points d'attention « Répartir » et « Ajuster » |
| Remettre au prorata | ✅ | ✅ | ✅ | 🟡 | — | — | — | — | même arbre, bouton à côté d'une valeur saisie à la main |
| Doter la réserve CODIR | ✅ | ✅ | ✅ | — | — | — | — | — | Paramètres › Budget › Répartition des enveloppes, section « Réserve » |
| Suivre la consommation des enveloppes | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 | 🟡 | ✅ | Suivi › Suivi des enveloppes ; carte « Enveloppes » de l'accueil de pilotage ; jauges du tableau d'avancement et de Propositions. Manager et Saisie : jauges de leur accueil et de Propositions seulement |

### 3.6 Circuit de validation

| Fonctionnalité | Admin | RH | Dir. | CODIR | N+1 | Mgr | Saisie | Vue | Où et quand |
|---|---|---|---|---|---|---|---|---|---|
| « Transmettre mes propositions » d'une équipe (verrouille et transmet) | — | — | — | — | — | ✅ | ✅ | — | **trois endroits** : bouton principal de l'accueil du manager ; bloc de validation dans Propositions ; pied de la fiche du dernier salarié examiné |
| Relancer un manager (copier une relance) | ✅ | ✅ | — | — | ✅ | — | — | — | Accueil, tableau « Avancement », ligne d'équipe ; pendant la saisie |
| Examiner un dossier d'équipe | — | — | 🟡 | 🟡 | 🟡 | — | — | — | Accueil : « Examiner le dossier à valider » ou liste des dossiers à examiner ; ouvre Propositions filtrée sur l'équipe ; quand le dossier est chez la personne |
| Valider un dossier (transmet au niveau suivant, ou valide tout à la fin) | — | — | 🟡 | 🟡 | 🟡 | — | — | — | Propositions filtrée sur l'équipe, « Valider le dossier » |
| Valider plusieurs dossiers d'un coup | — | — | 🟡 | 🟡 | 🟡 | — | — | — | Accueil, bloc des dossiers à valider, « Valider les N dossiers » |
| Comparer les changements après retour | — | — | 🟡 | 🟡 | 🟡 | ✅ | ✅ | — | Dans le dossier accessible, détail « Avant / après le dernier renvoi » |
| Retransmettre à l’identique | — | — | — | — | — | ✅ | ✅ | — | Confirmation explicite après relecture du motif, inscrite dans l’historique |
| Demander une correction au manager, avec un motif | — | — | 🟡 | 🟡 | 🟡 | — | — | — | Propositions filtrée sur l'équipe, « Demander une correction » |
| Suivre les validations | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 👁️ | Accueil (bouton « Suivre les validations » pour les RH, tuiles, bloc « Suivi des validations ») ; détail du circuit et historique dans chaque ligne |

```mermaid
sequenceDiagram
  autonumber
  actor M as Manager
  actor N as Chef de service (N+1)
  actor C as CODIR
  actor D as Direction
  actor R as RH
  M->>M: Saisit dans Propositions ou la fiche
  M->>N: « Transmettre mes propositions » (accueil, bloc de suivi, pied de fiche)
  Note over N: Accueil › « Examiner le dossier »<br/>puis Propositions filtrée
  alt correction
    N-->>M: « Demander une correction » (motif)
  else accord
    N->>C: « Valider le dossier »
  end
  C->>D: « Valider le dossier » (ou « Valider les N dossiers » à l'accueil)
  D->>D: Validation finale : toutes les mesures de l'équipe sont validées
  R-->>M: À tout moment avant la validation finale : « Signaler », « Valider le changement de plage » (fiche)
```

Chaque valideur peut ajuster une mesure transmise tant que le dossier est chez lui. Si une même personne occupe deux étapes du circuit, une seule étape est gardée.

### 3.7 Annonces, bilans et analyses, fiche, aide

| Fonctionnalité | Admin | RH | Dir. | CODIR | N+1 | Mgr | Saisie | Vue | Où et quand |
|---|---|---|---|---|---|---|---|---|---|
| Préparer le texte d'une annonce | — | — | — | — | — | ✅ | ✅ | — | **deux endroits** : Annonces, ligne du salarié **et** fiche salarié, bloc « Décisions » |
| Marquer comme annoncée ou annuler le marquage | — | — | — | — | — | ✅ | ✅ | — | Annonces |
| Bilans et analyses | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Suivi › Bilans et analyses, sur le périmètre autorisé |
| Préparation des exports SI RH dans le modèle | — | — | — | — | — | — | — | — | Le menu Bilans et analyses propose la consultation des résultats. Les anciens boutons d’export ont été retirés. |
| Ouvrir la fiche d'un salarié | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | depuis Propositions, Organigramme, Annonces, l'accueil, la recherche, Paramètres › Imports et organisation |
| Nuage GF/NR selon l'âge, points nommés | ✅ | ✅ | ✅ | ✅ | — | — | — | — | fiche salarié ; Manager, N+1, Saisie et Vue voient des points anonymes |
| Recherche (Ctrl K) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | barre du haut, Ctrl K ou « / » ; propose les pages du menu de la personne et les salariés de son périmètre |
| Aide | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | tiroir Aide |

### 3.8 Droits

| Fonctionnalité | Admin | RH | Dir. | CODIR | N+1 | Mgr | Saisie | Vue | Où et quand |
|---|---|---|---|---|---|---|---|---|---|
| Donner ou retirer une habilitation | ✅ | — | — | — | — | — | — | — | Paramètres › Droits (pas sur soi-même, pas le dernier administrateur) ; en secours, ligne de commande du serveur |
| Voir les habilitations et le journal | ✅ | 👁️ | 👁️ | — | — | — | — | — | Paramètres › Droits |
| Voir la matrice « qui peut faire quoi » | 👁️ | 👁️ | 👁️ | — | — | — | — | — | Paramètres › Droits (matrice) **et** Paramètres › Délégations (tableau « Qui voit quoi ») |
| Choisir son rôle actif | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | menu du profil, seulement avec plusieurs habilitations |

## 4. Fonctionnalités accessibles à plusieurs endroits

Les flèches pleines mènent à l'endroit où l'on agit ; les flèches en pointillé sont de simples raccourcis vers ce même endroit.

```mermaid
flowchart LR
  F1([Proposer une mesure]) --> P[Propositions]
  F1 --> FI[Fiche salarié]
  F2([Transmettre mes propositions]) --> AM[Accueil manager]
  F2 --> SV[Bloc de validation dans Propositions]
  F2 --> FI
  F3([Changer le profil d'un salarié]) --> PE[Paramètres › Primes et profils]
  F3 --> FI
  F4([Changer l'équipe d'un salarié]) --> OR[Organigramme › Modifier]
  F4 --> PI[Paramètres › Imports et organisation]
  F5([Responsable de direction]) --> OR
  F5 --> PC[Paramètres › CODIR]
  F5 --> PD[Paramètres › Droits]
  F6([Ouvrir la saisie]) --> PCa[Paramètres › Campagne]
  F6 --> BA[Bandeau de toutes les rubriques]
  F7([Répartir les enveloppes]) --> PEnv[Paramètres › Budget › Répartition des enveloppes]
  MR[Menu « Répartir les NR »] -.-> PEnv
  AC[Accueil selon les tâches en attente] -.-> PEnv
  TD[Points d'attention « Répartir », « Ajuster »] -.-> PEnv
  F8([Préparer une annonce]) --> AN[Annonces]
  F8 --> FI
  F9([Matrice des droits]) --> PD
  F9 --> PDe[Paramètres › Délégations]
  F10([Points à compléter de l'organisation]) --> ACR[Accueil RH]
  F10 --> OR
```

## 5. Ce que chaque rôle voit à l'accueil

Sur l’accueil d’équipe, les salariés à examiner et les corrections précèdent les compteurs. Les points d’attention signalent les dépassements NR et les délais depuis le dernier avancement. Sur les accueils de pilotage, les utilisateurs consultent les points d’attention de leur périmètre, l’avancement, les enveloppes puis les analyses dépliables. Sur téléphone, les boutons des alertes se trouvent sous chaque message.

| Accueil | Rôles | Bouton principal | Autres boutons |
|---|---|---|---|
| Accueil d'équipe | Manager, Saisie | [Six étapes de la revue](../docs/PARCOURS.md#manager) | Raccourcis vers les fiches et tâches concernées |
| Pilotage RH | Admin, RH | Suivre les validations, préparer la campagne ou répartir les enveloppes | Liste de préparation et alertes |
| Pilotage de la campagne | Direction | Examiner les dossiers en attente ou répartir les enveloppes | Suivi des enveloppes |
| Ma direction | CODIR | Examiner les dossiers, répartir les NR ou voir les propositions | Points d’attention |
| Suivi de la campagne | Chef de service, Vue | Le N+1 examine les dossiers ou consulte les propositions. Le profil Vue consulte sans action de validation. | Suivi des enveloppes |

## 6. Cas où le rôle seul ne suffit pas

| Situation | Règle | Code |
|---|---|---|
| Campagne en préparation ou clôturée | personne ne saisit de mesure ; les RH ne modifient plus les paramètres d'une campagne clôturée | `canEdit`, `ok = canAdm() && statut !== 'cloturee'` |
| Saisie d'une équipe verrouillée | le manager ne modifie plus que les mesures renvoyées ; seul le valideur qui a le dossier ajuste | `canEdit`, `locked`, `pendingFor` |
| Mesure validée | plus personne ne la modifie, sauf la réserve CODIR | `canEdit` |
| Salarié exclu de la campagne | aucune mesure possible | `exclu` |
| JDD, RVI, PVPA | seulement si le profil du salarié les coche (RG-143) | `primeOk` |
| Organisation pendant la validation | changement d'équipe, de N+1 ou de responsable refusé pour les équipes en validation | `orgSet`, `setSupervisor`, `setDumOwner`, `setDirector` |
| Délégation | active seulement entre ses dates | `delAct` |

## 7. Sources

- Navigation : `navFor` dans `src/state/ui.ts` ; sous-menus et profil dans `src/components/Shell.tsx`.
- Rubriques de Paramètres : `TABS` et `ADMIN_GROUPS` dans `src/views/Admin.tsx`.
- Contrôles : `canAdm`, `canEnv`, `canRep`, `canRes`, `canEdit`, `myTeams`, `allowedTeams`, `pendingFor`, `submitTeam`, `reviewTeam`, `addExc`, `orgSet` dans `src/state/model.ts`.
- Serveur : `server/app.mjs` (routes `/api/moi`, `/api/moi/role`, `/api/habilitations`) et `server/habilitations.mjs`.
- Matrice affichée dans l'application : `MATRICE` dans `src/views/admin/Droits.tsx` ; tableau « Qui voit quoi » dans `src/views/admin/Delegations.tsx`.

## 8. Doublons et incohérences repérés

> État initial avant les corrections du 17 décembre. Voir le [suivi de l’audit](../docs/AUDIT.md) pour les chantiers réalisés et restants.

Classés du plus gênant au moins gênant. Rien n'est corrigé dans cette PR : chaque point attend une décision d'Adri.

### Incohérences de droits

1. **La Direction peut fixer et répartir les NR, alors que la matrice dit le contraire.** `canRep` laisse modifier les enveloppes à tout profil `rh` ou `dir` qui n'est pas membre du CODIR (`src/state/model.ts`, `canRep` et `canEnv`). La Direction peut donc changer le total NR de l'unité, la part de chaque direction et la réserve CODIR. La matrice de l'écran Droits réserve « Attribuer les NR aux directions » aux RH et à l'administrateur (`src/views/admin/Droits.tsx`, `MATRICE`), et le bouton d'accueil de la Direction s'appelle « Voir les dotations », comme si elle ne faisait que regarder. Il faut choisir : soit la Direction modifie (et la matrice et le bouton changent), soit elle ne fait que voir (et `canRep` exclut `dir`).
2. **La matrice de l'écran Droits n'est plus à jour.** Elle ne mentionne pas la répartition des primes par le CODIR (PR 39 et 40 : `REP_KEYS` couvre NR, RVI, PVPA, reconnaissance et enveloppe globale), ni la validation des changements de plage par les RH, ni la réserve CODIR (RH et Direction). « Valider ou renvoyer un dossier » est coché pour la colonne « Manager », qui mélange le manager d'équipe (qui ne valide pas) avec le chef de service et le CODIR (qui valident).
3. **Deux tableaux de droits qui se contredisent.** Paramètres › Délégations affiche un tableau « Qui voit quoi » (`src/views/admin/Delegations.tsx`, `PROFILS`) en plus de la matrice de Paramètres › Droits. Il dit « Manager : Validation Non », alors que le chef de service et le CODIR, libellés « Manager », valident. Il ne connaît ni l'administrateur, ni Saisie, ni Vue. Un seul tableau suffirait, dans Droits.
4. **Le CODIR voit les points nommés du nuage GF/NR, le chef de service non.** `anonPts` anonymise pour `manager`, `mdm` et `lecteur`, mais le CODIR a le rôle `dir` : il voit les noms (`src/state/model.ts`, `anonPts`). Le tableau « Qui voit quoi » dit seulement « points anonymes ou nommés » pour les managers. À trancher : le CODIR voit-il les noms ?
5. ~~**Le motif d'une exception**~~ : sans objet depuis la suppression des exceptions (spec 004, 18 déc. 2026).
6. **Les exports SI RH n'ont aucun contrôle de rôle.** Suivi › Reportings propose les fichiers Ariel ACR, EVIC et FG Non Stat à tous les rôles, manager et Vue compris, pour leur périmètre (`src/views/Bilan.tsx`). Ces fichiers sont destinés à la paie : ils devraient sans doute être réservés aux RH.
7. **Le serveur ne contrôle que les habilitations.** Toutes les autres règles (qui saisit, qui valide, qui paramètre) sont vérifiées dans le navigateur, sur des données gardées dans le navigateur. C'est cohérent avec le mode actuel (les données ne quittent pas le poste), mais la matrice de l'écran Droits le dit en commentaire seulement. Le jour où les données de campagne passeront par le serveur, chaque ligne des tableaux du § 3 devra devenir un contrôle côté serveur.
8. **Deux actions RH sans contrôle de rôle dans le modèle.** `rhOk` (valider un changement de plage) et `rhFlag` (signaler une anomalie) ne vérifient pas le rôle : seul l'écran cache les boutons aux autres (`src/components/Actions.tsx`). Les autres actions RH, comme `addExc` ou `orgSet`, vérifient le rôle dans le modèle.

### Deux sources de vérité pour la même information

9. **Responsable d'une direction (CODIR) : trois endroits.** Organigramme › Modifier, Paramètres › CODIR et Paramètres › Droits (une habilitation « Manager » sur une direction appelle `syncDumOwner`). Les deux premiers changent le responsable dans l'organisation ; le troisième change aussi qui peut se connecter comme CODIR. Une personne nommée responsable dans l'organigramme n'a donc pas forcément l'habilitation qui lui permet de valider, et l'inverse. Proposition : garder l'organigramme comme seul endroit, et retirer la rubrique Paramètres › CODIR qui fait doublon.
10. **Manager d'équipe et chef de service : l'organigramme et les droits ne se parlent pas.** Changer le manager ou le N+1 dans l'organigramme (`orgSet`, `setSupervisor`) ne touche pas aux habilitations, et une habilitation « Manager » sur une équipe ou un service ne change pas l'organigramme (seul le cas de la direction est synchronisé). Le circuit de validation suit l'organigramme ; les droits de connexion suivent les habilitations. Les deux peuvent diverger.
11. **Direction : même chose.** La Direction qui valide en dernier est choisie dans l'organigramme (`setDirector`) ; la personne qui se connecte comme Direction est celle qui a une habilitation `dir` sans périmètre.

### Doublons d'écrans ou de boutons

12. **Changer l'équipe d'un salarié : deux endroits.** Organigramme › Modifier et Paramètres › Imports et organisation, tableau « Équipe de chaque salarié ». La PR 35 avait retiré le tableau des rattachements d'équipes de Données au profit de l'organigramme ; celui des salariés est resté. Proposition : le retirer aussi.
13. **« Ouvrir la saisie » : deux endroits.** Dans la liste des campagnes (Paramètres › Campagne) et dans un bandeau répété en haut de toutes les rubriques de Paramètres tant que la campagne est en préparation (`src/views/Admin.tsx`).
14. **Un écran, cinq façons d'y aller, quatre noms.** Paramètres › Enveloppes s'ouvre par le sous-menu (« Enveloppes »), le menu du CODIR (« Répartir les NR »), le bouton d'accueil RH (« Attribuer les NR »), celui de la Direction (« Voir les dotations ») et celui du CODIR (« Répartir les NR »). Le titre de la page CODIR est « Répartition NR », alors qu'elle répartit aussi les primes et les enveloppes de reconnaissance et globale depuis la PR 40. Proposition : un seul nom, par exemple « Répartir les enveloppes », partout.
15. **Deux écrans pour suivre les enveloppes.** Suivi › Enveloppes (consommation) et Paramètres › Enveloppes (répartition) affichent les mêmes enveloppes par direction et par équipe, avec des jauges dans l'un et des montants dans l'autre. Le manager n'a pas accès au premier mais voit ses jauges sur son accueil et dans Propositions.
16. **Points à compléter de l'organisation : deux endroits.** Sur l'accueil des RH et en bandeau de l'organigramme (`orgDiagnostic`). C'est un raccourci voulu, à garder si Adri le souhaite.

### Restes et petits écarts

17. **Texte explicatif dans Paramètres › CODIR.** La phrase « Chaque direction doit avoir un responsable qui valide les propositions et répartit les NR. » (`src/views/admin/Codir.tsx`) va contre la règle « pas de textes explicatifs dans l'application ». Les descriptions des rubriques dans `TABS` (`src/views/Admin.tsx`) ne sont pas affichées.
18. ~~**Code mort.**~~ `setForfait` est supprimée avec les exceptions (spec 004) ; `setComment` reste sans écran.
19. **Relance des managers.** « Copier une relance » est proposé au chef de service et aux RH, pas au CODIR ni à la Direction, qui suivent pourtant l'avancement des mêmes équipes.
20. **Libellé « Manager » pour trois rôles.** Le CODIR, le chef de service et le manager d'équipe s'affichent tous « Manager » (décision du commit local du 16 déc.). Dans les tableaux de droits, une seule colonne « Manager » ne permet donc pas de dire qui valide et qui saisit : d'où le point 2.
