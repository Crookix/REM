# 09. Réimplémentation du backend en Python

> **[Proposé]** dans son ensemble. Ce document dit **quoi** construire et **dans quel ordre**, à partir de l'inventaire des documents 01 à 08.

## 1. Pile technique recommandée

| Besoin | Choix | Justification | Alternative |
|---|---|---|---|
| Langage | Python 3.12+ | Typage moderne, performances | – |
| Framework HTTP | **FastAPI** | Contrats OpenAPI générés et vérifiés, Pydantic, injection de dépendances pour la sécurité | Django + DRF si l'équipe le maîtrise mieux (admin intégré) |
| Validation et schémas | Pydantic v2 (alias `camelCase`) | Correspond à [openapi.yaml](openapi.yaml) | – |
| ORM | SQLAlchemy 2 (async ou sync) | Requêtes filtrées par périmètre, verrous `FOR UPDATE` | – |
| Migrations | Alembic | Part de [schema.sql](schema.sql) | – |
| Base | PostgreSQL 16 | Contraintes, `jsonb`, RLS possible | – |
| Authentification | Authlib (client OIDC) + sessions serveur (Redis ou table) | BFF, voir [07](07-authentification.md) | `fastapi-azure-auth` si mode Bearer |
| Lecture Excel | openpyxl (.xlsx) + **pyxlsb** (.xlsb) | Le prototype accepte les deux | python-calamine (plus rapide, lit les deux) |
| Écriture Excel | openpyxl ou XlsxWriter | Export consolidé | – |
| Calculs monétaires | `decimal.Decimal` + arrondi **identique à `Math.round` JS** | Voir §4.1 | – |
| Tâches longues | Exécution synchrone au départ ; RQ/Celery si l'import dépasse quelques secondes | Volumes faibles | – |
| Tests | pytest, httpx, Hypothesis (propriétés sur la grille), testcontainers-postgresql | – | – |
| Qualité | ruff, mypy strict | – | – |
| Conteneur | Image Docker, uvicorn/gunicorn | – | – |

## 2. Arborescence proposée

```text
backend/
├── pyproject.toml
├── alembic/
│   └── versions/0001_initial.py        # depuis docs/technique/schema.sql
├── rem/
│   ├── main.py                         # application FastAPI, montage des routeurs
│   ├── config.py                       # variables d'environnement (pydantic-settings)
│   ├── db.py                           # moteur, session, transaction par requête
│   ├── security/
│   │   ├── oidc.py                     # login, callback, logout
│   │   ├── session.py                  # cookie, CSRF
│   │   ├── principal.py                # utilisateur courant, rôles
│   │   └── scope.py                    # edit_team_ids, read_team_ids, can_edit, anonymous_peers
│   ├── calc/                           # fonctions PURES, sans base ni HTTP
│   │   ├── grid.py                     # lvl, monthly, annual, ech_from_age, parse_grid
│   │   ├── measures.py                 # units, amount, delta_full, year_frac, new_situation
│   │   ├── alerts.py                   # alerts, alert_open, is_modified_after_send
│   │   ├── status.py                   # employee_status, measure_status_label
│   │   ├── envelopes.py                # dotation, totals, split_nr
│   │   ├── seniority.py                # age, seniority_gf, seniority_nr, hist5
│   │   └── display.py                  # disp(), formats français (montants, %, dates)
│   ├── models/                         # SQLAlchemy
│   ├── schemas/                        # Pydantic (entrées et sorties API)
│   ├── services/
│   │   ├── campaigns.py
│   │   ├── measures.py
│   │   ├── envelopes.py
│   │   ├── org.py
│   │   ├── delegations.py
│   │   ├── grids.py
│   │   ├── imports.py                  # analyse + commit
│   │   ├── reporting.py                # bilan, exports, annonce
│   │   └── assistant.py
│   ├── api/v1/                         # routeurs FastAPI, un fichier par domaine
│   └── seed/demo.py                    # données de démo (portage de demo.ts + seed())
└── tests/
    ├── calc/                           # tests de non-régression contre le prototype
    ├── services/
    └── api/
```

## 3. Correspondance TypeScript → Python

