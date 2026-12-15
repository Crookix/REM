# 01. Architecture technique

## 1. Architecture actuelle [Existant]

### 1.1 Vue d'ensemble

```mermaid
flowchart LR
  subgraph Navigateur["Navigateur de l'utilisateur"]
    direction TB
    UI["Vues React<br/>src/views, src/components"]
    UIS["État d'interface<br/>src/state/ui.ts"]
    MOD["Modèle et règles métier<br/>src/state/model.ts"]
    DOM["Domaine<br/>grille, import RH, formats, démo<br/>src/domain"]
    LS[("localStorage<br/>clé rem-demo-v1")]
    CLIP["Presse-papiers<br/>(exports)"]
    XL["Fichier Excel RH<br/>.xlsx / .xlsb"]
    UI --> UIS
    UI --> MOD
    MOD --> DOM
    MOD <--> LS
    UI --> CLIP
    XL -- "lu par SheetJS" --> DOM
  end
  CF["Cloudflare Pages<br/>fichiers statiques + en-têtes de sécurité"] -- "HTML, JS, CSS" --> Navigateur
```

L'application est un site statique. Le serveur (Cloudflare Pages) ne fait que servir les fichiers construits par Vite (`dist/`). Aucune requête réseau applicative n'est émise : le code ne contient aucun `fetch` ni appel HTTP.

### 1.2 Pile technique

| Élément | Version (package.json) | Rôle |
|---|---|---|
| React, React DOM | ^19.3 | Interface |
| TypeScript | ^5.9 | Typage, `tsc -b` avant le build |
| Vite | ^8.4 | Serveur de dev, build |
| Vitest | ^5.1 | Tests unitaires (`tests/`) |
| SheetJS (`xlsx`) | ^0.18.5 | Lecture de l'extraction Excel, chargé à la demande |
| Node | 22 ou plus | Outillage |

Hébergement : Cloudflare Pages, en-têtes dans `public/_headers` (`X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: same-origin`, `Permissions-Policy`, cache immuable sur `/assets/*`).

### 1.3 Composants et responsabilités

| Composant | Fichiers | Responsabilités |
|---|---|---|
| **Point d'entrée** | `src/main.tsx`, `src/App.tsx` | Montage React, routage par ancre (`#saisie`, `#fiche-H40218`), cadre (menu latéral, barre du haut avec le choix du profil et de la campagne), tiroir, fenêtre modale, notifications avec « Annuler », infobulles. |
| **État d'interface** | `src/state/ui.ts` | Vue courante, filtres, onglet d'administration, tiroir, modale, toast, historique de l'assistant. Mécanisme de rafraîchissement global `emit()` + `useSyncExternalStore`. |
| **Modèle** | `src/state/model.ts` | Référentiels en mémoire (`E`, `TEAMS`, `USERS`, index `EMP`, `TEAM`), état persistant `S` (`AppState`), règles de calcul (enveloppes, coûts, alertes, statuts), droits (`scopeTeams`, `canEdit`, `canAdm`, `canEnv`), mutations (saisie, transmission, validation, renvoi, contrôle RH, campagnes, enveloppes, organisation, délégations, import), persistance (`load`, `save`), annulation à un niveau (`snap`, `restoreUndo`), bilan et exports. |
| **Grille** | `src/domain/grille.ts`, `ieg2027.json` | Grille IEG au 1er janvier 2027 (NR 60 à 370, échelons 4 à 12), navigation de cran en cran (`lvl`), salaire mensuel et annuel (`mens`, `sal`), estimation de l'échelon par l'âge, lecture d'une grille collée depuis Excel. |
| **Import RH** | `src/domain/importRH.ts` | Correspondance des colonnes (`XCOL`), lecture des cellules (nombres, dates Excel, anciennetés), détection des non statutaires, contrôle des doublons, choix de l'onglet. |
| **Démo** | `src/domain/demo.ts` | 27 salariés fictifs, 3 équipes, 6 profils, campagne 2027, date du jour figée (`TODAY = 2026-12-11`). |
| **Formats** | `src/domain/format.ts` | Montants, pourcentages, dates en français, lecture des nombres saisis. |
| **Types** | `src/domain/types.ts` | Interfaces `Employee`, `Measure`, `Campaign`, `Delegation`, `AppState`, etc. |
| **Vues** | `src/views/*.tsx` | Saisie, Enveloppes, Arbitrage, Bilan, Organigramme, Administration (7 onglets), Fiche salarié, Assistant. |
| **Composants** | `src/components/*.tsx` | Jauges d'enveloppe, graphiques (évolution, nuage GF/NR par âge), boutons d'action sur une mesure, listes de rattachement, champ validé à la sortie. |

