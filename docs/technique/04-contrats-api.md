# 04. Contrats d'interface Frontend / Backend

> **[Proposé]** dans son ensemble : le code actuel n'a **aucune API**. Les échanges ci-dessous remplacent les appels directs du frontend aux fonctions de `src/state/model.ts`. Chaque endpoint indique la fonction qu'il remplace, pour faciliter le portage. La spécification formelle est dans [openapi.yaml](openapi.yaml).

## 1. Conventions

| Sujet | Convention |
|---|---|
| Base | `/api/v1`, HTTPS uniquement |
| Format | JSON UTF-8, propriétés en `camelCase` (le backend Python expose des alias Pydantic) |
| Dates | `YYYY-MM-DD` pour les dates métier (effet, calendrier), ISO 8601 avec fuseau pour les horodatages (`2026-12-08T14:30:00+01:00`) |
| Montants | Entiers en euros pour les mesures et dotations ; décimaux à 2 chiffres pour la grille mensuelle |
| Identifiants | Campagne : UUID (l'id lisible `c2027` du prototype devient `code`) ; salarié : NNI ; équipe : UUID ; mesure : UUID |
| Authentification | Cookie de session `HttpOnly` (mode BFF, recommandé) ou `Authorization: Bearer <jeton>` (voir [07](07-authentification.md)) |
| Périmètre | Appliqué **par le serveur** à chaque requête. Une ressource hors périmètre répond **404** (et non 403) pour ne pas révéler son existence. |
| Concurrence | Les ressources modifiables portent un champ `version` (entier). Une requête de modification envoie la version connue ; si elle a changé, réponse **409** avec l'état courant. |
| Erreurs | `application/problem+json` (RFC 9457) : `type`, `title`, `status`, `detail`, `code` (code métier stable), `errors` (détail par champ). Les messages `detail` reprennent les textes français actuels. |
| Pagination | `?limit=` (défaut 200, max 1000) et `?cursor=` sur les listes de salariés et de mesures |
| Langue | Messages en français ; codes d'erreur en anglais stables |

### 1.1 Codes d'erreur métier

| Code | HTTP | Cas | Message actuel (code source) |
|---|---|---|---|
| `CAMPAIGN_NOT_OPEN` | 409 | Saisie hors campagne ouverte | – (champ désactivé) |
| `MEASURE_VALIDATED` | 409 | Modification d'une mesure validée | « Elle n'est plus modifiable par le manager. » |
| `INVALID_TRANSITION` | 409 | Validation ou renvoi d'une mesure non transmise | – |
| `JUSTIFICATION_REQUIRED` | 422 | Validation avec alerte ouverte sans justification ≥ 10 car. | « Indiquez au moins 10 caractères pour justifier la décision. » |
| `COMMENT_TOO_SHORT` | 422 | Renvoi ou anomalie < 5 car. | « Précisez ce qui doit être corrigé. » / « Décrivez l'anomalie en quelques mots. » |
| `CAMPAIGN_YEAR_INVALID` | 422 | Année hors 2020–2100 | « Indiquez une année valide, par exemple 2028. » |
| `CAMPAIGN_YEAR_EXISTS` | 409 | Année déjà prise | « Une campagne existe déjà pour 2028. Choisissez une autre année. » |
| `CAMPAIGN_DATES_MISSING` | 422 | Date manquante | « Renseignez les quatre dates du calendrier. » |
| `CAMPAIGN_DATES_ORDER` | 422 | Dates non ordonnées | « Les dates doivent se suivre : ouverture, transmission, arbitrage puis clôture. » |
| `DELEGATION_DATES_ORDER` | 422 | Fin avant début | « La date de fin est avant la date de début. » |
| `EFFECT_DATE_OUT_OF_YEAR` | 422 | Date d'effet hors année de campagne | – (bornes du champ) |
| `VALUE_OUT_OF_RANGE` | 422 | NR hors 0..5, montant négatif | – (valeur bornée silencieusement aujourd'hui) |
| `IMPORT_UNREADABLE` | 422 | Fichier illisible | « Ce fichier n'a pas pu être lu… » |
| `IMPORT_NO_HEADER` | 422 | Pas d'en-tête NNI | « Aucun onglet ne contient de colonne… » |
| `IMPORT_MISSING_COLUMNS` | 422 | Colonnes obligatoires absentes | « Colonnes obligatoires introuvables… » |
| `IMPORT_EMPTY` | 422 | Aucun salarié exploitable | « Aucun salarié exploitable… » |
| `VERSION_CONFLICT` | 409 | Version obsolète | – (nouveau) |
| `FORBIDDEN_ACTION` | 403 | Action non permise au profil sur une ressource visible | – |

## 2. Vue d'ensemble des endpoints

| Domaine | Méthode et chemin | Rôle | Remplace |
|---|---|---|---|
| Session | `GET /me` | Profil, rôle, périmètre, droits | `user`, `scopeTeams`, `canAdm`, `canEnv` |
| Session | `GET /auth/login`, `GET /auth/callback`, `POST /auth/logout` | Connexion OIDC (mode BFF) | menu « Vous êtes » |
| Campagnes | `GET /campaigns` | Liste | `S.camps` |
| | `POST /campaigns` | Créer | `createCamp` |
| | `GET /campaigns/{cid}` | Détail et paramètres | `camp()` |
| | `PATCH /campaigns/{cid}` | Modifier paramètres et libellés | `setCampField`, `setCampLib` |
| | `POST /campaigns/{cid}/open` | Ouvrir la saisie | `setCampStatus('ouverte')` |
| | `POST /campaigns/{cid}/close` | Clôturer | `setCampStatus('cloturee')` |
| Enveloppes | `GET /campaigns/{cid}/envelope-config` | Configuration des 5 dispositifs | `camp().cfg` |
| | `PUT /campaigns/{cid}/envelope-config/{key}` | Mode et paramètre (`pct`, `ratio`) | `setEnvMode`, `setEnvParam` |
| | `PUT /campaigns/{cid}/envelope-config/{key}/teams/{tid}` | Dotation d'une équipe | `setEnvValue` |
| | `POST /campaigns/{cid}/envelope-config/nr/split` | Répartir un total de NR | `splitNR` |
| | `GET /campaigns/{cid}/envelopes` | Dotation, proposé, validé par équipe et total | `env`, `dotOf` |
| Saisie | `GET /campaigns/{cid}/employees` | Lignes du tableau de saisie | `scopeEmps`, `newSit`, `stEmp`, `measuresOf` |
| | `PUT /campaigns/{cid}/employees/{nni}/measures/{type}` | Saisir, modifier ou retirer une mesure | `setVal` |
| | `PUT /campaigns/{cid}/employees/{nni}/effective-date` | Date d'effet des avancements | `setDate` |
| | `POST /campaigns/{cid}/transmissions` | Transmettre à la direction | `transmit` |
| Arbitrage | `GET /campaigns/{cid}/measures` | Liste filtrée et compteurs | `Arbitrage.tsx` |
| | `POST /measures/{mid}/validate` | Valider (avec justification si alerte) | `validate` |
| | `POST /measures/{mid}/send-back` | Renvoyer au manager | `sendBack` |
| | `POST /measures/{mid}/rh-check` | Contrôle RH conforme | `rhOk` |
| | `POST /measures/{mid}/rh-anomaly` | Signaler une anomalie | `rhFlag` |
| | `POST /measures/{mid}/revert` | Annuler la dernière action sur la mesure | `restoreUndo` |
| Fiche | `GET /campaigns/{cid}/employees/{nni}` | Fiche complète | `Fiche.tsx` |
| | `GET /campaigns/{cid}/employees/{nni}/peers` | Nuage GF/NR par âge | `AgeChart` |
| | `PUT /campaigns/{cid}/employees/{nni}/comment` | Commentaire du manager | `setComment` |
| | `GET /campaigns/{cid}/employees/{nni}/announcement` | Texte d'annonce | `annonce` |
| Bilan | `GET /campaigns/{cid}/summary` | Bilan chiffré | `bilanData` |
| | `GET /campaigns/{cid}/exports/{kind}` | Fichiers d'export | `exportTxt` |
| Organisation | `GET /org` | Entité, regroupements, équipes, managers | `TEAMS`, `grps`, `ENTITE` |
| | `PATCH /teams/{tid}` | Regroupement, manager, rattachement MdM | `orgSet('tg'|'mg'|'tm')` |
| | `PATCH /employees/{nni}` | Changement d'équipe | `orgSet('mv')` |
| Délégations | `GET /delegations`, `POST /delegations`, `DELETE /delegations/{did}` | Gérer les délégations | `addDelegation`, `removeDelegation` |
| Utilisateurs | `GET /users` | Profils (pour les listes de délégation) | `USERS` |
| Barème | `GET /grids/current`, `POST /grids`, `POST /grids/reset` | Consulter, remplacer, rétablir la grille | `replaceGrid`, `parseGrid` |
| Import | `POST /imports` | Analyser un fichier (sans l'appliquer) | `analyseFile` |
| | `POST /imports/{iid}/commit` | Appliquer l'import analysé | `commitImport`, `applyImport` |
| | `GET /imports/latest` | Dernier import et rapport | `S.imp` |
| Assistant | `POST /campaigns/{cid}/assistant` | Réponse à une question | `answer` |
| Référentiel | `GET /meta` | Types de mesure, dispositifs, statuts, rôles, matrice des droits | `TYPES`, `ENVS`, `STATUTS`, `ROLES`, `R2`, `PROFILS` |

## 3. Détail des endpoints principaux

### 3.1 `GET /me`

```json
{
  "id": "7b0c…",
  "nni": "H12345",
  "displayName": "Karim Benali",
  "role": "manager",
  "teamId": "a1f…",
  "scope": {
    "editTeamIds": ["a1f…", "c3e…"],
    "readTeamIds": ["a1f…", "c3e…", "d4b…"],
    "anonymousPeers": true
  },
  "permissions": {
    "adminCampaigns": false,
    "editEnvelopes": false,
    "editMeasures": true,
    "transmit": true,
    "arbitrate": false,
    "rhControl": false,
    "manageOrg": false
  }
}
```

`editTeamIds` = équipe propre + délégations de saisie actives ; `readTeamIds` = `editTeamIds` + délégations de lecture (manager) ou toutes les équipes (autres profils). Calcul : RG-80 à RG-82.

### 3.2 `GET /campaigns/{cid}/employees`

Paramètres : `teamId`, `group`, `q` (nom ou NNI), `gf` (nombre ou `NS`), `seniority` (`a`, `b`, `c`), `status` (libellé de statut salarié), `withOpenAlert` (booléen), `limit`, `cursor`.

Réponse (une ligne par salarié, mesures incluses pour éviter N requêtes) :

```json
{
  "items": [
    {
      "nni": "H33902",
      "name": "Yanis Haddad",
      "position": "Technicien machines tournantes",
      "teamId": "a1f…",
      "nonStatutory": false,
      "gf": 7,
      "nr": 160,
      "echelon": 6,
      "fixedSalary": 39410,
      "seniorityGf": 3.5,
      "seniorityNr": 3.5,
      "lastAdvancementYear": 2023,
      "measures": {
        "nr": { "id": "…", "value": 1, "effectiveDate": "2027-01-01", "status": "transmise", "sentValue": 1, "modifiedAfterSend": false, "rhOk": false, "rhAnomaly": null, "override": null, "alerts": [], "editable": true, "version": 3 },
        "gf": { "id": "…", "value": true, "effectiveDate": "2027-01-01", "status": "transmise", "…": "…" },
        "pp": { "id": "…", "value": 1500, "rate": 3.81, "effectiveDate": "2027-03-01", "status": "transmise", "…": "…" }
      },
      "newSituation": { "gf": 8, "nr": 185, "units": 3, "fixedSalary": 41790 },
      "employeeStatus": { "label": "En arbitrage", "tone": "tr" },
      "openAlerts": 0
    }
  ],
  "total": 27,
  "nextCursor": null
}
```

Les valeurs numériques sont illustratives. `newSituation`, `employeeStatus`, `alerts`, `editable` sont **calculés par le serveur** (RG-30, §5.1, RG-55, RG-80).

### 3.3 `PUT /campaigns/{cid}/employees/{nni}/measures/{type}`

`type` ∈ `nr`, `gf`, `ai`, `pp`, `pe`.

Requête :

```json
{ "value": 2, "version": 3 }
```

- `nr` : entier 0..5 ; `gf` : booléen ; `ai`, `pp`, `pe` : entier ≥ 0.
- Variante prime de performance en taux : `{ "rate": 4.5, "version": 3 }` → le serveur calcule `round(fixe × taux / 100)` (RG-23).
- `version` absent pour une création.

Réponses :

| Cas | Statut | Corps |
|---|---|---|
| Création ou modification | 200 | `Measure` à jour + `message` (« Modification enregistrée. », « Modification enregistrée et signalée à la direction et aux RH. », « Proposition modifiée par la direction. ») |
| Remise à 0 d'un brouillon jamais transmis | 204 | – (mesure supprimée, RG-41) |
| Valeur inchangée | 200 | `Measure` inchangée |
| Campagne non ouverte / mesure validée | 409 | `CAMPAIGN_NOT_OPEN` / `MEASURE_VALIDATED` |
| Hors droits de saisie | 403 | `FORBIDDEN_ACTION` |
| Type incompatible (ex. `gf` pour un non statutaire) | 422 | `VALUE_OUT_OF_RANGE` |

Effets : RG-40 à RG-46, journal (RG-53).

### 3.4 `PUT /campaigns/{cid}/employees/{nni}/effective-date`

```json
{ "date": "2027-04-01", "types": ["nr", "gf"] }
```

`types` vaut `["nr","gf"]` pour un statutaire, `["ai"]` pour un non statutaire. La date doit être dans l'année de la campagne. Les mesures validées sont ignorées (RG-47).

### 3.5 `POST /campaigns/{cid}/transmissions`

Requête : `{}` (toutes les équipes où l'utilisateur a la saisie) ou `{ "teamIds": ["…"] }`.

Réponse :

```json
{ "transmitted": 7, "deleted": 1, "message": "7 mesures transmises à la direction. Les RH peuvent lancer leurs contrôles." }
```

### 3.6 Arbitrage

`GET /campaigns/{cid}/measures?filter=todo|alert|modified|returned|validated`

```json
{
  "counts": { "todo": 21, "alert": 4, "modified": 2, "returned": 1, "validated": 9 },
  "items": [
    {
      "id": "…", "type": "pe", "nni": "H58812", "employeeName": "Élodie Fabre", "teamName": "Maintenance mécanique",
      "value": 2000, "display": "2 000 € (3,45 %)", "sentValue": 2000, "sentDisplay": null,
      "effectiveDate": "2027-03-01", "status": "transmise", "statusLabel": "En arbitrage",
      "alerts": ["Motif de la prime exceptionnelle non renseigné."], "override": null, "rhOk": false,
      "actions": ["validate", "send-back"], "version": 5
    }
  ]
}
```

Filtres : RG-52 et `Arbitrage.tsx` (`todo` = transmise ; `alert` = non brouillon avec alerte ouverte ; `modified` = modifiée après envoi ; `returned` = renvoyée ; `validated` = validée). Seules les mesures à valeur non nulle ou déjà transmises sont listées. Tri par nom du salarié. `actions` est calculé selon le profil (`hasActions`).

| Endpoint | Corps | Règles |
|---|---|---|
| `POST /measures/{mid}/validate` | `{ "justification": "…", "version": 5 }` (justification obligatoire si alerte ouverte, ≥ 10 car.) | RG-48 |
| `POST /measures/{mid}/send-back` | `{ "comment": "…", "version": 5 }` (≥ 5 car.) | RG-49 |
| `POST /measures/{mid}/rh-check` | `{ "version": 5 }` | RG-50 |
| `POST /measures/{mid}/rh-anomaly` | `{ "text": "…", "version": 5 }` (≥ 5 car.) | RG-51 |
| `POST /measures/{mid}/revert` | `{ "eventId": "…" }` | RG-120 (cible) |

Toutes renvoient la `Measure` à jour et un `message`.

### 3.7 Fiche salarié

`GET /campaigns/{cid}/employees/{nni}` renvoie :

- identité, poste, équipe, manager, NNI ;
- situation : GF, NR, échelon et libellé (« 9,5 à 13 ans »), âge, mensuel brut, fixe annuel, anciennetés ;
- `newSituation` ;
- `gfPeerNote` : médiane d'ancienneté des autres salariés du périmètre au même GF (`AncNote`) ;
- `history5` : 5 dernières années (RG-122) et le point « proposé » de l'année de campagne ;
- `hrExtract` : position M3E, collège, temps de travail, dispositif et montants RVI/PVPA A-1, absences, commentaire (si import réel ; **minimisation à valider**, PV-16) ;
- `measures[]` avec leur `log[]` ;
- `comment` et `commentEditable` ;
- `previousCampaigns` : historique (`hist`).

`GET /campaigns/{cid}/employees/{nni}/peers?indicator=nr|gf` :

```json
{
  "anonymous": true,
  "points": [ { "age": 41, "value": 230, "self": true, "name": "Lucas Pereira" }, { "age": 39, "value": 220, "self": false, "name": null } ],
  "note": "Les autres points sont anonymes… 12 salariés de l'unité ont entre 40 et 50 ans ; leur NR médian est 210…"
}
```

Le serveur **retire les noms et les NNI** quand `anonymous` est vrai (RG-84). Le prototype les envoie au navigateur et les masque seulement à l'affichage.

### 3.8 Enveloppes

`GET /campaigns/{cid}/envelopes?teamIds=…`

```json
{
  "keys": ["gl", "nr", "pp", "pe", "rc"],
  "rows": [
    { "teamId": "a1f…", "teamName": "Maintenance mécanique", "nr": { "dot": 12, "prop": 9, "val": 2 }, "pp": { "dot": 21000, "prop": 19900, "val": 1200 }, "…": "…" }
  ],
  "total": { "nr": { "dot": 31, "prop": 24, "val": 4 }, "…": "…" },
  "labels": { "nr": "Enveloppe NR", "pp": "Prime de performance", "pe": "Prime exceptionnelle", "rc": "Reconnaissance (non statutaires)", "gl": "Enveloppe globale de reconnaissance" },
  "units": { "nr": "nr", "pp": "eur", "pe": "eur", "rc": "eur", "gl": "eur" }
}
```

`rc` n'est présent que si le périmètre compte des non statutaires (RG-60).

`PUT /campaigns/{cid}/envelope-config/{key}` : `{ "mode": "pct", "pct": 4.5 }` ou `{ "mode": "ratio", "ratio": 0.6 }`. Modes autorisés : `nr` → `u` | `ratio` ; autres → `eur` | `pct`.

`PUT /campaigns/{cid}/envelope-config/{key}/teams/{tid}` : `{ "value": 21000 }` (≥ 0).

`POST /campaigns/{cid}/envelope-config/nr/split` : `{ "total": 31 }` → configuration mise à jour (RG-66).

### 3.9 Bilan et exports

`GET /campaigns/{cid}/summary?mode=prop|val` :

```json
{ "year": 2027, "costYear": 38120, "costFullYear": 45800, "bonuses": 42300, "beneficiaries": 22, "headcount": 27,
  "teams": [ { "teamId": "…", "costYear": 0, "costFullYear": 0, "bonuses": 0, "counts": { "nr": 0, "gf": 0, "ai": 0, "pp": 0, "pe": 0 }, "beneficiaries": 0 } ] }
```

`GET /campaigns/{cid}/exports/{kind}` :

| `kind` | Type de contenu | Contenu |
|---|---|---|
| `consolidated.xlsx` | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` | RG-110 |
| `consolidated.csv` | `text/csv; charset=utf-8` (séparateur `;`, BOM) | RG-110 |
| `si-acr.csv` | `text/csv` | RG-111 |
| `si-evic.csv` | `text/csv` | RG-112 |
| `si-nonstat.csv` | `text/csv` | RG-113 |
| `direction.txt` | `text/plain` | RG-114 |

Chaque export est limité au périmètre et journalisé (qui, quand, quoi).

### 3.10 Import RH

```mermaid
sequenceDiagram
  participant F as Frontend
  participant A as API
  F->>A: POST /imports (multipart: file)
  A-->>F: 201 { id, sheet, employees, problems[], skipped, columnsFound, missing[] , diff }
  F->>A: POST /imports/{id}/commit
  A-->>F: 200 { message: "312 salariés importés depuis « Feuil1 »." }
```

Réponse d'analyse :

```json
{
  "id": "…", "fileName": "extraction.xlsb", "sheet": "Feuil1", "employees": 312, "columnsFound": 24,
  "problems": ["Ligne 18 : NNI H12345 en double, ligne ignorée.", "Ligne 40 : NR 375 absent de la grille, montant interpolé."],
  "skipped": 2, "missing": [],
  "diff": { "added": 5, "removed": 3, "changed": 41, "teamsCreated": 1 }
}
```

`diff` est une **évolution proposée** (PV-14). Le fichier source est conservé dans le stockage de fichiers, avec une durée de conservation à définir.

### 3.11 Barème

- `GET /grids/current` → `{ "id", "label", "validFrom", "levels": { "60": [1944.73, …9 valeurs] , … }, "isDefault": true }`
- `POST /grids` avec `{ "text": "<collage Excel>" }` ou `{ "levels": {…} }` → `{ "count": 63, "bad": 0 }` puis la grille ; recalcule les fixes (RG-09).
- `POST /grids/reset` → rétablit la grille IEG 2027.

### 3.12 Organisation et délégations

- `GET /org` → `{ "entity": "…", "groups": ["Pôle maintenance", …], "teams": [ { "id", "name", "group", "managerName", "managerNni", "parentManagerId", "headcount", "statutoryHeadcount" } ], "movedEmployees": 2 }`
- `PATCH /teams/{tid}` → `{ "group": "Pôle exploitation" }` | `{ "managerNni": "H47763" }` | `{ "parentManagerId": "…" | null }`
- `PATCH /employees/{nni}` → `{ "teamId": "…" }`
- `POST /delegations` → `{ "teamId", "delegateUserId", "kind": "saisie" | "lecture", "from": "2026-12-07", "to": "2027-01-22", "reason": "Congés de Bastien Leroux" }`

### 3.13 Assistant

`POST /campaigns/{cid}/assistant` : `{ "question": "Quelle enveloppe NR reste disponible dans mon périmètre ?" }`

```json
{ "kind": "envelope", "markdown": "- Enveloppe NR : dotation 12 NR, 9 NR proposés dont 2 validés. Il reste **3 NR**.", "source": "Suivi des enveloppes, Maintenance mécanique. Calcul au 15/12/2026", "editableText": null }
```

`kind` ∈ `employee`, `envelope`, `modified`, `synthesis`, `rules`, `unknown` (RG-123). Pas de modèle de langage aujourd'hui (PV-12).

## 4. Matrice endpoints × profils

| Endpoint | manager | mdm | rh | dir | coord |
|---|---|---|---|---|---|
| Lectures (`GET` employees, measures, envelopes, summary, org, fiche, assistant) | périmètre | toutes équipes* | toutes | toutes | toutes |
| `PUT …/measures/{type}`, `…/effective-date` | équipes en saisie | – | – | toutes | – |
| `POST …/transmissions` | équipes en saisie | – | – | – | – |
| `validate`, `send-back` | – | – | – | ✔ | – |
| `rh-check`, `rh-anomaly` | – | – | ✔ | – | – |
| `PUT …/comment` | équipes en saisie | – | – | – | – |
| `POST/PATCH /campaigns`, `open`, `close` | – | – | ✔ | – | ✔ |
| `…/envelope-config…` | – | – | ✔ | ✔ | ✔ |
| `/grids`, `/imports`, `PATCH /teams`, `PATCH /employees`, `/delegations` (écriture) | – | – | ✔ | – | ✔ |
| `GET /exports/si-*` | – | – | ✔ | ✔ | ✔ |

\* À restreindre à ses équipes une fois PV-05 tranché. L'accès des managers et MdM aux exports SI RH est ouvert dans le prototype (bouton visible pour tous) ; sa restriction est proposée (PV-22).
