# 03. Parcours utilisateurs

## 1. Profils [Existant]

Les profils sont définis dans `src/domain/types.ts` (`Role`) et libellés dans `src/domain/demo.ts` (`ROLES`).

| Code | Profil | Mission dans la campagne | Profil de démo |
|---|---|---|---|
| `manager` | Manager | Propose les mesures de son équipe et les transmet | Karim Benali (Maintenance mécanique), Solène Ferrand (Automatismes) |
| `mdm` | Manager de managers (chef de service) | Suit les propositions de ses équipes, en lecture | Hélène Marchetti |
| `rh` | RH | Paramètre la campagne, importe les données, contrôle les propositions | Inès Gauthier |
| `dir` | Direction | Fixe les enveloppes, arbitre (valide, corrige, renvoie) | Philippe Arnaud |
| `coord` | Coordination de campagne | Pilote la campagne, mêmes droits d'administration que les RH, sans contrôle | Margaux Delorme |

**[Existant]** On change de profil avec le menu « Vous êtes » en haut de l'écran. **[Proposé]** Le profil viendra de l'annuaire (voir [07](07-authentification.md)) et le menu disparaîtra, sauf éventuellement une fonction d'emprunt d'identité réservée et tracée (PV-07).

## 2. Écrans [Existant]

| Écran | Ancre | Profils | Contenu principal |
|---|---|---|---|
| Tableau de saisie | `#saisie` | Tous (saisie : manager, direction) | Navigation regroupement → équipe (hors manager), enveloppe globale, jauges par enveloppe, filtres (recherche, équipe, GF, ancienneté, statut, alerte), tableau d'une ligne par salarié avec saisie des mesures, bouton « Transmettre à la direction » (manager). |
| Enveloppes | `#enveloppes` | Tous | Pour chaque dispositif : dotation, proposé, validé, solde par équipe et total. |
| Contrôle et arbitrage | `#arbitrage` | Tous (actions : direction, RH) | Compteurs et filtres : à arbitrer, avec alerte RH, modifiées depuis l'envoi, renvoyées, validées. Actions par mesure. |
| Bilan de campagne | `#bilan` | Tous | Surcoût sur l'année, en année pleine, primes, bénéficiaires, par équipe ; sorties (Excel consolidé, SI RH, bilan direction, fiche individuelle). |
| Organigramme | `#orga` | Tous (modification : RH, coordination) | Entité → regroupements → équipes → salariés ; changement de manager, regroupement, équipe. |
| Administration | `#admin` | RH, coordination, direction | Onglets Campagnes, Paramétrage, Enveloppes, Barème, Données et rattachements, Délégations, Droits. |
| Fiche salarié | `#fiche-<NNI>` (tiroir) | Selon le périmètre | Situation, effet de la campagne, évolution sur 5 ans, nuage GF/NR par âge, extraction RH, mesures avec journal et actions, commentaire du manager, préparation de l'annonce. |
| Assistant | tiroir | Tous | Questions suggérées et réponses calculées sur le périmètre. |

### 2.1 Carte de navigation

```mermaid
flowchart LR
  TOP["Barre du haut<br/>profil, campagne, périmètre, Assistant"]
  S["Tableau de saisie"]
  EN["Enveloppes"]
  AR["Contrôle et arbitrage"]
  BI["Bilan"]
  OR["Organigramme"]
  AD["Administration"]
  FI["Fiche salarié (tiroir)"]
  AS["Assistant (tiroir)"]
  subgraph ADM["Onglets d'administration"]
    A1[Campagnes]; A2[Paramétrage]; A3[Enveloppes]; A4[Barème]; A5[Données et rattachements]; A6[Délégations]; A7[Droits]
  end
  TOP --> AS
  S --> FI
  AR --> FI
  BI --> FI
  OR --> FI
  AD --> ADM
```

## 3. Calendrier d'une campagne

```mermaid
timeline
  title Campagne 2027 (démo)
  Préparation : RH et coordination créent la campagne, importent l'extraction RH et le barème, fixent les enveloppes avec la direction
  2 déc. 2026 Ouverture : les managers saisissent leurs propositions
  22 janv. 2027 Transmission : date limite de transmission à la direction
  12 févr. 2027 Arbitrage : la direction valide, corrige ou renvoie, les RH contrôlent en parallèle
  31 mars 2027 Clôture : lecture seule, exports vers le SI RH, annonces aux salariés
```

Dates d'effet par défaut : 1er janvier pour les avancements, 1er mars pour les primes.

## 4. Parcours par profil

### 4.1 Manager : proposer et transmettre

```mermaid
flowchart TD
  A([Ouvre REM]) --> B["Tableau de saisie de son équipe<br/>« Bonjour Karim »"]
  B --> C{Campagne ouverte ?}
  C -- non --> C1["Bandeau : en préparation ou clôturée<br/>lecture seule"]
  C -- oui --> D["Consulte les jauges<br/>(enveloppe globale, NR, primes, reconnaissance)"]
  D --> E["Filtre (GF, ancienneté, statut, alerte)"]
  E --> F["Ouvre une fiche salarié<br/>historique, nuage anonyme, extraction RH"]
  F --> G["Saisit dans le tableau :<br/>NR individuels, changement de GF, date d'effet,<br/>prime de perf. en € ou en %, prime exceptionnelle,<br/>augmentation pour un non statutaire"]
  G --> H["Voit nouveau NR, nouveau fixe,<br/>statut, alertes"]
  H --> I{Dépassement d'enveloppe ?}
  I -- oui --> I1["Bandeau d'avertissement<br/>(non bloquant)"]
  I -- non --> J
  I1 --> J["Écrit un commentaire dans la fiche"]
  J --> K["« Transmettre à la direction (n) »"]
  K --> L["Suit l'avancement dans Contrôle et arbitrage"]
  L --> M{Mesure renvoyée ?}
  M -- oui --> G
  M -- non --> N{Validée ?}
  N -- oui --> O["Prépare l'annonce depuis la fiche"]
  N -- non --> P["Peut encore ajuster<br/>(« modifiée après envoi »)"] --> L
```

