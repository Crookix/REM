# 06. Diagrammes de séquence

Chaque scénario est décrit deux fois quand c'est utile : **[Existant]** (tout se passe dans le navigateur) et **[Proposé]** (frontend, API Python, base de données, annuaire).

Acteurs et composants :

| Abréviation | Composant |
|---|---|
| `UI` | Vues React (`src/views`) |
| `MOD` | Modèle (`src/state/model.ts`) |
| `LS` | localStorage |
| `API` | Backend FastAPI |
| `SEC` | Couche sécurité (jeton, profil, périmètre) |
| `SVC` | Service métier |
| `DB` | PostgreSQL |
| `IDP` | Annuaire d'entreprise (OIDC) |

## 1. Démarrage de l'application

### [Existant]

```mermaid
sequenceDiagram
  actor U as Utilisateur
  participant UI
  participant MOD
  participant LS
  U->>UI: ouvre l'URL
  UI->>MOD: load()
  MOD->>LS: getItem("rem-demo-v1")
  alt état absent ou version inconnue
    MOD->>MOD: setGrid(null), restoreDemo(), seed()
  else état v4 (ou v2/v3 migré)
    MOD->>MOD: S = état lu
  end
  MOD->>MOD: hydrate() : grille, import ou démo, surcharges d'organisation, libellés
  UI->>UI: route() selon l'ancre (#saisie, #fiche-…)
  UI-->>U: tableau de saisie du profil courant
```

### [Proposé] Connexion et chargement

```mermaid
sequenceDiagram
  actor U as Utilisateur
  participant UI as Frontend
  participant API
  participant IDP as Annuaire (OIDC)
  participant DB
  U->>UI: ouvre l'URL
  UI->>API: GET /api/v1/me
  API-->>UI: 401
  UI->>API: GET /auth/login
  API-->>U: redirection vers IDP (code + PKCE, state, nonce)
  U->>IDP: authentification (SSO, MFA)
  IDP-->>API: GET /auth/callback?code=…
  API->>IDP: échange du code contre les jetons
  API->>API: validation du jeton (signature JWKS, iss, aud, exp, nonce)
  API->>DB: upsert app_user (oid, upn, nom), rôles depuis les groupes
  API-->>U: cookie de session HttpOnly, redirection vers l'application
  UI->>API: GET /me
  API->>DB: rôles, équipe, délégations actives
  API-->>UI: profil, périmètre, droits
  UI->>API: GET /campaigns, GET /campaigns/{cid}/employees, GET /campaigns/{cid}/envelopes
  API-->>UI: données du périmètre
  UI-->>U: tableau de saisie
```

## 2. Saisie d'une mesure par le manager

### [Existant]

```mermaid
sequenceDiagram
  actor M as Manager
  participant UI as Saisie.tsx
  participant MOD
  participant LS
  M->>UI: tape « 2 » dans NR individuels puis quitte le champ
  UI->>MOD: setVal(nni, "nr", 2, notify)
  MOD->>MOD: canEdit ? (le champ est désactivé sinon)
  alt mesure absente
    MOD->>MOD: snap(), crée la mesure en brouillon, date d'effet par défaut, journal « Proposition créée »
  else mesure existante
    MOD->>MOD: snap(), val = 2, ovr supprimé, rhOk = false, journal selon le statut et le profil
  end
  MOD->>LS: save()
  MOD-->>UI: notify(« Modification enregistrée. », annulable)
  UI->>UI: emit() : nouveau NR, nouveau fixe, jauges, statut, alertes recalculés
```

### [Proposé]

```mermaid
sequenceDiagram
  actor M as Manager
  participant UI as Frontend
  participant API
  participant SEC
  participant SVC as MeasureService
  participant DB
  M->>UI: saisit « 2 » NR puis quitte le champ
  UI->>UI: calcul local optimiste (nouveau NR, nouveau fixe)
  UI->>API: PUT /campaigns/{cid}/employees/{nni}/measures/nr { value: 2, version: 3 }
  API->>SEC: session valide, rôle, périmètre de saisie
  SEC-->>API: équipe autorisée
  API->>SVC: set_value(user, campaign, employee, "nr", 2, 3)
  SVC->>DB: SELECT campaign, measure FOR UPDATE
  alt campagne non ouverte ou mesure validée
    SVC-->>API: erreur métier
    API-->>UI: 409 CAMPAIGN_NOT_OPEN / MEASURE_VALIDATED
  else version différente
    API-->>UI: 409 VERSION_CONFLICT + mesure courante
  else ok
    SVC->>SVC: règles RG-40 à RG-46, alertes RG-55
    SVC->>DB: INSERT/UPDATE measure (version + 1), INSERT measure_event
    SVC-->>API: mesure, message
    API-->>UI: 200 { measure, message }
  end
  UI->>API: GET /campaigns/{cid}/envelopes (rafraîchissement des jauges)
  UI-->>M: notification + « Annuler »
```

