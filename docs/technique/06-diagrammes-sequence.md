# 06. Diagrammes de séquence

Les sections 1 à 3 décrivent l'**[Existant]**. Les sections 4 à 8 décrivent la **cible [Proposé]**, où les actions passent par l'API Python au lieu de modifier le `localStorage`.

## 1. Connexion par Gardian [Existant]

Source : `server/app.mjs` (`connexion`, `retour`, `moi`), `server/auth.mjs`, `src/state/session.ts`.

```mermaid
sequenceDiagram
  autonumber
  actor U as Utilisateur
  participant B as Navigateur (SPA)
  participant S as Serveur REM (Node)
  participant DB as SQLite
  participant G as Gardian (OIDC)
  U->>B: ouvre REM
  B->>S: GET /api/moi
  S->>DB: session(empreinte du cookie)
  DB-->>S: aucune
  S-->>B: 401 non_connecte, connexion=auth/connexion
  B->>S: GET /auth/connexion
  S->>S: state, nonce, vérificateur PKCE
  S->>DB: debuterConnexion(state, vérificateur, nonce), 10 min
  S-->>B: 302 vers Gardian + cookie rem_connexion=state
  B->>G: /authorize (code, PKCE S256, state, nonce)
  U->>G: s'authentifie
  G-->>B: 302 /auth/retour?code&state
  B->>S: GET /auth/retour
  S->>S: state = cookie rem_connexion ?
  S->>DB: reprendreConnexion(state), usage unique
  S->>G: échange du code (client_secret, vérificateur)
  G-->>S: id_token, claims
  S->>S: NNI = claim OIDC_CLAIM_NNI (sub par défaut)
  S->>DB: ouvrirSession(empreinte SHA-256 du jeton, NNI, nom, id_token, 8 h)
  S-->>B: 302 ../ + cookie rem_session (HttpOnly)
  B->>S: GET /api/moi
  S->>DB: session puis habilitationsDe(NNI)
  alt au moins une habilitation, ou NNI dans REM_ADMINS (admin)
    S->>S: rôle actif = cookie rem_role s'il est à la personne, sinon le plus haut
    S-->>B: 200 nni, nom, role, equipe, mode (+ actif, roles si plusieurs)
    B->>B: appliquerMoi : profil du circuit, sélecteur de rôle si plusieurs
  else sans habilitation
    S-->>B: 403 non_habilite, nni
    B->>B: page « accès pas encore ouvert »
  end
```

Variante `AUTH_MODE=entete` : le proxy SSO pose l'en-tête (`x-remote-user` par défaut) et `identite()` le lit directement, sans session. Variante `dev` : identité fixe (`DEV_NNI`), refusée en production.

## 2. Déconnexion [Existant]

```mermaid
sequenceDiagram
  autonumber
  participant B as Navigateur
  participant S as Serveur REM
  participant DB as SQLite
  participant G as Gardian
  B->>S: POST /auth/deconnexion, X-Requested-With fetch
  S->>S: même site ? (origine, hôte)
  S->>DB: fermerSession(empreinte), récupère id_token
  S->>G: découverte end_session_endpoint
  S-->>B: 200 url de fin de session + cookie effacé
  B->>G: navigation vers url (id_token_hint, post_logout_redirect_uri)
  G-->>B: 302 vers REM
```

## 2 bis. Changer de rôle actif [Existant]