| Fonction TS | Module Python | Remarques de portage |
|---|---|---|
| `lvl`, `mens`, `sal`, `echFromAge`, `parseGrid` (`grille.ts`) | `calc/grid.py` | La grille est passée en paramètre (objet `Grid`), pas en variable globale (`GRID`, `LV`, `setGrid`) |
| `units`, `amount`, `deltaFull`, `yearFrac`, `newSit` | `calc/measures.py` | `yearFrac` prend l'année de campagne en paramètre |
| `alerts`, `alertOpen`, `isMod` | `calc/alerts.py` | Paramètres : campagne (plafond, délai, année) |
| `stEmp`, `stM` | `calc/status.py` | Libellés et tons identiques |
| `dotOf`, `env`, `splitNR` | `calc/envelopes.py` + `services/envelopes.py` | Plus forts restes : tri stable sur la partie décimale décroissante |
| `age`, `ancGF`, `ancNR`, `hist5` | `calc/seniority.py` | Remplacer 2026 par la date de référence (PV-08) ; supprimer l'ancienneté fictive |
| `disp`, `fE`, `fP`, `fD`, `fL` | `calc/display.py` | Formats français (espace fine insécable de milliers, virgule) : Babel ou formatage maison ; à tester contre `Intl` |
| `scopeTeams`, `myTeams`, `delAct`, `canEdit`, `canAdm`, `canEnv`, `anonPts`, `inScope` | `security/scope.py` | Date du jour serveur, fuseau Europe/Paris |
| `setVal`, `setDate`, `transmit`, `validate`, `sendBack`, `rhOk`, `rhFlag`, `logM` | `services/measures.py` | Transaction + verrou de ligne ; événement en ajout seul ; vérification de version |
| `createCamp`, `setCampStatus`, `setCampField`, `setCampLib`, `applyCamp` | `services/campaigns.py` | Libellés stockés dans `envelope_definition.label` |
| `setEnvMode`, `setEnvValue`, `setEnvParam` | `services/envelopes.py` | |
| `orgSet`, `applyOrg`, `applyImport` | `services/org.py`, `services/imports.py` | Manager par NNI ; surcharges réappliquées après import |
| `addDelegation`, `removeDelegation` | `services/delegations.py` | Suppression logique |
| `parseSheet`, `analyseFile`, `xyear`, `xanc`, `xnum`, `pretty`, `nrm` (`importRH.ts`) | `services/imports.py` | Même normalisation des en-têtes (`unicodedata.normalize('NFD')`) ; dates Excel : base 1899-12-30 |
| `commitImport` | `services/imports.py` | **Ne plus effacer les mesures** (PV-14) |
| `replaceGrid`, `refix` | `services/grids.py` | Nouvelle version de grille ; recalcul des fixes sans masse réelle |
| `bilanData`, `exportTxt`, `annonce` | `services/reporting.py` | Fichiers réels au lieu du presse-papiers |
| `answer` (`Assistant.tsx`) | `services/assistant.py` | Mêmes détections par mots-clés |
| `snap`, `restoreUndo` | `services/measures.py` `revert` | Annulation par événement (voir §4.4) |
| `load`, `save`, `hydrate`, `seed`, `resetDemo` | – / `seed/demo.py` | Remplacés par la base ; démo pour dev/recette |

## 4. Points d'attention pour un portage fidèle

### 4.1 Arrondis

JavaScript `Math.round(x)` arrondit les demis **vers +∞** (`Math.round(2.5) = 3`, `Math.round(-2.5) = -2`). Python `round()` arrondit **au pair** (`round(2.5) = 2`). Utiliser :

```python
from decimal import Decimal, ROUND_HALF_UP, ROUND_FLOOR

def js_round(x: Decimal) -> int:
    """Équivalent de Math.round : floor(x + 0.5)."""
    return int((x + Decimal("0.5")).to_integral_value(rounding=ROUND_FLOOR))
```

Toutes les règles RG-02, RG-07, RG-23, RG-30, RG-32, RG-61, RG-62 utilisent `Math.round`. Calculer avec `Decimal` à partir des montants de la grille (2 décimales) pour éviter les écarts de flottants, puis **vérifier par des tests de non-régression** que les résultats sont identiques à ceux du prototype (voir §6). Si un écart d'un euro apparaît à cause des flottants JS, le documenter et faire valider la règle d'arrondi (PV-09).

### 4.2 Valeurs booléennes et nulles

