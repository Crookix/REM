# 09. Réimplémentation du backend en Python

Ce document décrit ce qu'il faut construire **[Proposé]** pour remplacer le serveur Node.js actuel par un backend Python, puis y faire migrer la logique métier et les données qui sont aujourd'hui dans le navigateur.

## 1. Point de départ [Existant]

| Composant | Aujourd'hui | À reprendre en Python |
|---|---|---|
| Site statique et en-têtes de sécurité | `server/app.mjs` (`fichier`, `entetes`) | Oui, à l'identique (ou servi par le frontal) |
| Contrôle de santé `/health` | `app.mjs` | Oui, même réponse |
| Connexion Gardian, sessions, déconnexion | `auth.mjs`, `app.mjs`, `db.mjs` | Oui, mêmes URL et cookies |
| Habilitations (cumulables) et journal | `db.mjs`, `habilitations.mjs` (CLI) | Oui, à l'identique : l'API `/api/habilitations` et l'écran Droits existent déjà |
| `/api/moi`, `/api/moi/role` (rôle actif, cookie `rem_role`) | `app.mjs` | Oui, `/api/moi` enrichi |
| Logique métier (≈ 2 450 lignes) | `src/state/model.ts` (navigateur) | Oui, découpée en services |
| Lecture de l'extraction RH | `src/domain/importRH.ts` (SheetJS, navigateur) | Oui, côté serveur |
| Grille IEG, calculs | `src/domain/grille.ts`, `model.ts` | Oui ; les calculs d'affichage peuvent rester aussi côté client |
| Persistance | `localStorage` + SQLite | PostgreSQL ([schema.sql](schema.sql)) |

## 2. Pile technique [Proposé] [À valider PV-03]

| Besoin | Choix | Remarque |
|---|---|---|
| Langage | Python 3.12 | |
| HTTP, validation, OpenAPI | FastAPI, Pydantic 2, Uvicorn | Le contrat [openapi.yaml](openapi.yaml) sert de référence ; comparer avec le schéma généré en intégration continue |
| Base | PostgreSQL 16, SQLAlchemy 2 (mode synchrone suffisant), Alembic | `schema.sql` comme première migration ; SQL Server possible (adapter enums, `uuid[]`, `NULLS NOT DISTINCT`) |
| OIDC | Authlib | Découverte, PKCE, `nonce`, fin de session |
| Lecture Excel | `python-calamine` | Lit `.xlsb` et `.xlsx` |
| Tâches longues | Exécution dans la requête au départ (3 000 lignes < 3 s) ; file (RQ, Celery) si besoin | |
| Tests | pytest, httpx `TestClient`, base PostgreSQL de test (conteneur) | |
| Qualité | ruff, mypy | |
| Conteneur | Image Python fournie par la plateforme, port 8080, `/health` | Même contrat que le `Dockerfile` actuel |

## 3. Découpage du code

```text
backend/
  app/
    main.py              # création de l'application, middlewares (en-têtes, CSRF, session)
    config.py            # mêmes variables que server/config.mjs (+ DATABASE_URL)
    securite/
      oidc.py            # /auth/connexion, /auth/retour, /auth/deconnexion
      session.py         # cookie rem_session, empreinte SHA-256, expiration
      autorisation.py    # rôle + périmètre + état (allowedTeams, canEdit, pendingFor…)
    domaine/
      grille.py          # sal, lvl, echFromAge (grille.ts)
      regles.py          # REGLES0, regleOf, dateDefaut, inCamp (model.ts §règles)
      calculs.py         # deltaFull, yearFrac, projection, primeBase, jddEur, plages, nrCost
      statuts.py         # stEmp, alerts, empAlerts, phase
    services/
      campagnes.py  mesures.py  dossiers.py  enveloppes.py  exceptions.py
      organisation.py  imports.py  exports.py  habilitations.py
    api/                 # un routeur par ressource (04-contrats-api.md §3)
    modeles/             # SQLAlchemy
  migrations/            # Alembic
  tests/
```

