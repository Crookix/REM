# 01. Architecture technique

## 1. Vue d'ensemble actuelle [Existant]

```mermaid
flowchart LR
  subgraph Poste["Poste de l'utilisateur"]
    B["Navigateur<br/>SPA React 19 + TypeScript"]
    LS[("localStorage<br/>clés rem-demo-v1 / rem-public-demo-v1<br/>campagnes et droits simulés")]
    PP["Presse-papiers<br/>exports CSV / SI RH"]
    XL["Extraction RH<br/>.xlsb / .xlsx"]
    B <--> LS
    B --> PP
    XL -->|lu dans le navigateur, SheetJS| B
  end
  subgraph Frontal["Frontal d'entreprise"]
    RP["IIS / reverse proxy / route OpenShift<br/>terminaison HTTPS"]
  end
  subgraph Serveur["Serveur REM (Node.js 22)"]
    N["server/app.mjs<br/>site statique, /health,<br/>/auth/*, /api/moi,<br/>/api/habilitations"]
    DB[("SQLite<br/>DATA_DIR/rem.sqlite<br/>habilitations, sessions,<br/>journal")]
    N <--> DB
  end
  G["Gardian<br/>SSO OpenID Connect"]
  B -->|HTTPS| RP --> N
  N <-->|découverte, échange du code| G
  B -.->|redirection de connexion| G
```

Le serveur ne connaît que l'identité et le rôle. **Aucune donnée de campagne ne transite par lui** : le frontend la lit et l'écrit dans le `localStorage` de chaque navigateur.

### 1.1 Frontend [Existant]