## 3. Transmission à la direction

```mermaid
sequenceDiagram
  actor M as Manager
  participant UI as Frontend
  participant API
  participant SVC as MeasureService
  participant DB
  M->>UI: « Transmettre à la direction (7) »
  UI->>API: POST /campaigns/{cid}/transmissions {}
  API->>SVC: transmit(user)
  SVC->>DB: SELECT mesures brouillon/renvoyee des équipes en saisie FOR UPDATE
  loop chaque mesure
    alt valeur nulle
      SVC->>DB: DELETE measure
    else
      SVC->>DB: UPDATE status = transmise, sent_value = value, return_comment = NULL
      SVC->>DB: INSERT measure_event « Transmise à la direction »
    end
  end
  SVC->>DB: COMMIT (une seule transaction)
  API-->>UI: { transmitted: 7, deleted: 0, message }
  Note over API,DB: [Proposé] notification aux RH et à la direction (PV-21)
```

## 4. Arbitrage : validation avec alerte

```mermaid
sequenceDiagram
  actor D as Direction
  participant UI as Frontend
  participant API
  participant SVC as MeasureService
  participant DB
  D->>UI: onglet « Avec alerte RH », « Valider malgré l'alerte »
  UI->>UI: fenêtre « Outrepasser l'alerte RH » (texte des alertes)
  D->>UI: justification (≥ 10 caractères)
  UI->>API: POST /measures/{mid}/validate { justification, version }
  API->>SVC: validate(user, mid, justification, version)
  SVC->>DB: SELECT measure, employee, campaign FOR UPDATE
  SVC->>SVC: rôle dir ? statut transmise ? alertes ouvertes ?
  alt alerte ouverte sans justification suffisante
    API-->>UI: 422 JUSTIFICATION_REQUIRED
  else
    SVC->>DB: UPDATE override_* (si alerte), status = validee, sent_value = value, version + 1
    SVC->>DB: INSERT measure_event « Alerte RH outrepassée » puis « Validée »
    API-->>UI: 200 { measure, message: « Mesure validée… » }
  end
```

## 5. Renvoi et correction

```mermaid
sequenceDiagram
  actor D as Direction
  actor M as Manager
  participant API
  participant DB
  D->>API: POST /measures/{mid}/send-back { comment }
  API->>DB: status = renvoyee, return_comment, event « Renvoyée au manager »
  M->>API: GET /campaigns/{cid}/employees (statut « Renvoyé »)
  M->>API: PUT …/measures/nr { value: 1 }
  API->>DB: value = 1, event « Modifiée »
  M->>API: POST /campaigns/{cid}/transmissions
  API->>DB: status = transmise, sent_value = 1, return_comment = NULL
```

## 6. Contrôle RH

```mermaid
sequenceDiagram
  actor R as RH
  participant UI as Frontend
  participant API
  participant DB
  R->>UI: Arbitrage, filtre « À arbitrer »
  UI->>API: GET /campaigns/{cid}/measures?filter=todo
  API-->>UI: mesures, alertes, actions [rh-check, rh-anomaly]
  alt conforme
    R->>API: POST /measures/{mid}/rh-check
    API->>DB: rh_ok = true, event « Contrôle RH : conforme »
  else anomalie
    R->>API: POST /measures/{mid}/rh-anomaly { text }
    API->>DB: rh_anomaly = text, rh_ok = false, override effacé, event « Anomalie signalée par les RH »
  end
  API-->>UI: mesure à jour
```

## 7. Import de l'extraction RH

### [Existant]