- `gf` est un booléen dans le prototype, un entier 0/1 en base.
- `sent === undefined` (« jamais transmise ») devient `sent_value IS NULL`. Ne pas confondre avec `0`.
- Les non statutaires ont `gf = nr = 0` dans le prototype ; en base `NULL`. Le calcul de nouvelle situation doit tester `non_statutory`, pas `gf == 0`.

### 4.3 Dates

- Le prototype mélange dates ISO (`2027-01-01`) et dates d'affichage (« 8 déc. 14:30 ») dans le journal. En cible : `timestamptz` en base, formatage à l'affichage.
- `TODAY` (`2026-12-11`) et l'année 2026 codée en dur doivent devenir la date du jour serveur ou une date de référence de l'import (PV-08).
- `yearFrac` utilise 365 jours ; conserver ce comportement tant que PV-09 n'est pas tranché.

### 4.4 Annulation

Le prototype restaure l'état **global** précédent. En multi-utilisateur, cela écraserait les actions des autres. Proposition :

1. Chaque `measure_event` conserve `before_state` et `after_state` (JSON de la mesure).
2. `POST /measures/{mid}/revert { eventId }` n'est autorisé que si l'événement est le **dernier** de la mesure, qu'il a été produit par l'utilisateur courant, depuis moins de 5 minutes (durée à valider).
3. L'annulation crée elle-même un événement « Annulation ».
4. Pour les paramètres de campagne, d'enveloppe et d'organisation : même principe sur `audit_log`, ou abandon de l'annulation au profit d'une simple re-saisie (PV-26).

### 4.5 Concurrence

- Verrou `SELECT … FOR UPDATE` sur la mesure dans les services d'écriture.
- Champ `version` incrémenté à chaque écriture ; 409 si la version envoyée est obsolète.
- La transmission (`transmit`) traite toutes les mesures d'un manager dans **une** transaction.

### 4.6 Périmètre et performances

- Le tableau de saisie renvoie salariés et mesures en une requête (jointure ou deux requêtes `IN`), pas une requête par salarié.
- Les agrégats `nr` et `gl` dépendent de la grille : charger la grille en mémoire (cache par `grid_id`) et calculer en Python.

### 4.7 Messages

Les messages de notification du prototype (« Mesure validée. Elle n'est plus modifiable par le manager. », etc.) sont renvoyés par l'API dans `message` pour rester identiques. Les textes sont listés dans le code source des fonctions de `model.ts`.

## 5. Adaptations du frontend

Le frontend React/TypeScript est **conservé**. Les écrans ne changent pas ; seule la couche de données change.

| Aujourd'hui | Cible |
|---|---|
| `src/state/model.ts` contient données, règles et mutations | Nouveau `src/api/` : client HTTP typé, généré depuis `openapi.yaml` (ex. `openapi-typescript` + `openapi-fetch`) |
| Les vues lisent `E`, `TEAMS`, `S.m` en mémoire, de façon synchrone | Les vues lisent un cache de requêtes (ex. TanStack Query) ; états de chargement et d'erreur à ajouter |
| Mutation → `save()` → `emit()` | Mutation → appel API → invalidation du cache (salarié, enveloppes, compteurs d'arbitrage) |
| `canEdit`, `scopeTeams`… calculés localement | Lus depuis `/me` et depuis `editable` / `actions` renvoyés par l'API |
| Calcul local de `newSit`, `rate` pendant la frappe | Peut être conservé (module `calc` TypeScript) pour l'affichage instantané ; la réponse de l'API remplace la valeur |
| Exports copiés dans le presse-papiers | Liens de téléchargement vers `/exports/{kind}` ; aperçu conservé |
| Import lu par SheetJS dans le navigateur | Envoi du fichier à `/imports` ; la dépendance `xlsx` peut être retirée |
| Menu « Vous êtes », « Réinitialiser la démo » | Supprimés ; bouton « Se déconnecter » |
| `localStorage` | Plus de données métier ; éventuellement préférences d'affichage (filtres) |
| Notification « Annuler » | Appel `revert` si disponible, sinon retirée |

Ordre conseillé côté frontend : 1) client API et `/me` ; 2) lecture (saisie, enveloppes, arbitrage, bilan, fiche) ; 3) écritures de mesures ; 4) administration ; 5) import et exports ; 6) retrait du code local devenu inutile.