| Élément | Technologie | Rôle |
|---|---|---|
| Framework | React 19, TypeScript 5.9, Vite 8 | SPA sans routeur : l'écran courant est un état (`src/state/ui.ts`). Cadre commun (`src/components/Shell.tsx`) : menu à gauche avec le calendrier de la campagne, les écrans du profil et le sommaire de la page ouverte. |
| Logique métier | `src/state/model.ts` (≈ 2 450 lignes) | Toutes les règles : périmètres, circuit de validation, enveloppes, calculs, exceptions, exports. État global mutable `S` (`AppState`), sauvegardé à chaque action (`save()`). |
| Domaine | `src/domain/` | `types.ts` (modèle), `grille.ts` (grille IEG, SNB), `importRH.ts` (lecture de l'extraction), `calendar.ts` (année des données `ANNEE_DONNEES = 2026`, date du jour `today()`), `demo.ts` (données fictives), `format.ts`. |
| Session | `src/state/session.ts` | Appelle `GET api/moi` au démarrage, place la personne connectée dans un profil, gère la déconnexion. |
| Écrans | `src/views/*.tsx`, `src/views/admin/*.tsx` | Un fichier par écran ; 13 onglets de paramétrage. |
| Composants | `src/components/` | Cadre et menu (`Shell.tsx`), jauges, tableau de bord, dossiers à valider (`ReviewFlow.tsx`, affiché sur l'Accueil et les Propositions), examen d'un salarié (`RevSelect.tsx`), actions RH (`Actions.tsx`), recherche. |
| Persistance | `localStorage`, `rem-demo-v1` (standard) ou `rem-public-demo-v1` (public) | État complet `v: 4` avec droits simulés `habLocal`, sans migration entre les deux espaces ; `load()` refuse un import en mode public. |
| Import Excel | SheetJS (`xlsx` 0.18.5) | Lecture locale de l'extraction « Outil Reconnaissance ». |
| Build | `npm run build` (`tsc -b && vite build`) ; `build:recette` produit un fichier unique (`vite-plugin-singlefile`) | Sortie dans `dist/`. |
| Tests | Vitest (`tests/*.test.ts`), `tests/serveur.test.mjs` | Grille, import, enveloppes, parcours, JDD, règles et exceptions, SNB, session, serveur. |

### 1.2 Serveur [Existant]

| Fichier | Rôle |
|---|---|
| `server/index.mjs` | Démarrage : lit la configuration, ouvre la base, crée le client OIDC, écoute (`PORT`, 8080). Arrêt propre sur SIGINT/SIGTERM. |
| `server/config.mjs` | Lit les variables d'environnement et refuse une configuration incomplète. `AUTH_MODE=dev` est refusé quand `NODE_ENV=production`. |
| `server/auth.mjs` | Cookies (`rem_session`, `rem_connexion`, `rem_role` pour le rôle actif), client Gardian (`openid-client` 6 : découverte, PKCE S256, `state`, `nonce`, fin de session), jetons de session aléatoires (32 octets). |
| `server/db.mjs` | Base SQLite (`node:sqlite`, mode WAL) : habilitations, sessions, connexions en cours, journal. Requêtes préparées. |
| `server/app.mjs` | Routage : `/health` (ou `/sante`), `/auth/connexion`, `/auth/retour`, `/auth/deconnexion`, `/api/moi`, `/api/moi/role` (rôle actif), `/api/habilitations` (liste, ajout, modification, retrait par l'administrateur), fichiers statiques de `dist/` avec repli sur `index.html`. En-têtes de sécurité. |
| `server/habilitations.mjs` | Outil en ligne de commande, pour le premier démarrage et en secours : `lister`, `ajouter <NNI> <rôle> [périmètre] [nom]` (ajoute un rôle sans retirer les autres), `retirer <NNI> [n°]`. |

Dépendance unique côté serveur : `openid-client`. Pas de framework HTTP, pas de module à compiler. Node 22.13 ou plus récent est requis pour `node:sqlite`.

### 1.3 Déploiement [Existant]

- **Windows** : service (NSSM ou WinSW) derrière IIS (URL Rewrite + ARR). Voir [DEPLOIEMENT.md](../DEPLOIEMENT.md).
- **Conteneur** (DEVCO / OpenShift) : `Dockerfile` multi-étapes, port 8080, contrôle de santé `/health`, volume persistant `/data`. Le pipeline `.gitlab-ci.yml` et les gabarits de déploiement restent à écrire avec DEVCO.
- **Hébergement statique** (démo) : `public/_headers` reprend la même politique de sécurité du contenu ; l'application tourne alors en démonstration.

### 1.4 Configuration du serveur [Existant]

| Variable | Défaut | Rôle |
|---|---|---|
| `PORT`, `HOST` | 8080, 0.0.0.0 | Écoute |
| `DATA_DIR` | `./var` | Dossier de `rem.sqlite` |
| `SITE_DIR` | `./dist` | Dossier du site construit |
| `AUTH_MODE` | `dev` hors production, obligatoire en production | `oidc` (Gardian), `entete` (proxy SSO), `dev` (poste de développement, refusé en production) |
| `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` | – | Fournis par Gardian |
| `OIDC_CLIENT_AUTH` | `post` | `post`, `basic` ou `none` |
| `OIDC_REDIRECT_URI`, `OIDC_POST_LOGOUT_URI` | – | `https://<REM>/auth/retour`, `https://<REM>/` |
| `OIDC_SCOPES` | `openid profile` | Portées demandées |
| `OIDC_CLAIM_NNI`, `OIDC_CLAIM_NOM` | `sub`, `name` | Attributs du jeton lus pour le NNI et le nom |
| `AUTH_HEADER_NNI`, `AUTH_HEADER_NOM` | `x-remote-user`, – | En-têtes posés par le proxy SSO (mode `entete`) |
| `TRUST_PROXY` | non | Faire confiance à `X-Forwarded-*` |
| `COOKIE_SECURE` | oui en production | Cookies `Secure` |
| `SESSION_HOURS` | 8 | Durée de session |
| `REM_ADMINS` | – | NNI qui reçoivent le rôle `admin` sans habilitation (premier démarrage) |
| `CONTACT_RH` | – | Contact affiché aux personnes connectées sans habilitation (ex. adresse générique RH) ; vide : aucun |
| `DEV_NNI`, `DEV_NOM` | `DEV00001`, « Utilisateur de développement » | Identité fixe en mode `dev` |
| `NODE_EXTRA_CA_CERTS` | – | Autorité de certification interne |

## 2. Découpage logique du frontend [Existant]

```mermaid
flowchart TB
  subgraph Vues["src/views"]
    ACC["Accueil<br/>dossiers à valider"] --- SAI[Propositions] --- FIC[Fiche salarié]
    ANN[Annonces] --- ENV[Enveloppes] --- BIL[Reportings] --- ORG[Organigramme] --- ADM["Paramètres (13 onglets)"]
    ACCES[Acces : connexion refusée]
  end
  subgraph Etat["src/state"]
    UI["ui.ts<br/>vue, filtres, navigation par rôle"]
    SES["session.ts<br/>api/moi, profil"]
    MOD["model.ts<br/>règles, calculs, persistance"]
  end
  subgraph Domaine["src/domain"]
    TYP[types.ts] --- GRI["grille.ts<br/>IEG, SNB"] --- IMP["importRH.ts<br/>SheetJS"] --- CAL[calendar.ts] --- DEM[demo.ts]
  end
  Vues --> UI
  Vues --> MOD
  SES --> MOD
  MOD --> Domaine
  MOD <--> LS[("localStorage")]
  SES -->|fetch| API["/api/moi"]
```

Principes du code actuel :

- **État global mutable.** `S` (type `AppState`) contient la campagne courante (`cur`), toutes les campagnes (`camps`), les mesures de la campagne courante (`m`) et celles des autres campagnes (`store`), les délégations, commentaires, examens, annonces, exceptions, journal de paramétrage, import et surcharges d'organisation. Les tableaux `E`, `TEAMS`, `USERS`, `EMP`, `TEAM` sont dérivés de l'import (`applyImport`) ou de la démo.
- **Contrôle de droits dans chaque action.** Chaque fonction qui modifie vérifie elle-même le rôle et le périmètre (`canEdit`, `canAdm`, `canEnv`, `canRes`, `pendingFor`…) puis appelle `save()`. Ces contrôles sont **les seuls** : le serveur ne voit pas les données.
- **Annulation à un niveau.** `snap()` garde une copie avant l'action, `restoreUndo()` la rétablit.
- **Journal par mesure** (`Measure.log`) et **journal de paramétrage** (`S.jp`, via `trace()`).

## 3. Limites de l'architecture actuelle

| Limite | Conséquence | Référence |
|---|---|---|
| Données dans le navigateur | Pas de partage : le dossier transmis par un manager n'apparaît pas chez son N+1, sauf sur le même poste et le même profil. Perte en cas de nettoyage du navigateur. | README « Suite prévue », PV-04 |
| Contrôles de droits côté client | Une personne peut modifier son `localStorage` ou appeler les fonctions du modèle depuis la console. | PV-06 |
| Import RH dans le navigateur | Toute l'extraction (âge, sexe, absences, rémunérations de l'unité) est chargée chez la personne qui importe. | PV-16 |
| Habilitations par libellé | Les périmètres sont des libellés (équipe, service, SDUM, direction) rapprochés de l'organisation importée. L'écran Droits signale un libellé inconnu, mais un renommage dans l'extraction coupe l'accès. | PV-08 |
| Profils de circuit dérivés côté client | Le serveur ne connaît que rôle + périmètre texte ; le frontend retrouve le profil du circuit par libellé (`profilDe`). Un libellé mal saisi donne une personne sans équipe. | PV-08 |

## 4. Architecture cible [Proposé]

```mermaid
flowchart LR
  subgraph Client
    SPA["SPA React (inchangée pour l'essentiel)<br/>état serveur via API"]
  end
  subgraph Frontal
    RP2["Frontal HTTPS<br/>(IIS / OpenShift)"]
  end
  subgraph API["Backend Python"]
    FA["FastAPI<br/>BFF : session par cookie"]
    SVC["Services métier<br/>(portage de model.ts)"]
    AUTHZ["Autorisations<br/>rôle + périmètre"]
    JOB["Tâches<br/>import RH, exports"]
    FA --> AUTHZ --> SVC
    FA --> JOB --> SVC
  end
  PG[("PostgreSQL 16<br/>campagnes, mesures,<br/>dossiers, habilitations,<br/>audit")]
  FS[("Stockage des fichiers<br/>extractions chiffrées,<br/>exports")]
  G2["Gardian (OIDC)"]
  SPA --> RP2 --> FA
  FA <--> G2
  SVC <--> PG
  JOB <--> FS
```

Principes de la cible :

1. **Le backend Python remplace le serveur Node en entier** : il reprend `/health`, la connexion Gardian, les habilitations, les sessions, puis ajoute l'API métier. Les URL `/auth/*` et `/api/moi` restent identiques pour que le frontend ne change pas sur ce point.
2. **Le serveur devient la source de vérité** : il applique toutes les règles de [02-regles-metier.md](02-regles-metier.md) et ne renvoie que les données du périmètre de la personne.
3. **Le frontend garde React/TypeScript**. `model.ts` est découpé : les calculs d'affichage restent côté client (ou sont fournis par l'API), les actions deviennent des appels d'API ([09-reimplementation-python.md](09-reimplementation-python.md)).
4. **Modèle BFF** : le navigateur ne voit jamais de jeton OIDC, seulement un cookie de session `HttpOnly`, comme aujourd'hui.
5. **Même domaine** pour le site et l'API, pour garder les cookies `SameSite=Lax` et la politique de sécurité du contenu actuelle.

### 4.1 Pile proposée [Proposé] [À valider PV-03]

| Couche | Choix | Raison |
|---|---|---|
| Langage | Python 3.12 | Contrainte du projet |
| Framework HTTP | FastAPI + Uvicorn | Typage Pydantic, OpenAPI généré, async |
| Accès aux données | SQLAlchemy 2 + Alembic | Migrations versionnées, portable PostgreSQL / SQL Server / SQLite |
| Base | PostgreSQL 16 | Contraintes, JSONB pour les paramètres libres, audit |
| OIDC | Authlib | Client OIDC complet (PKCE, découverte, fin de session) |
| Excel | `python-calamine` (lit .xlsb et .xlsx) ou `pyxlsb` + `openpyxl` | Remplace SheetJS pour l'import côté serveur |
| Tests | pytest, httpx | Rejouer les cas des tests Vitest actuels |

### 4.2 Exigences non fonctionnelles [Proposé]

| Exigence | Cible |
|---|---|
| Disponibilité | Heures ouvrées pendant les campagnes ; contrôle de santé `/health` comme aujourd'hui |
| Volumétrie | Une unité de 300 à 3 000 salariés ; ≈ 7 mesures max par salarié et par campagne (PV-15) |
| Temps de réponse | < 300 ms pour une action unitaire ; < 3 s pour un import de 3 000 lignes |
| Sauvegarde | Quotidienne, rétention selon la politique RH (PV-16) |
| Traçabilité | Toute modification de mesure, de dossier, de paramètre ou d'habilitation est journalisée avec auteur et date |
| Sécurité | Reprendre les en-têtes actuels (CSP stricte, `nosniff`, `frame-ancestors 'none'`, HSTS) et la protection CSRF actuelle (`X-Requested-With` + contrôle d'origine) |