### 1.4 Flux de données interne

1. Au démarrage, `load()` lit `localStorage`. S'il est vide ou d'une version inconnue, `seed()` crée la démo.
2. `hydrate()` reconstruit les référentiels : grille, salariés et équipes (démo ou import), surcharges d'organisation, libellés de campagne.
3. Chaque action de l'utilisateur appelle une mutation du modèle qui prend un instantané pour l'annulation (`snap()`), modifie `S`, écrit `localStorage` (`save()`), puis l'interface se redessine entièrement (`emit()`).
4. Tous les agrégats (enveloppes, bilan, statuts, alertes) sont **recalculés à la volée** à chaque affichage. Aucun n'est stocké.

### 1.5 Limites de l'architecture actuelle

| Limite | Conséquence |
|---|---|
| Données dans un seul navigateur | Pas de partage entre utilisateurs : le manager et la direction ne voient pas les mêmes données. |
| Pas d'authentification | N'importe qui peut prendre n'importe quel profil. Les contrôles de droits sont purement visuels. |
| Données nominatives dans le navigateur | L'extraction RH complète (salaires, absences, âge, sexe) est stockée en clair dans `localStorage`. |
| Date du jour figée, années codées en dur | `TODAY = '2026-12-11'`, âge et ancienneté calculés sur 2026 (`model.ts`, `importRH.ts`). |
| Annulation à un seul niveau | Un seul instantané global. |
| Exports par presse-papiers | Pas de fichier .xlsx ni de dépôt vers le SI RH. |

## 2. Architecture cible [Proposé]

### 2.1 Vue d'ensemble

```mermaid
flowchart LR
  subgraph Client["Poste utilisateur"]
    SPA["Frontend React/TS<br/>(conservé, couche d'accès API ajoutée)"]
  end
  subgraph SI["Infrastructure"]
    RP["Reverse proxy / WAF<br/>TLS, en-têtes"]
    API["API REM<br/>Python, FastAPI"]
    WK["Tâches de fond<br/>import RH, exports"]
    DB[("PostgreSQL")]
    OBJ[("Stockage fichiers<br/>imports, exports")]
  end
  IDP["Annuaire d'entreprise<br/>Entra ID / AD (OIDC)"]
  SIRH["SI RH / paie<br/>(Ariel, FG Non Stat)"]

  SPA -- "HTTPS JSON /api/v1" --> RP --> API
  SPA -- "Connexion OIDC (code + PKCE)" --> IDP
  API -- "Validation des jetons (JWKS)<br/>groupes, profil" --> IDP
  API <--> DB
  API --> WK
  WK <--> DB
  WK <--> OBJ
  WK -. "fichiers d'intégration<br/>(manuel ou automatisé, à valider)" .-> SIRH
```

### 2.2 Répartition des responsabilités