Règle de découpage : `domaine/` ne contient que des fonctions pures (pas de base, pas d'utilisateur), testables isolément et faciles à comparer au TypeScript ; `services/` charge les données, vérifie les droits par `autorisation.py`, applique le domaine, écrit en base et dans l'audit, dans **une transaction**.

## 4. Correspondance des fonctions

| `model.ts` | Python | Remarques |
|---|---|---|
| `canEdit`, `allowedTeams`, `myTeams`, `canRes`, `canAdm`, `canEnv`, `pendingFor`, `isDum` | `securite/autorisation.py` | Contrôles **ajoutés** là où l'existant ne vérifie pas le rôle (voir 07 §2) |
| `regleOf`, `dateDefaut`, `regleDate`, `dateMois`, `dateBloquee`, `inCamp`, `needsPri` | `domaine/regles.py` | |
| `units`, `deltaFull`, `yearFrac`, `projection`, `echPass`, `primeBase`, `rate`, `primeA1`, `forfait`, `jddOk`, `jddEur`, `plageOf`, `plageCible`, `plageChg`, `nrCost`, `dotOf`, `env`, `prorataNR` | `domaine/calculs.py` | Mêmes arrondis (`Math.round` → arrondi au plus proche, demi vers le haut : utiliser `Decimal` avec `ROUND_HALF_UP`, pas `round()` de Python qui arrondit au pair) |
| `stEmp`, `alerts`, `empAlerts`, `hints`, `phase`, `progress`, `dash` | `domaine/statuts.py`, `services/campagnes.py` | |
| `setVal`, `setPri`, `setMot`, `setDate`, `setPlageCible`, `rhOk`, `rhFlag` | `services/mesures.py` | Journal par mesure |
| `submitTeam`, `reviewTeam`, `returnTeam`, `reviewRoute`, `configureReview` | `services/dossiers.py` | Verrou de ligne sur le dossier |
| `grantNR`, `allocateNR`, `setEnv*`, `setCampLib` | `services/enveloppes.py` | |
| `addExc`, `addExcs`, `removeExc`, `setForfait` | `services/exceptions.py` | |
| `createCamp`, `setCampStatus`, `setCampField`, jalons, `setRegle`, `setPlage`, `setRviTaux`, `setAlerte`, `setTauxDef`, `preremplir`, `retirerPreremplies`, `trace` | `services/campagnes.py` | |
| `orgSet`, `applyImport`, `applyOrg`, `addDelegation`, `removeDelegation` | `services/organisation.py` | Équipes par code |
| `commitImport`, `importRH.ts` | `services/imports.py` | Analyse puis application |
| `bilanData`, `exportTxt`, `hist5` | `services/exports.py` | |
| `server/*.mjs` | `securite/*`, `services/habilitations.py` | |
| `snap`, `restoreUndo` | – | Supprimé côté serveur ; « Annuler » devient l'action inverse (PV-26) |
| `seed`, `restoreDemo`, `resetDemo` | Script de données de démonstration | |

## 5. Adaptations du frontend

Le frontend garde React, TypeScript et Vite. Les changements :

1. **Couche d'accès** `src/api/` : un client typé généré depuis `openapi.yaml` (`openapi-typescript`) ou écrit à la main ; ajoute `X-Requested-With: fetch` et `If-Match`, traduit les erreurs (`message` affichable, `details.salaries`).
2. **État** : `S` n'est plus la source de vérité. Les vues lisent les données de l'API (cache par campagne, par exemple TanStack Query) ; les fonctions d'action de `model.ts` appellent l'API et rafraîchissent les données touchées (mesure, dossier, enveloppe).
3. **Calculs d'affichage** : garder côté client ceux qui servent pendant la saisie (`disp`, `rate`, `deltaFull`, projection) pour un affichage immédiat, le serveur restant juge. Des **tests croisés** (mêmes cas en Vitest et pytest) garantissent les mêmes résultats.
4. **Session** : `session.ts` est déjà prêt (`/api/moi`, 401/403, déconnexion). Le mode démonstration reste pour l'hébergement statique.
5. **Import** : l'écran envoie le fichier (`POST /api/imports`), affiche le rapport, puis confirme ; SheetJS n'est plus nécessaire en production.
6. **Exports** : téléchargement de fichier au lieu du presse-papiers.
7. **Profils** : suppression des profils générés (`m1`, `dum:`, `sdum:`) ; la liste des valideurs vient de l'API.
8. **Droits** : l'interface masque les actions selon `droits` de `/api/moi` (confort), le serveur contrôle (sécurité).

## 6. Plan de migration

```mermaid
flowchart LR
  L0["Lot 0<br/>Socle Python<br/>/health, OIDC, sessions,<br/>habilitations, /api/moi"] --> L1["Lot 1<br/>Référentiels<br/>import RH serveur,<br/>organisation, barème"]
  L1 --> L2["Lot 2<br/>Campagne et paramétrage<br/>règles, plages, enveloppes,<br/>attribution des NR"]
  L2 --> L3["Lot 3<br/>Mesures et dossiers<br/>saisie, circuit, exceptions"]
  L3 --> L4["Lot 4<br/>Reportings, exports,<br/>notifications, audit"]
  L4 --> L5["Lot 5<br/>Retrait du serveur Node<br/>et du localStorage"]
```

| Lot | Contenu | Critère de fin |
|---|---|---|
| 0 | Remplacer `server/` par FastAPI : mêmes routes, mêmes cookies, mêmes en-têtes ; `/api/moi/role`, `/api/habilitations` ; table `habilitation` ; reprise des habilitations SQLite | `tests/serveur.test.mjs`, `tests/session.test.ts` et `tests/habilitations.test.ts` passent contre le backend Python (adapter le premier en tests HTTP) |
| 1 | Import RH côté serveur, organisation par code, salariés, barème | Même résultat que `importRH.ts` sur les fichiers de test (`tests/import.test.ts`) |
| 2 | Campagnes, règles, plages, taux, alertes, enveloppes, NR des directions | `tests/admin-refonte.test.ts`, `regles-exceptions.test.ts`, `snb-echelon.test.ts` rejoués en pytest |
| 3 | Mesures, circuit de dossiers, exceptions, délégations, examen, annonces | `tests/parcours.test.ts`, `jdd.test.ts`, `model.test.ts` rejoués ; deux navigateurs voient le même dossier |
| 4 | Bilans, exports CSV / SI RH / synthèse, notifications, audit | Exports identiques octet pour octet aux exports actuels sur la démo |
| 5 | Supprimer le `localStorage` métier, SheetJS et `server/` | Recette RH complète d'une campagne |

Chaque lot est livrable : tant qu'un lot n'est pas fait, la partie correspondante reste dans le navigateur.

## 7. Points d'attention

- **Arrondis et dates** : reproduire `Math.round` (demi vers le haut), le prorata sur 365 jours (y compris les années bissextiles, comme aujourd'hui) et le calcul de date de fin de mois de l'export EVIC.
- **Libellés** : les messages d'erreur de l'interface sont des textes métier (« Priorité à choisir pour … ») ; les renvoyer tels quels dans `message`.
- **Concurrence** : deux valideurs ou un manager et un valideur peuvent agir en même temps sur un dossier ; verrou de ligne (`SELECT … FOR UPDATE`) et `version`.
- **Transactions** : envoi et validation finale d'un dossier modifient plusieurs mesures ; tout ou rien.
- **Performances** : calculer les enveloppes et tableaux de bord par requêtes agrégées plutôt que salarié par salarié.
- **Fuseau horaire** : `today()` et les dates de délégation en heure de Paris.
