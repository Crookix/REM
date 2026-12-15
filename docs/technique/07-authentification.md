# 07. Authentification et autorisations

## 1. Situation actuelle [Existant]

### 1.1 Authentification

**Il n'y a aucune authentification.**

- Les profils sont une liste fixe (`USERS_DEMO`, `src/domain/demo.ts`) : identifiant court (`kb`, `sf`, `hm`, `ig`, `pa`, `md`), nom, rôle, équipe éventuelle.
- Le menu « Vous êtes » de la barre du haut (`App.tsx`, `Top`) appelle `setUser(id)`, qui enregistre l'identifiant dans `S.user` (localStorage).
- Après un import RH, les profils manager sont **générés** à partir des équipes (`m1`, `m2`…, nom = manager déduit de l'extraction) ; les profils RH, direction, coordination et manager de managers de la démo sont conservés (`applyImport`).
- Si le profil enregistré n'existe plus, l'application bascule sur le profil RH `ig` (`hydrate`).
- L'écran Administration propose « Passer au profil RH » à un manager (`Admin.tsx`, `asRH`).
- Le pied du menu indique « Prototype avec données fictives. Vos modifications restent dans ce navigateur. »

### 1.2 Autorisations

Les droits sont vérifiés **dans le navigateur**, par des fonctions du modèle et par l'affichage conditionnel des boutons. Rien n'empêche techniquement de les contourner.

| Fonction | Règle | Utilisée par |
|---|---|---|
| `user()` | Profil courant | partout |
| `myTeams(u)` | Manager : son équipe + délégations de **saisie** actives | `canEdit`, `transmit`, commentaire |
| `scopeTeams()` | Manager : `myTeams` + délégations de **lecture** actives ; autres profils : toutes les équipes | tous les écrans, exports, assistant |
| `canSee(nni)` / `inScope(nni)` | Salarié dans `scopeTeams()` | fiche, lien direct, assistant |
| `canEdit(nni, t)` | Campagne ouverte, mesure non validée, manager sur `myTeams` ou direction | saisie, date d'effet |
| `canAdm()` | Rôle `rh` ou `coord` | campagnes, paramétrage, barème, import, organisation, délégations |
| `canEnv()` | Rôle `rh`, `coord` ou `dir` | enveloppes |
| `anonPts()` | Rôle `manager` ou `mdm` | nuage de la fiche |
| `hasActions(m)` / `Actions` | `dir` sur mesure transmise (valider, renvoyer, modifier) ; `rh` sur mesure non validée (conforme, signaler) | arbitrage, fiche |
| Administration | Rôles `rh`, `dir`, `coord` | `Admin.tsx` |
| Saisie dans le tableau | Rôles `manager`, `dir` (les autres voient des valeurs) | `Saisie.tsx` `Cell` |
| Transmission | Rôle `manager`, campagne ouverte | `Saisie.tsx` |
| Commentaire | Manager sur `myTeams` | `Fiche.tsx` |

L'onglet « Droits » affiche une matrice qualifiée de « Proposition à valider » (`Droits.tsx`), et l'onglet « Délégations » un tableau « Qui voit quoi » (`Delegations.tsx`).

### 1.3 Matrice consolidée des droits (code actuel)

| Action | manager | mdm | rh | dir | coord |
|---|---|---|---|---|---|
| Voir les salariés et mesures | son équipe + délégations | **toutes** les équipes | toutes | toutes | toutes |
| Saisir, modifier une mesure non validée (campagne ouverte) | ses équipes en saisie | – | – | toutes | – |
| Changer la date d'effet | ses équipes en saisie | – | – | toutes | – |
| Transmettre | ses équipes en saisie | – | – | – | – |
| Valider, renvoyer | – | – | – | ✔ | – |
| Contrôle conforme, signaler une anomalie | – | – | ✔ | – | – |
| Commenter un salarié | ses équipes en saisie | – | – | – | – |
| Voir les noms dans le nuage GF/NR | – | – | ✔ | ✔ | ✔ |
| Créer, ouvrir, clôturer une campagne ; paramétrer | – | – | ✔ | – | ✔ |
| Fixer les enveloppes | – | – | ✔ | ✔ | ✔ |
| Importer l'extraction RH, remplacer le barème | – | – | ✔ | – | ✔ |
| Modifier l'organisation, gérer les délégations | – | – | ✔ | – | ✔ |
| Consulter l'administration | – | – | ✔ | ✔ (lecture sauf enveloppes) | ✔ |
| Exports (Excel, SI RH, bilan) | son périmètre | toutes | toutes | toutes | toutes |
| Réinitialiser la démo | tous | tous | tous | tous | tous |

### 1.4 Écarts relevés

| Écart | Détail | Réf. |
|---|---|---|
| Manager de managers | Voit toutes les équipes, alors que l'écran annonce « toutes ses équipes ». Le rattachement équipe → MdM (`org.tm`) est enregistré mais jamais utilisé. | PV-05 |
| Identification du manager | Une équipe désigne son manager par un **nom** (`Team.mgr`). Le profil manager est relié à l'équipe par `User.team`. Aucun lien NNI. | PV-06 |
| Délégation | Seuls les managers peuvent recevoir une délégation (liste filtrée dans `Delegations.tsx`). Une délégation à un MdM ou à un adjoint non manager n'est pas possible. | PV-23 |
| Exports SI RH | Accessibles à tous les profils, sur leur périmètre. | PV-22 |
| Données sensibles côté client | Le nuage envoie au navigateur les noms de toute l'unité, masqués seulement à l'affichage. | RG-84 |

## 2. Cible : authentification par l'annuaire d'entreprise [Proposé]

### 2.1 Choix du protocole

| Option | Quand la retenir | Remarques |
|---|---|---|
| **OpenID Connect** (Entra ID, ADFS 2016+, Keycloak fédéré à l'AD) | **Recommandé** si l'annuaire est Entra ID ou expose OIDC | Standard moderne, jetons signés, groupes dans les claims, MFA et accès conditionnel gérés par l'annuaire |
| SAML 2.0 | IdP d'entreprise uniquement SAML | Bibliothèque `python3-saml` ; même logique de correspondance groupes → rôles |
| LDAP / Kerberos direct | Réseau interne uniquement, pas d'IdP fédéré | À éviter : l'application manipule des mots de passe ou dépend du domaine Windows |

L'annuaire cible n'est pas connu (PV-01). La suite suppose **OIDC avec Entra ID**. Le découpage en module `security` permet de changer de fournisseur sans toucher aux services métier.

### 2.2 Architecture de connexion : BFF (Backend for Frontend)

Le backend Python porte la session. Le frontend ne voit jamais de jeton.

```mermaid
sequenceDiagram
  actor U as Utilisateur
  participant SPA as Frontend
  participant API as Backend Python
  participant IDP as Entra ID
  SPA->>API: GET /api/v1/me (cookie absent)
  API-->>SPA: 401
  SPA->>API: navigation vers /auth/login?returnTo=/#saisie
  API-->>U: 302 vers /authorize (client_id, redirect_uri, scope openid profile email, code_challenge, state, nonce)
  U->>IDP: SSO / MFA
  IDP-->>API: 302 /auth/callback?code&state
  API->>IDP: POST /token (code, code_verifier, secret ou certificat)
  IDP-->>API: id_token (+ access_token)
  API->>API: vérifie signature (JWKS), iss, aud, exp, nonce, lit oid, upn, name, groups, employeeId
  API->>API: crée la session (serveur ou cookie chiffré), rôle, équipe
  API-->>U: Set-Cookie rem_session (HttpOnly, Secure, SameSite=Strict) + 302 returnTo
```

Paramètres :

| Paramètre | Valeur proposée |
|---|---|
| Flux | Authorization Code + PKCE, client confidentiel |
| Scopes | `openid profile email` (+ `User.Read` si appel Graph nécessaire) |
| Durée de session | 8 h glissantes, 10 h maximum ; déconnexion à la fermeture des onglets non garantie |
| Cookie | `HttpOnly`, `Secure`, `SameSite=Strict`, chemin `/` |
| CSRF | En-tête `X-CSRF-Token` (double soumission) sur les méthodes non `GET` |
| Déconnexion | `POST /auth/logout` : suppression de la session puis redirection vers l'`end_session_endpoint` |
| Alternative | Si le frontend doit rester sur Cloudflare Pages et l'API ailleurs : MSAL.js dans le frontend et jeton Bearer validé par l'API (`aud` = API). Moins sûr (jeton dans le navigateur), à n'utiliser que si le BFF est impossible. |

### 2.3 Identité et rattachement au référentiel RH

| Donnée | Source annuaire (claim) | Usage |
|---|---|---|
| Identifiant stable | `oid` (Entra) ou `sub` | `app_user.external_id` |
| Identifiant de connexion | `upn` / `preferred_username` | affichage, support |
| Nom | `name` | journal des mesures (`measure_event.actor_name`) |
| **NNI** | attribut `employeeId` ou extension (à confirmer) | relie l'utilisateur à `employee.nni`, donc à son équipe et aux équipes qu'il manage |
| Groupes | `groups` (ou `roles` d'application) | rôle applicatif |

Le **NNI dans l'annuaire** est la pièce qui permet de supprimer les profils fabriqués à l'import : un manager est l'utilisateur dont le NNI est le `manager_employee_id` d'une équipe (issu de la colonne « Manager-NNI » de l'extraction). Sa disponibilité est à confirmer (PV-02).

### 2.4 Correspondance des rôles

| Rôle REM | Source proposée | Périmètre |
|---|---|---|
| `manager` | **Déduit** : l'utilisateur est manager d'au moins une équipe dans le référentiel (Manager-NNI) | ses équipes + délégations |
| `mdm` | Groupe `REM-MDM` **ou** déduit : rattachement `team.parent_manager_user_id` | équipes rattachées (après PV-05) |
| `rh` | Groupe `REM-RH` | unité |
| `dir` | Groupe `REM-Direction` | unité |
| `coord` | Groupe `REM-Coordination` | unité |
| `admin` (nouveau, technique) | Groupe `REM-Admin` | exploitation, pas d'accès aux mesures (PV-24) |

Règles :

- Un utilisateur peut cumuler plusieurs rôles (ex. RH et manager de sa propre équipe RH). Le prototype n'en gère qu'un. **[Proposé]** `/me` renvoie la liste des rôles et le frontend propose de basculer entre eux (PV-25).
- Les groupes sont lus à chaque connexion ; les rôles locaux (`role_assignment.source = 'local'`) permettent un démarrage avant la création des groupes.
- Les Application Roles d'Entra ID sont préférables aux groupes (pas de limite de 200 groupes dans le jeton).
- **Multi-unité** : si plusieurs unités utilisent REM, ajouter un niveau `unit` (périmètre RH/direction limité à leur unité). Non prévu dans le code (PV-15).

### 2.5 Mise en œuvre des autorisations dans le backend

```mermaid
flowchart LR
  R["Requête HTTP"] --> S["Session<br/>(cookie → utilisateur)"]
  S --> P["Principal<br/>id, rôles, NNI, équipe"]
  P --> SC["Périmètre<br/>edit_team_ids, read_team_ids<br/>(équipes + délégations actives à la date du jour)"]
  SC --> G{"Garde de l'endpoint<br/>require_role / require_scope"}
  G -- refus --> E["403 ou 404"]
  G -- ok --> Q["Requête SQL filtrée<br/>WHERE team_id = ANY(:read_team_ids)"]
  Q --> RG["Règles métier<br/>can_edit, statut, campagne"]
```

- **Défense en profondeur** : le filtre de périmètre est appliqué dans la couche d'accès aux données (toutes les requêtes de salariés et de mesures prennent `read_team_ids`). Option : Row-Level Security PostgreSQL avec `SET app.user_id`.
- **Date du jour** : `delAct` utilise une date figée (`TODAY`). En cible, date serveur dans le fuseau `Europe/Paris`.
- **404 plutôt que 403** pour une ressource hors périmètre (RG-85).
- **Anonymisation** côté serveur pour le nuage (RG-84).
- **Journal d'audit** : connexions, échecs, changements de rôle, exports, imports, modifications de paramètres et d'organisation.

### 2.6 Emprunt d'identité (remplaçant du menu « Vous êtes »)

Le menu actuel sert à la démonstration. En production, il est **supprimé**. Si le support ou la recette en ont besoin, prévoir une fonction « voir en tant que » réservée au rôle `admin`, en lecture seule, tracée dans l'audit, et désactivée en production par défaut (PV-07).

## 3. Adaptations nécessaires

### 3.1 Backend

1. Module `security` : client OIDC (Authlib), validation des jetons, session, CSRF, garde par rôle et par périmètre.
2. Tables `app_user`, `role_assignment`, `delegation` (voir [08](08-modele-donnees.md)), lien `app_user.employee_id`.
3. Remplacer `Team.mgr` (nom) par `team.manager_employee_id` (NNI de la colonne Manager-NNI).
4. Calcul du périmètre à partir de l'équipe managée, des délégations actives et, pour le MdM, du rattachement `parent_manager_user_id`.
5. Journal des mesures : `actor_user_id` + nom au moment de l'action (le prototype stocke seulement le nom).
6. Configuration par variables d'environnement : `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` (coffre-fort), `OIDC_REDIRECT_URI`, `ROLE_GROUPS` (correspondance groupe → rôle), `SESSION_SECRET`.

### 3.2 Frontend

1. Supprimer le menu « Vous êtes », le bouton « Passer au profil RH », « Réinitialiser la démo » et le pied « Prototype ».
2. Au démarrage : `GET /me` ; sur 401, rediriger vers `/auth/login`.
3. Remplacer `user()`, `scopeTeams()`, `canAdm()`, `canEnv()`, `anonPts()` par les valeurs de `/me`.
4. Envoyer l'en-tête CSRF sur les écritures, `credentials: 'include'` si l'API est sur un autre sous-domaine.
5. Gérer 403, 404, 409 (rafraîchir la mesure et prévenir l'utilisateur).
6. Ajouter un bouton « Se déconnecter ».

### 3.3 Annuaire (à demander aux équipes IAM)

1. Enregistrement d'application (client confidentiel, URI de redirection par environnement).
2. Groupes ou App Roles : `REM-RH`, `REM-Direction`, `REM-Coordination`, `REM-MDM`, `REM-Admin`.
3. Émission du NNI dans le jeton (`employeeId` ou claim personnalisé).
4. Politique d'accès conditionnel (MFA, poste managé) selon la sensibilité des données de rémunération.