Points d'attention :

- La saisie se valide à la sortie du champ (`CommitInput`). Chaque saisie affiche une notification avec « Annuler ».
- Un changement de GF ajoute automatiquement 2 NR et consomme 2 unités.
- Après transmission, le manager peut encore modifier une mesure tant qu'elle n'est pas validée : la direction et les RH voient l'ancienne et la nouvelle valeur.
- Un manager qui a reçu une délégation de saisie voit et saisit aussi pour l'équipe déléguée ; une délégation de lecture lui donne la vue sans la saisie.

### 4.2 Manager de managers : suivre

- Tableau de saisie en lecture, avec navigation regroupement → équipe et jauges par niveau.
- Arbitrage : vue de l'avancement, sans action.
- Fiche : nuage GF/NR anonyme.
- **[À valider]** Le code lui donne accès à **toutes** les équipes de l'unité, alors que l'écran Délégations annonce « toutes ses équipes » (PV-05).

### 4.3 RH : préparer, contrôler, clôturer

```mermaid
flowchart TD
  subgraph Préparation
    R1["Crée la campagne<br/>(nom, année, 4 dates, recopie du paramétrage)"] --> R2["Importe l'extraction « Outil Reconnaissance »<br/>(.xlsx/.xlsb)"]
    R2 --> R3["Vérifie le rapport d'import<br/>(lignes ignorées, NR hors grille)"]
    R3 --> R4["Ajuste rattachements :<br/>équipe d'un salarié, regroupement, manager"]
    R4 --> R5["Remplace le barème si besoin"]
    R5 --> R6["Paramètre : dates d'effet, plafond de prime,<br/>délai depuis le dernier avancement, libellés"]
    R6 --> R7["Fixe les enveloppes avec la direction"]
    R7 --> R8["Ajoute des délégations (congés)"]
    R8 --> R9["Ouvre la saisie"]
  end
  subgraph Contrôle
    C1["Arbitrage : filtre « À arbitrer » ou « Avec alerte RH »"] --> C2{Conforme ?}
    C2 -- oui --> C3["« Conforme »"]
    C2 -- non --> C4["« Signaler » une anomalie<br/>(texte ≥ 5 caractères)"]
  end
  subgraph Clôture
    K1["Clôture la campagne (confirmation)"] --> K2["Bilan : exports Excel consolidé et SI RH"]
  end
  Préparation --> Contrôle --> Clôture
```

### 4.4 Direction : doter et arbitrer

```mermaid
flowchart TD
  D1["Administration, onglet Enveloppes :<br/>ratio ou unités par équipe pour les NR,<br/>% de masse ou montant pour les primes"] --> D2["Suit les enveloppes et le bilan"]
  D2 --> D3["Arbitrage : « À arbitrer »"]
  D3 --> D4{Pour chaque mesure}
  D4 -- "Valider" --> D5{Alerte ouverte ?}
  D5 -- non --> D6["Validée, plus modifiable"]
  D5 -- oui --> D7["Justification ≥ 10 caractères<br/>puis validée"]
  D4 -- "Renvoyer" --> D8["Commentaire ≥ 5 caractères<br/>retour au manager"]
  D4 -- "Modifier" --> D9["Fiche puis tableau :<br/>correction tracée « par la direction »"]
  D9 --> D4
  D6 --> D10["Bilan pour la direction (texte)"]
```

### 4.5 Coordination : piloter

Mêmes droits que les RH sur l'administration (campagnes, paramétrage, enveloppes, import, barème, rattachements, délégations), vue d'ensemble de l'arbitrage, **sans** action de contrôle ni de validation.

## 5. Interactions transverses

| Interaction | Comportement [Existant] | Cible [Proposé] |
|---|---|---|
| Annuler | Notification de 5 s avec « Annuler », un seul niveau | Action inverse côté serveur sur l'objet modifié |
| Lien direct vers une fiche | `#fiche-H40218` ; refus si hors périmètre | Identique, le contrôle se fait aussi côté API (404) |
| Accessibilité | Lien d'évitement, focus géré à l'ouverture et à la fermeture des tiroirs, `aria-*`, Échap ferme la modale ou le tiroir | Inchangé |
| Exports | Copie dans le presse-papiers, aperçu des 8 premières lignes | Téléchargement de fichiers générés par l'API |
| Assistant | Questions suggérées, réponse avec sa source et la date du calcul, synthèse modifiable et copiable | Endpoint dédié (voir [04](04-contrats-api.md)) |
| Réinitialiser la démo | Bouton dans le menu latéral | Supprimé en production |

## 6. Matrice écrans × profils

| Fonction | Manager | MdM | RH | Direction | Coordination |
|---|---|---|---|---|---|
| Voir le tableau de saisie | son périmètre | toutes équipes | toutes équipes | toutes équipes | toutes équipes |
| Saisir une mesure | ses équipes (+ délégations de saisie) | – | – | toutes | – |
| Transmettre | ses équipes | – | – | – | – |
| Valider, renvoyer | – | – | – | oui | – |
| Contrôle conforme, anomalie | – | – | oui | – | – |
| Commenter un salarié | ses équipes | – | – | – | – |
| Points nommés dans le nuage | non | non | oui | oui | oui |
| Administration : campagnes, paramètres, import, barème, organisation, délégations | – | – | oui | lecture | oui |
| Administration : enveloppes | – | – | oui | oui | oui |
| Exports | son périmètre | son périmètre | tout | tout | tout |