Une personne qui cumule plusieurs habilitations (par exemple RH et manager d'une équipe) choisit le rôle avec lequel elle travaille. Source : `server/app.mjs` (`choisirRole`, `droits`), `src/state/session.ts`.

```mermaid
sequenceDiagram
  autonumber
  participant B as Navigateur
  participant S as Serveur REM
  participant DB as SQLite
  B->>S: POST /api/moi/role, corps id, X-Requested-With fetch
  S->>S: même site ? sinon 403 requete_refusee
  S->>DB: habilitationsDe(NNI de la session)
  alt id parmi les habilitations de la personne
    S->>DB: journal role_actif
    S-->>B: 200 /api/moi avec ce rôle + cookie rem_role=id
    B->>B: appliquerMoi : écrans et droits du nouveau rôle
  else id inconnu ou à quelqu'un d'autre
    S-->>B: 403 role_inconnu
  end
  Note over S: à chaque requête, rem_role est revérifié contre les habilitations en base
```

## 2 ter. Donner ou retirer un droit (administrateur) [Existant]

Source : `server/app.mjs` (`habilitations`), `server/db.mjs`, `src/state/habilitations.ts`, `src/screens/Droits.tsx`.

```mermaid
sequenceDiagram
  autonumber
  actor A as Administrateur
  participant B as Navigateur (Droits)
  participant S as Serveur REM
  participant DB as SQLite
  A->>B: ouvre Droits
  B->>S: GET /api/habilitations
  S-->>B: 200 habilitations, historique (50), modifiable
  A->>B: ajoute, modifie ou retire un rôle
  B->>S: POST /api/habilitations ou PUT, DELETE /api/habilitations/id
  S->>S: même site, rôle actif admin, corps JSON ≤ 16 Ko
  alt sur ses propres droits
    S-->>B: 409 soi_meme
  else retrait du dernier administrateur
    S-->>B: 409 dernier_admin
  else valide
    S->>DB: écrit l'habilitation (unique par NNI, rôle, équipe)
    S->>DB: journal, et sessions de la personne fermées si rôle ou périmètre change
    S-->>B: 201 ou 200 habilitation
    B->>S: GET /api/habilitations (rafraîchit)
  end
```

En mode démonstration (sans serveur), le même écran travaille sur une copie locale `rem-habilitations-demo`.

## 3. Saisie et circuit dans le navigateur [Existant]

Aujourd'hui, toute la séquence se déroule dans le navigateur d'une seule personne : le serveur n'intervient pas.

```mermaid
sequenceDiagram
  autonumber
  actor M as Manager
  participant V as Vue (Fiche, Saisie)
  participant MO as model.ts
  participant LS as localStorage
  M->>V: saisit +1 NR
  V->>MO: setVal(nni, nr, 1)
  MO->>MO: canEdit : campagne ouverte, équipe du manager, dossier non verrouillé
  MO->>MO: crée la mesure (brouillon, date selon la règle, journal)
  MO->>LS: save() état complet
  M->>V: Valider ma saisie
  V->>MO: submitTeam(équipe)
  MO->>MO: circuit = N+1, responsable DUM, Direction
  MO->>MO: priorités et dates présentes ?
  MO->>MO: dossier étape 0, mesures transmises
  MO->>LS: save()
  Note over MO,LS: le N+1 ne voit ce dossier que sur ce même navigateur
```

## 4. Saisie d'une mesure [Proposé]

```mermaid
sequenceDiagram
  autonumber
  actor M as Manager
  participant B as SPA
  participant A as API Python
  participant Z as Autorisation
  participant C as Calculs
  participant DB as PostgreSQL
  M->>B: saisit +1 NR (type, priorité, date)
  B->>A: PUT /api/campagnes/c/salaries/nni/mesures/nr, If-Match version
  A->>Z: peut_modifier(utilisateur, salarié, nr)
  Z->>DB: campagne ouverte, équipe du périmètre, dossier non verrouillé, salarié non exclu
  Z-->>A: autorisé
  A->>DB: SELECT ... FOR UPDATE (mesure)
  A->>A: règle du type : date imposée, 1er du mois, saisie
  A->>C: surcoût annuel, alertes, plage
  A->>DB: INSERT/UPDATE mesure, INSERT audit
  A->>C: totaux de l'enveloppe NR de l'équipe
  A-->>B: 200 mesure, alertes, enveloppe
  B-->>M: jauge mise à jour, « Modification enregistrée »
```

## 5. Valider sa saisie et circuit de validation [Proposé]

```mermaid
sequenceDiagram
  autonumber
  actor M as Manager
  actor N as N+1
  actor K as Membre du CODIR
  actor D as Direction
  participant A as API Python
  participant DB as PostgreSQL
  participant NT as Notifications
  M->>A: POST /dossiers/e/envoi
  A->>DB: circuit de l'équipe (N+1, responsable DUM, Direction)
  A->>DB: avancements sans priorité ? mesures sans date ?
  alt incomplet
    A-->>M: 409 regle_metier RG-93, liste des salariés
  else complet
    A->>DB: dossier étape 0, verrouillé, mesures transmises, nulles supprimées
    A->>NT: prévenir le N+1
    A-->>M: 200 dossier
  end
  N->>A: POST /dossiers/e/validation
  A->>DB: attendu = N+1 ? étape 0 → 1
  A->>NT: prévenir le membre du CODIR
  K->>A: POST /dossiers/e/renvoi, motif
  A->>DB: dossier déverrouillé, mesures transmises → renvoyées (motif)
  A->>NT: prévenir le manager
  M->>A: PUT mesure renvoyée, puis POST /dossiers/e/envoi
  A->>DB: nouveau départ à l'étape 0, historique conservé
  N->>A: POST /dossiers/e/validation
  K->>A: POST /dossiers/e/validation
  D->>A: POST /dossiers/e/validation
  A->>DB: dernière étape, toutes les mesures transmises → validées
  A->>NT: prévenir le manager (annonces possibles)
```

## 6. Attribution et répartition des NR [Proposé]

```mermaid
sequenceDiagram
  autonumber
  actor R as RH
  actor K as Membre du CODIR
  participant A as API Python
  participant DB as PostgreSQL
  R->>A: PUT /directions/COPM/nr, responsable, total 24
  A->>DB: responsable = membre du CODIR, pas la Direction ?
  A->>DB: total ≥ déjà réparti, ou remise à zéro ?
  A->>DB: dossier verrouillé dans la DUM et changement de responsable ?
  A->>DB: attribution(DUM, responsable, total, équipes), audit
  A-->>R: 200
  K->>A: GET /directions/COPM/nr
  A-->>K: total, répartition, prorata des effectifs statutaires
  K->>A: PUT /directions/COPM/nr/repartition, valeurs par équipe
  A->>DB: utilisateur = responsable ? somme ≤ total ? équipes inchangées ?
  A->>DB: dotations NR des équipes, audit
  A-->>K: 200
```

## 7. Import de l'extraction RH [Proposé]

```mermaid
sequenceDiagram
  autonumber
  actor R as RH
  participant B as SPA
  participant A as API Python
  participant F as Stockage fichiers
  participant DB as PostgreSQL
  R->>B: choisit le fichier .xlsb
  B->>A: POST /api/imports (multipart)
  A->>F: dépôt chiffré
  A->>A: lecture (calamine), colonnes par libellé, contrôles
  A->>DB: rapport : lignes, anomalies, arrivées, départs, changements
  A-->>B: 202 rapport
  R->>B: vérifie et confirme
  B->>A: POST /api/imports/id/application
  A->>DB: transaction : organisation, salariés (par NNI), audit
  A-->>B: 200
```

## 8. Export SI RH [Proposé]

```mermaid
sequenceDiagram
  autonumber
  actor R as RH
  participant A as API Python
  participant Z as Autorisation
  participant DB as PostgreSQL
  R->>A: GET /api/campagnes/c/exports/si-rh
  A->>Z: rôle rh ?
  A->>DB: mesures validées et retenues (P1) du périmètre, exceptions
  A->>A: ACR par salarié et date, EVIC (rubriques), Non Stat, exceptions
  A->>DB: audit de l'export
  A-->>R: 200 text/plain (4 sections)
```