```mermaid
sequenceDiagram
  actor R as RH
  participant UI as Donnees.tsx
  participant IMP as importRH.ts
  participant X as SheetJS
  participant MOD
  participant LS
  R->>UI: choisit un fichier .xlsx/.xlsb
  UI->>IMP: analyseFile(arrayBuffer, inGrid)
  IMP->>X: import('xlsx') à la demande, read()
  X-->>IMP: onglets et lignes
  loop chaque onglet
    IMP->>IMP: parseSheet() : en-tête, colonnes, NNI, doublons, NS, problèmes
  end
  IMP-->>UI: meilleur onglet ou message d'erreur
  UI->>MOD: commitImport(fichier, onglet, résultat)
  MOD->>MOD: S.imp = …, efface mesures, commentaires, campagnes stockées, organisation, paramètres « réels »
  MOD->>MOD: applyImport() : équipes, managers, profils
  MOD->>LS: save()
  UI-->>R: « 312 salariés importés depuis « Feuil1 ». »
```

### [Proposé]

```mermaid
sequenceDiagram
  actor R as RH
  participant UI as Frontend
  participant API
  participant IMP as ImportService
  participant FS as Stockage fichiers
  participant DB
  R->>UI: choisit un fichier
  UI->>API: POST /imports (multipart)
  API->>FS: stocke le fichier (chiffré)
  API->>IMP: analyse(fichier)
  IMP->>IMP: openpyxl / pyxlsb, mêmes règles que parseSheet (RG-100 à RG-106)
  IMP->>DB: SELECT salariés actuels (pour le diff)
  IMP->>DB: INSERT hr_import (statut analysé, problèmes, diff)
  API-->>UI: 201 rapport (salariés, problèmes, ajouts, départs, changements)
  R->>UI: confirme
  UI->>API: POST /imports/{id}/commit
  API->>IMP: commit(id)
  IMP->>DB: BEGIN
  IMP->>DB: upsert employee par NNI, désactive les absents, upsert équipes et org_unit
  IMP->>DB: réapplique org_override, insère employee_hr_snapshot
  IMP->>DB: recalcule fixed_salary si pas de masse réelle
  IMP->>DB: UPDATE hr_import statut appliqué, COMMIT
  API-->>UI: message
```

## 8. Création et ouverture d'une campagne

```mermaid
sequenceDiagram
  actor C as RH / Coordination
  participant API
  participant SVC as CampaignService
  participant DB
  C->>API: POST /campaigns { year: 2028, dates…, copyFromCampaignId }
  API->>SVC: create()
  SVC->>SVC: année 2020..2100, dates ordonnées (RG-71)
  SVC->>DB: année unique ? (contrainte UNIQUE)
  SVC->>DB: INSERT campaign (preparation), envelope_definition ×5, envelope_allocation (copie ou défauts)
  API-->>C: 201 campagne
  C->>API: PATCH /campaigns/{cid} (plafond, délai, libellés)
  C->>API: PUT /campaigns/{cid}/envelope-config/nr { mode: ratio, ratio: 0.6 }
  C->>API: POST /campaigns/{cid}/open
  API->>DB: status preparation → ouverte
```

## 9. Export vers le SI RH

```mermaid
sequenceDiagram
  actor R as RH
  participant UI as Frontend
  participant API
  participant REP as ReportingService
  participant DB
  R->>UI: Bilan, « Fichier d'intégration SI RH »
  UI->>API: GET /campaigns/{cid}/exports/si-acr.csv
  API->>REP: export("si-acr", user)
  REP->>DB: mesures nr/gf validées du périmètre, salariés
  REP->>REP: regroupe par NNI, motif REC/AVC, nouveau GF/NR, date la plus ancienne (RG-111)
  REP->>DB: INSERT audit_log (export, nombre de lignes)
  API-->>UI: fichier CSV
  UI-->>R: téléchargement
```

## 10. Consultation d'une fiche avec nuage anonyme

```mermaid
sequenceDiagram
  actor M as Manager
  participant UI as Frontend
  participant API
  participant SEC
  participant DB
  M->>UI: clique sur un salarié (#fiche-H40218)
  UI->>API: GET /campaigns/{cid}/employees/H40218
  API->>SEC: salarié dans le périmètre de lecture ?
  alt hors périmètre
    API-->>UI: 404
    UI-->>M: « Ce salarié n'est pas dans votre périmètre. »
  else
    API->>DB: salarié, mesures, journal, commentaire, historique
    API-->>UI: fiche
    UI->>API: GET …/peers?indicator=nr
    API->>DB: âge et NR de tous les statutaires de l'unité
    API->>API: profil manager ou mdm → noms et NNI retirés (sauf le salarié consulté)
    API-->>UI: points
  end
```