**Hébergement** : le frontend peut rester sur Cloudflare Pages si l'API est exposée sur un domaine de la même organisation (cookies `SameSite` et CORS à configurer). Si l'API est interne au SI, servir le frontend depuis le même domaine que l'API est plus simple (PV-03).

## 6. Stratégie de tests

| Niveau | Contenu |
|---|---|
| Non-régression du calcul | Générer depuis le prototype (script Node exécutant `model.ts` sur la démo) un jeu de cas : pour chaque salarié et chaque mesure de `seed()`, `sal`, `newSit`, `deltaFull`, `yearFrac`, `alerts`, `env` par équipe et par dispositif, `bilanData`, `exportTxt`. Le backend Python doit produire **exactement** les mêmes valeurs. |
| Tests existants à porter | `tests/grille.test.ts` (bornes de la grille, 13 mois, `lvl`, `echFromAge`), `tests/import.test.ts` (colonnes obligatoires, NS, doublons), `tests/model.test.ts` (dotations de démo : NR 31, PP 52 500 €, PE 17 100 €, RC 3 800 € ; NS exclus des NR ; enveloppe globale ≈ 3 % et somme des `deltaFull`). |
| Propriétés | `lvl(lvl(nr, k), -k) == nr` hors bornes ; `sal` croissant en NR et en échelon ; dotation `pct` multiple de 100. |
| Services | Transitions de statut (tableau §5 de [02](02-regles-metier.md)), droits par profil (matrice de [07](07-authentification.md)), délégation active ou non selon la date. |
| API | Contrat : chaque réponse est validée contre `openapi.yaml` (schemathesis). Périmètre : un manager ne voit jamais un salarié d'une autre équipe (404). |
| Import | Fichiers d'exemple anonymisés (.xlsx et .xlsb), cas d'erreur (fichier protégé, colonnes manquantes, doublons). |

## 7. Plan de réalisation proposé

```mermaid
gantt
  title Lots de réalisation (durées indicatives, à estimer par l'équipe)
  dateFormat YYYY-MM-DD
  axisFormat %d/%m
  section Socle
  Validation des points ouverts (doc 10)      :a0, 2027-01-04, 10d
  Projet, CI, base, migrations, seed démo      :a1, after a0, 5d
  Authentification OIDC, /me, périmètre        :a2, after a1, 8d
  section Métier
  Moteur de calcul + non-régression            :b1, after a1, 8d
  Campagnes, enveloppes, grille                :b2, after b1, 6d
  Saisie, transmission, arbitrage, journal     :b3, after b2, 10d
  Organisation, délégations                    :b4, after b2, 5d
  Import RH serveur                            :b5, after b4, 6d
  Bilan, exports, annonce, assistant           :b6, after b3, 6d
  section Frontend
  Client API, lecture                          :c1, after a2, 8d
  Écritures et administration                  :c2, after c1, 10d
  section Recette
  Recette métier, sécurité, performance        :d1, after c2, 10d
```

Critère de fin de chaque lot : les tests de non-régression du lot passent et les écrans correspondants fonctionnent sur l'API.

## 8. Synthèse des adaptations nécessaires

| # | Adaptation | Doc |
|---|---|---|
| 1 | Déplacer toutes les règles de `model.ts` dans un backend Python, source de vérité | 01, 02 |
| 2 | Créer l'API REST décrite dans `openapi.yaml` | 04 |
| 3 | Créer la base PostgreSQL (`schema.sql`), journal des mesures en ajout seul | 08 |
| 4 | Authentifier par l'annuaire (OIDC), rôles par groupes, NNI dans le jeton | 07 |
| 5 | Appliquer le périmètre côté serveur, anonymiser le nuage côté serveur | 07 |
| 6 | Identifier les managers par NNI, et non par nom | 07, 08 |
| 7 | Import RH côté serveur, incrémental, sans effacer les mesures | 02 RG-107, 08 |
| 8 | Remplacer les dates figées (2026, `TODAY`) par des dates réelles | 02 |
| 9 | Annulation par événement au lieu d'un instantané global | 09 §4.4 |
| 10 | Exports en fichiers réels, journalisés | 04 |
| 11 | Versionner la grille et figer les résultats à la clôture | 08 §3.2 |
| 12 | Adapter le frontend : client API, cache, suppression du menu de profil et de la démo | 09 §5 |