| Responsabilité | Aujourd'hui | Cible |
|---|---|---|
| Affichage, navigation, saisie | Frontend | Frontend (inchangé) |
| Calculs d'affichage instantanés (nouveau NR, nouveau fixe, taux de prime pendant la saisie) | Frontend | Frontend **et** backend. Le backend fait foi, le frontend peut garder un calcul local pour la réactivité. |
| Règles de gestion (droits, statuts, transitions, alertes, enveloppes) | Frontend | **Backend** (source de vérité). Le frontend affiche ce que renvoie l'API. |
| Périmètre de visibilité | Frontend (filtre d'affichage) | **Backend** : l'API ne renvoie jamais une donnée hors périmètre. |
| Persistance | localStorage | PostgreSQL |
| Historique des mesures | Tableau `log` dans chaque mesure | Table `measure_event` en ajout seul |
| Annulation | Instantané global | Action inverse par mesure, ou annulation d'un événement (voir [02, RG-120](02-regles-metier.md)) |
| Import RH | Navigateur (SheetJS) | Backend (openpyxl / pyxlsb), avec rapport d'anomalies |
| Exports | Texte dans le presse-papiers | Fichiers générés par le backend (.xlsx, .csv, formats SI RH) |
| Authentification | Aucune (menu « Vous êtes ») | OIDC avec l'annuaire, session côté API |
| Assistant | Réponses calculées dans le navigateur | Endpoint de requêtes prédéfinies (aucun modèle d'IA aujourd'hui, voir PV-12) |

### 2.3 Composants backend proposés

```mermaid
flowchart TB
  subgraph API["Application FastAPI"]
    R["Routeurs HTTP<br/>/api/v1/..."]
    AUTH["Sécurité<br/>validation jeton, profil, périmètre"]
    SVC["Services métier<br/>campagnes, mesures, enveloppes,<br/>organisation, délégations, bilan"]
    CALC["Moteur de calcul pur<br/>grille, coûts, alertes, statuts"]
    IMP["Import RH<br/>lecture Excel, rapprochement"]
    EXP["Exports<br/>xlsx, csv, SI RH"]
    REPO["Accès aux données<br/>SQLAlchemy"]
  end
  R --> AUTH --> SVC
  SVC --> CALC
  SVC --> REPO
  SVC --> IMP
  SVC --> EXP
  IMP --> CALC
  EXP --> CALC
  REPO --> DB[("PostgreSQL")]
```

| Module | Responsabilité | Portage depuis |
|---|---|---|
| `calc` | Fonctions pures, sans base ni HTTP : `lvl`, `mens`, `sal`, `ech_from_age`, `units`, `delta_full`, `year_frac`, `new_situation`, `alerts`, `dotation`, `split_nr`. Testées contre les valeurs du code actuel. | `grille.ts`, `model.ts` |
| `security` | Validation du jeton OIDC, correspondance groupes → rôle, résolution du périmètre (équipes propres, déléguées, rattachées). | `scopeTeams`, `myTeams`, `canEdit`, `canAdm`, `canEnv` |
| `campaigns` | Cycle de vie des campagnes, paramètres, libellés, configuration des enveloppes. | `createCamp`, `setCamp*`, `setEnv*`, `splitNR` |
| `measures` | Saisie, transmission, validation, renvoi, contrôle RH, dates d'effet, journal. | `setVal`, `setDate`, `transmit`, `validate`, `sendBack`, `rhOk`, `rhFlag` |
| `envelopes` | Calcul dotation / proposé / validé par équipe et par périmètre. | `env`, `dotOf` |
| `org` | Équipes, regroupements, managers, changements d'équipe, délégations. | `applyImport`, `applyOrg`, `orgSet`, `addDelegation` |
| `imports` | Lecture de l'extraction, rapport, application au référentiel. | `importRH.ts`, `commitImport`, `applyImport` |
| `grid` | Barèmes versionnés. | `replaceGrid`, `parseGrid` |
| `reporting` | Bilan, exports, annonce, assistant. | `bilanData`, `exportTxt`, `annonce`, `answer` |

Le détail (arborescence, bibliothèques, conventions) est dans [09-reimplementation-python.md](09-reimplementation-python.md).

### 2.4 Exigences non fonctionnelles [Proposé, à valider]

| Thème | Proposition |
|---|---|
| Volumétrie | Quelques milliers de salariés par unité, 5 types de mesure, une campagne par an. Une base PostgreSQL unique suffit largement (PV-15). |
| Concurrence | Plusieurs utilisateurs sur la même mesure (manager et direction). Verrouillage optimiste par numéro de version sur la mesure (`version`, réponse 409). |
| Performance | Le tableau de saisie d'une unité doit s'afficher en moins de 2 s. Les agrégats d'enveloppe sont calculés en SQL ou en mémoire côté serveur, pas dans le navigateur. |
| Sécurité | TLS, jetons courts, cookie de session `HttpOnly` `Secure` `SameSite=Strict`, protection CSRF, journal d'audit, chiffrement au repos de la base, aucune donnée RH dans le navigateur au-delà de l'affichage. |
| Données personnelles | Traitement de données RH nominatives : registre RGPD, durée de conservation, minimisation (âge, sexe, absences). À valider avec le DPO (PV-16). |
| Disponibilité | Charge saisonnière (décembre à mars). Sauvegardes quotidiennes, restauration testée. |
| Traçabilité | Chaque changement de mesure, de paramètre ou d'organisation est journalisé avec l'auteur authentifié et l'horodatage serveur. |
