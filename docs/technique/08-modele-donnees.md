# 08. Modèle de données

Objectif : identifier **toutes** les données manipulées par l'application, leur structure, leurs relations et les opérations associées, pour créer la base de données du backend Python.

- §1 décrit le stockage actuel **[Existant]**.
- §2 à §6 décrivent le modèle relationnel **[Proposé]**. Le DDL correspondant est dans [schema.sql](schema.sql), testé sur PostgreSQL 16.

## 1. Stockage actuel [Existant]

Une seule clé `localStorage` : `rem-demo-v1`, contenant l'objet `AppState` sérialisé en JSON (`src/domain/types.ts`).

| Propriété | Type | Contenu | Remarque |
|---|---|---|---|
| `v` | `4` | Version du format | Les versions 2 et 3 sont migrées en 4 en remettant la grille à `null` (`load`) |
| `grid` | `Grid \| null` | Grille importée (NR → 9 montants) | `null` = grille IEG 2027 embarquée |
| `user` | string | Identifiant du profil courant | Disparaît en cible (session) |
| `cur` | string | Identifiant de la campagne affichée | Disparaît en cible (choix d'interface) |
| `camps` | `Campaign[]` | Toutes les campagnes, paramètres et enveloppes | |
| `m` | `Record<"nni:type", Measure>` | Mesures de la campagne courante | |
| `store` | `Record<campId, Measures>` | Mesures des autres campagnes | |
| `del` | `Delegation[]` | Délégations | Indépendantes de la campagne |
| `com` | `Record<nni, string>` | Commentaires des managers | Indépendants de la campagne |
| `imp` | `ImportData` | Dernier import : fichier, onglet, date, **toutes les lignes salariés**, problèmes | Contient les données RH nominatives |
| `org` | `OrgOverrides` | Surcharges : `mv` (NNI → équipe), `tg` (équipe → regroupement), `tm` (équipe → MdM), `mg` (équipe → nom du manager) | |

Les salariés, équipes et profils ne sont **pas** stockés comme tels : ils sont reconstruits à chaque chargement depuis la démo ou `imp`, puis `org`.

## 2. Modèle conceptuel [Proposé]

```mermaid
erDiagram
  SALARY_GRID ||--|{ SALARY_GRID_ROW : "contient"
  SALARY_GRID ||--o{ CAMPAIGN : "s'applique à"

  ORG_UNIT ||--o{ ORG_UNIT : "parent de"
  ORG_UNIT ||--o{ TEAM : "regroupe"
  TEAM ||--o{ EMPLOYEE : "affecte"
  EMPLOYEE |o--o{ TEAM : "manage"
  APP_USER |o--o| EMPLOYEE : "est"
  APP_USER ||--o{ ROLE_ASSIGNMENT : "détient"
  TEAM |o--o{ ROLE_ASSIGNMENT : "porte sur"
  APP_USER |o--o{ TEAM : "manager de managers"
  TEAM ||--o{ DELEGATION : "déléguée"
  APP_USER ||--o{ DELEGATION : "reçoit"

  EMPLOYEE ||--o{ EMPLOYEE_HISTORY : "historique"
  EMPLOYEE ||--o{ EMPLOYEE_HR_SNAPSHOT : "données RH"
  HR_IMPORT ||--o{ EMPLOYEE_HR_SNAPSHOT : "produit"

  CAMPAIGN ||--|{ ENVELOPE_DEFINITION : "5 dispositifs"
  ENVELOPE_DEFINITION ||--o{ ENVELOPE_ALLOCATION : "dotations"
  TEAM ||--o{ ENVELOPE_ALLOCATION : "reçoit"

  CAMPAIGN ||--o{ MEASURE : "contient"
  EMPLOYEE ||--o{ MEASURE : "bénéficie"
  MEASURE ||--|{ MEASURE_EVENT : "journal"
  APP_USER |o--o{ MEASURE_EVENT : "auteur"

  EMPLOYEE ||--o{ EMPLOYEE_COMMENT : "commenté"
  CAMPAIGN ||--o{ EMPLOYEE_COMMENT : "dans"

  APP_USER |o--o{ AUDIT_LOG : "trace"
  APP_USER |o--o{ ORG_OVERRIDE : "auteur"

  CAMPAIGN {
    uuid id PK
    text code UK
    smallint year UK
    date open_date
    date transmit_date
    date arbitration_date
    date close_date
    date effect_date
    date bonus_effect_date
    enum status
    numeric bonus_cap_pct
    numeric min_years_since_adv
    uuid grid_id FK
    int version
  }
  EMPLOYEE {
    uuid id PK
    varchar nni UK
    text full_name
    text position
    uuid team_id FK
    bool non_statutory
    smallint gf
    smallint nr
    smallint echelon
    int fixed_salary
    numeric real_payroll
    numeric work_time_ratio
    smallint last_advancement_year
    numeric seniority_gf_years
    numeric seniority_nr_years
    smallint age
    bool active
  }
  MEASURE {
    uuid id PK
    uuid campaign_id FK
    uuid employee_id FK
    enum type
    int value
    date effective_date
    enum status
    int sent_value
    text return_comment
    text rh_anomaly
    bool rh_ok
    text override_justification
    uuid override_by FK
    int version
  }
  MEASURE_EVENT {
    uuid id PK
    uuid measure_id FK
    timestamptz at
    uuid actor_user_id FK
    text actor_name
    text action
    text before_display
    text after_display
    text justification
  }
  TEAM {
    uuid id PK
    text name
    text source_key UK
    uuid group_id FK
    uuid manager_employee_id FK
    uuid parent_manager_user_id FK
  }
  ENVELOPE_DEFINITION {
    uuid campaign_id PK
    enum key PK
    text label
    enum mode
    numeric pct
    numeric ratio
  }
  ENVELOPE_ALLOCATION {
    uuid campaign_id PK
    enum key PK
    uuid team_id PK
    numeric amount
  }
  APP_USER {
    uuid id PK
    text external_id UK
    text upn UK
    text display_name
    uuid employee_id FK
  }
  DELEGATION {
    uuid id PK
    uuid team_id FK
    uuid delegate_user_id FK
    enum kind
    date valid_from
    date valid_to
    text reason
  }
```

## 3. Dictionnaire des données

### 3.1 Correspondance entre le prototype et les tables

| Prototype (`types.ts`) | Table cible | Champ cible | Transformation |
|---|---|---|---|
| `Campaign.id` | `campaign` | `code` | `id` devient un UUID ; l'ancien id (`c2027`) est gardé en `code` |
| `Campaign.nom`, `annee` | `campaign` | `name`, `year` | |
| `ouv`, `trans`, `arb`, `clo` | `campaign` | `open_date`, `transmit_date`, `arbitration_date`, `close_date` | |
| `effet`, `effetPrime` | `campaign` | `effect_date`, `bonus_effect_date` | |
| `statut` | `campaign` | `status` | |
| `plafond`, `delai` | `campaign` | `bonus_cap_pct`, `min_years_since_adv` | |
| `lib[k]` | `envelope_definition` | `label` | une ligne par dispositif |
| `cfg[k].mode`, `pct`, `ratio` | `envelope_definition` | `mode`, `pct`, `ratio` | |
| `cfg[k].v[team]` | `envelope_allocation` | `amount` | une ligne par équipe |
| `Employee.nni`, `nom`, `poste` | `employee` | `nni`, `full_name`, `position` | |
| `team` | `employee` | `team_id` | après surcharge `mv` |
| `gf`, `nr`, `ns` | `employee` | `gf`, `nr`, `non_statutory` | `0` du prototype → `NULL` pour un non statutaire |
| `ech`, `ech0` | `employee` | `echelon`, `echelon_imported` | |
| `fixe`, `masse` | `employee` | `fixed_salary`, `real_payroll` | |
| `coeff` | `employee` | `work_time_ratio` | |
| `last` | `employee` | `last_advancement_year` | |
| `ancgf`, `ancnr`, `age` | `employee` | `seniority_gf_years`, `seniority_nr_years`, `age` | |
| `mgrRaw`, `unite`, `dum`, `sdum`, `fsdum` | `employee` | `manager_raw`, `*_label` | et `org_unit` |
| `m3e`, `college`, `rvid`, `rvit`, `rvim`, `pvt`, `pvm`, `abs`, `com`, `sexe` | `employee_hr_snapshot` | `m3e_position`, `college`, `rvi_*`, `pvpa_*`, `absences`, `hr_comment`, `sex` | données sensibles isolées |
| `hist` | `employee_history` | `year`, `label`, `kind` | `kind` déduit du libellé |
| `Team.id`, `nom`, `grp` | `team` | `id`, `name`, `group_id` | `grp` devient une référence `org_unit` |
| `Team.mgr` | `team` | `manager_employee_id` (+ `manager_name`) | **nom → NNI** (PV-06) |
| `User` | `app_user` + `role_assignment` | | profils fabriqués remplacés par l'annuaire |
| `Measure.t`, `nni`, `val`, `date`, `st` | `measure` | `type`, `employee_id`, `value`, `effective_date`, `status` | `val` booléen (`gf`) → 0/1 |
| `sent` | `measure` | `sent_value` | `undefined` → `NULL` |
| `ret`, `rh`, `rhOk` | `measure` | `return_comment`, `rh_anomaly`, `rh_ok` | |
| `ovr.by`, `ovr.j`, `ovr.d` | `measure` | `override_by`, `override_justification`, `override_at` | nom → utilisateur |
| `log[]` (`d`, `who`, `a`, `b`, `af`, `j`) | `measure_event` | `at`, `actor_name`, `action`, `before_display`, `after_display`, `justification` | `d` est un texte « 8 déc. 14:30 » sans année → horodatage réel |
| `S.com[nni]` | `employee_comment` | `text` | rattaché à une campagne (PV-18) |
| `S.del[]` | `delegation` | | `a` (id profil) → `delegate_user_id` |
| `S.org` | `org_override` | `kind`, `target_key`, `value` | |
| `S.grid` | `salary_grid`, `salary_grid_row` | | une ligne par NR × échelon |
| `S.imp` | `hr_import` (+ `employee`, `employee_hr_snapshot`) | | le fichier brut va au stockage de fichiers |

### 3.2 Données dérivées : ne pas stocker

Ces valeurs sont **calculées** par le moteur de calcul (`calc`) à partir des données stockées. Les stocker créerait des incohérences quand la grille, une mesure ou l'organisation change.

| Donnée | Règle |
|---|---|
| Salaire mensuel, annuel | RG-01 à RG-03 |
| Nouveau GF, NR, fixe | RG-30, RG-31 |
| Coût en année pleine, sur l'année | RG-32 à RG-34 |
| Taux de prime | RG-23 |
| Unités, montant imputé | RG-24, RG-25 |
| Dotation en mode `ratio` ou `pct` | RG-61, RG-62 |
| Proposé, validé par enveloppe | RG-63, RG-64 |
| Alertes, alerte ouverte | RG-55, RG-56 |
| Statut affiché du salarié, « modifiée après envoi » | §5.1, RG-52 |
| Périmètre d'un utilisateur | RG-80 à RG-82 |

Exception possible : une **vue matérialisée** des totaux d'enveloppes si les volumes le justifient (peu probable, PV-15).

**Instantané à la clôture [Proposé]** : à la clôture d'une campagne, figer dans une table `campaign_snapshot` (JSON) le fixe, le NR, l'échelon et les coûts calculés de chaque salarié. Sans cela, un changement ultérieur de grille ou de salarié modifierait rétroactivement le bilan d'une campagne close (PV-20).

## 4. Contraintes d'intégrité

| Contrainte | Source |
|---|---|
| Une mesure par (campagne, salarié, type) | RG-20, `UNIQUE (campaign_id, employee_id, type)` |
| `nr` entre 0 et 5, `gf` 0 ou 1, montants ≥ 0 | RG-22 |
| Année de campagne unique, entre 2020 et 2100 ; dates ordonnées | RG-71 |
| Justification de dérogation ≥ 10 caractères | RG-48 |
| Mode d'enveloppe compatible avec le dispositif | RG-61, RG-62 |
| Dotation ≥ 0 | RG-67 |
| Délégation : fin ≥ début | RG-82 |
| NNI unique | RG-104 |
| Statutaire : GF, NR, échelon renseignés ; non statutaire : GF et NR vides | RG-105 |
| Échelon entre 4 et 12 | RG-03 |

Règles **non exprimables en SQL** (portées par les services) : type de mesure compatible avec le statut du salarié (RG-21), date d'effet dans l'année de campagne (RG-47), transitions de statut (§5 de [02](02-regles-metier.md)), droits (RG-80), mesure validée non modifiable.

## 5. Données de l'extraction « Outil Reconnaissance »

L'extraction compte environ 68 colonnes (onglet `Feuil1`) ; l'application en lit 30 (`XCOL`, `importRH.ts`).

| Colonne(s) reconnue(s) | Champ | Obligatoire | Cible |
|---|---|---|---|
| Nom-Prénom - NNI ; NNI | NNI (extrait) | **oui** | `employee.nni` |
| Nom - Prénom ; Nom Prénom ; Nom | nom | non | `employee.full_name` |
| Manager-NNI ; Manager | manager | non | `employee.manager_raw` → `team.manager_employee_id` |
| Emploi ; Poste | poste | non | `employee.position` |
| Métier | – | non | lue mais **inutilisée** |
| Position M3E | | non | `employee_hr_snapshot.m3e_position` |
| Collège | | non | `employee_hr_snapshot.college` |
| GF | | **oui** | `employee.gf` |
| NR | | **oui** | `employee.nr` |
| Masse salariale annuelle réelle ; Fixe annuel brut (13 mois) | | non | `employee.real_payroll` |
| Date et motif d'absences sur l'année | | non | `employee_hr_snapshot.absences` |
| Dispositif de RVI | | non | `employee_hr_snapshot.rvi_scheme` (rubrique de paie RG-112) |
| Taux Réel de RVI A-1 ; Montant Réel de RVI A-1 | | non | `rvi_rate_prev`, `rvi_amount_prev` |
| Taux PVPA A-1 ; Montant PVPA A-1 | | non | `pvpa_rate_prev`, `pvpa_amount_prev` |
| Commentaire 1 | | non | `employee_hr_snapshot.hr_comment` |
| Unité (Libellé), DUM (Libellé), SDUM (Libellé), FSDUM (Libellé) | | non | `employee.*_label`, `org_unit`, `team` |
| Sexe | | non | `employee_hr_snapshot.sex` (usage non identifié, PV-16) |
| Âge | | non | `employee.age` |
| Echelon ; Échelon | | non | `employee.echelon_imported` |
| Date du dernier NR | | non | `employee.last_advancement_year` (année seulement) |
| Coeff temps de travail | | non | `employee.work_time_ratio` |
| Ancienneté dans le GF ; Ancienneté dans le NR | | non | `seniority_*_years` |
| Montant du salaire de base non statutaire | | non | `employee.non_stat_base_salary` |
| Majoration résidentielle | – | non | lue mais **inutilisée** |

[À valider] La liste complète des 68 colonnes et un exemple anonymisé de l'extraction ne sont pas dans le dépôt (le `.gitignore` exclut les fichiers Excel, à raison). Il faut les obtenir pour finaliser le mapping (PV-14).

## 6. Opérations par entité

| Entité | Créer | Lire | Modifier | Supprimer |
|---|---|---|---|---|
| `campaign` | RH, coord (RG-71) | tous | paramètres : RH, coord tant que non clôturée ; statut : RH, coord (RG-70) | non prévu (archivage) |
| `envelope_definition` | à la création de campagne (×5) | tous (périmètre) | RH, coord, dir tant que non clôturée | avec la campagne |
| `envelope_allocation` | saisie ou `split` | tous | idem | avec la campagne |
| `measure` | manager, dir (RG-40) | selon périmètre | manager, dir (RG-80) ; statut : transmettre, valider, renvoyer ; RH : `rh_ok`, `rh_anomaly` | brouillon jamais transmis remis à 0 (RG-41), mesures nulles à la transmission (RG-45) |
| `measure_event` | à chaque action | selon périmètre | **jamais** | **jamais** (sauf purge RGPD) |
| `employee` | import | selon périmètre | import ; équipe : RH, coord ; fixe recalculé au changement de grille | désactivation à l'import (`active = false`) |
| `employee_hr_snapshot` | import | RH, dir, coord, manager de l'équipe (à valider) | non | purge selon la durée de conservation |
| `employee_history` | import ; clôture de campagne (proposé) | selon périmètre | non | non |
| `employee_comment` | manager en saisie | selon périmètre | manager en saisie | non prévu |
| `team`, `org_unit` | import | tous | RH, coord (regroupement, manager, MdM) | désactivation |
| `org_override` | RH, coord | RH, coord | RH, coord | RH, coord |
| `delegation` | RH, coord | RH, coord ; le délégataire voit les siennes | non (supprimer puis recréer) | RH, coord (suppression logique) |
| `salary_grid` | RH, coord | tous | non (nouvelle version) | non |
| `hr_import` | RH, coord | RH, coord | statut | purge du fichier selon la durée de conservation |
| `app_user`, `role_assignment` | première connexion, synchro annuaire | admin, soi-même | synchro annuaire | désactivation |
| `audit_log` | système | admin, RSSI | **jamais** | purge selon la politique |

### 6.1 Requêtes types

Totaux d'une enveloppe en euros pour des équipes (RG-63) :

```sql
SELECT e.team_id,
       sum(m.value)                                   AS proposed,
       sum(m.value) FILTER (WHERE m.status = 'validee') AS validated
FROM measure m
JOIN employee e ON e.id = m.employee_id
WHERE m.campaign_id = :cid
  AND m.type = ANY(:types)          -- {'pp'} pour pp, {'ai'} pour rc
  AND e.team_id = ANY(:team_ids)
GROUP BY e.team_id;
```

Pour `nr` (unités : `nr` = valeur, `gf` = 2 × valeur) et `gl` (coût en année pleine qui dépend de la grille), le calcul se fait dans le service Python à partir des mesures et des salariés chargés, comme dans le prototype.

Liste d'arbitrage « à arbitrer » :

```sql
SELECT m.*, e.nni, e.full_name, t.name AS team_name
FROM measure m
JOIN employee e ON e.id = m.employee_id
JOIN team t ON t.id = e.team_id
WHERE m.campaign_id = :cid AND m.status = 'transmise'
  AND e.team_id = ANY(:read_team_ids)
  AND (m.value <> 0 OR m.sent_value IS NOT NULL)
ORDER BY e.full_name;
```

## 7. Volumétrie et conservation [À valider]

| Donnée | Ordre de grandeur (hypothèse) | Conservation proposée |
|---|---|---|
| Salariés | 300 à 3 000 par unité | durée d'emploi + 5 ans (à valider DPO) |
| Mesures | ≤ 5 par salarié et par campagne | 10 ans (pièces de paie) |
| Événements de mesure | ~5 par mesure | comme les mesures |
| Imports (fichiers bruts) | 1 à 10 par campagne, quelques Mo | 1 an |
| Audit | quelques milliers de lignes par campagne | 1 an glissant (à valider RSSI) |

## 8. Migration des données du prototype

Le prototype ne contient que des données de démonstration ou un import local dans un navigateur. **[Proposé]** Pas de reprise de données : la base est initialisée par un premier import de l'extraction RH réelle et la création de la campagne. Un script de chargement de la démo (`seed_demo.py`, reprenant `demo.ts` et `seed()`) est utile pour les environnements de développement et de recette.
