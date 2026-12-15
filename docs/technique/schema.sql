-- =====================================================================
-- REM : schéma PostgreSQL de départ (proposition)
-- Voir docs/technique/08-modele-donnees.md. Rien de tel n'existe dans le
-- code actuel (stockage localStorage). À reprendre en migrations Alembic.
-- PostgreSQL 16.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- gen_random_uuid()

-- ---------- Énumérations ----------
CREATE TYPE app_role        AS ENUM ('manager', 'mdm', 'rh', 'dir', 'coord', 'admin');
CREATE TYPE measure_type    AS ENUM ('nr', 'gf', 'ai', 'pp', 'pe');
CREATE TYPE envelope_key    AS ENUM ('nr', 'pp', 'pe', 'rc', 'gl');
CREATE TYPE envelope_mode   AS ENUM ('u', 'ratio', 'eur', 'pct');
CREATE TYPE measure_status  AS ENUM ('brouillon', 'transmise', 'validee', 'renvoyee');
CREATE TYPE campaign_status AS ENUM ('preparation', 'ouverte', 'cloturee');
CREATE TYPE delegation_kind AS ENUM ('saisie', 'lecture');
CREATE TYPE org_level       AS ENUM ('unite', 'dum', 'sdum', 'fsdum', 'regroupement');
CREATE TYPE import_status   AS ENUM ('analyse', 'applique', 'rejete');
CREATE TYPE override_kind   AS ENUM ('mv', 'tg', 'tm', 'mg');

-- ---------- Barème ----------
CREATE TABLE salary_grid (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label       text NOT NULL,                       -- « Grille IEG au 1er janvier 2027 »
  valid_from  date,
  is_default  boolean NOT NULL DEFAULT false,
  created_by  uuid,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX salary_grid_one_default ON salary_grid (is_default) WHERE is_default;

CREATE TABLE salary_grid_row (
  grid_id         uuid NOT NULL REFERENCES salary_grid(id) ON DELETE CASCADE,
  nr              smallint NOT NULL CHECK (nr > 0),
  echelon         smallint NOT NULL CHECK (echelon BETWEEN 4 AND 12),
  monthly_amount  numeric(10,2) NOT NULL CHECK (monthly_amount > 0),
  PRIMARY KEY (grid_id, nr, echelon)
);

-- ---------- Organisation ----------
CREATE TABLE org_unit (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level      org_level NOT NULL,
  label      text NOT NULL,
  parent_id  uuid REFERENCES org_unit(id),
  UNIQUE (level, label, parent_id)
);

CREATE TABLE app_user (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id   text UNIQUE,                       -- oid / sub de l'annuaire
  upn           text UNIQUE,
  display_name  text NOT NULL,
  employee_id   uuid,                              -- FK ajoutée plus bas
  active        boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE team (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                    text NOT NULL,
  source_key              text UNIQUE,             -- libellé FSDUM/SDUM/DUM qui a créé l'équipe
  group_id                uuid REFERENCES org_unit(id),
  manager_employee_id     uuid,                    -- FK ajoutée plus bas (Manager-NNI)
  manager_name            text,                    -- nom affiché si le manager n'est pas un salarié connu
  parent_manager_user_id  uuid REFERENCES app_user(id),  -- rattachement à un manager de managers
  active                  boolean NOT NULL DEFAULT true,
  created_at              timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE employee (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nni                    varchar(8) NOT NULL UNIQUE,
  full_name              text NOT NULL,
  position               text NOT NULL DEFAULT 'Poste non renseigné',
  team_id                uuid NOT NULL REFERENCES team(id),
  source_team_id         uuid REFERENCES team(id),     -- équipe donnée par l'import (avant surcharge)
  non_statutory          boolean NOT NULL DEFAULT false,
  gf                     smallint,
  nr                     smallint,
  echelon                smallint CHECK (echelon BETWEEN 4 AND 12),
  echelon_imported       numeric(5,2),
  fixed_salary           integer NOT NULL CHECK (fixed_salary >= 0),   -- fixe annuel brut (13 mois)
  real_payroll           numeric(12,2),                -- masse salariale annuelle réelle
  non_stat_base_salary   numeric(12,2),
  work_time_ratio        numeric(5,4) NOT NULL DEFAULT 1 CHECK (work_time_ratio > 0),
  last_advancement_year  smallint NOT NULL,
  seniority_gf_years     numeric(5,2),
  seniority_nr_years     numeric(5,2),
  age                    smallint,
  manager_raw            text,                         -- « Manager-NNI » brut de l'extraction
  unit_label             text,
  dum_label              text,
  sdum_label             text,
  fsdum_label            text,
  active                 boolean NOT NULL DEFAULT true,
  last_import_id         uuid,
  updated_at             timestamptz NOT NULL DEFAULT now(),
  CHECK (non_statutory OR (gf IS NOT NULL AND nr IS NOT NULL AND echelon IS NOT NULL)),
  CHECK (NOT non_statutory OR (gf IS NULL AND nr IS NULL))
);
CREATE INDEX employee_team_idx ON employee (team_id) WHERE active;

ALTER TABLE team     ADD CONSTRAINT team_manager_fk     FOREIGN KEY (manager_employee_id) REFERENCES employee(id);
ALTER TABLE app_user ADD CONSTRAINT app_user_employee_fk FOREIGN KEY (employee_id)        REFERENCES employee(id);

-- Données complémentaires de l'extraction (sensibles : à minimiser, PV-16)
CREATE TABLE employee_hr_snapshot (
  employee_id       uuid NOT NULL REFERENCES employee(id) ON DELETE CASCADE,
  import_id         uuid NOT NULL,
  m3e_position      text,
  college           text,
  rvi_scheme        text,          -- « Dispositif de RVI » (RPC, RPM, RPEM, PAC, PC2A, ICH)
  rvi_rate_prev     numeric(7,4),
  rvi_amount_prev   numeric(12,2),
  pvpa_rate_prev    numeric(7,4),
  pvpa_amount_prev  numeric(12,2),
  absences          text,
  hr_comment        text,
  sex               text,
  PRIMARY KEY (employee_id, import_id)
);

CREATE TABLE employee_history (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id  uuid NOT NULL REFERENCES employee(id) ON DELETE CASCADE,
  year         smallint NOT NULL,
  label        text NOT NULL,      -- « +1 NR (NR 220 à 230) », « Changement de GF 7 à 8, +2 NR », « Prime de performance 1 700 € »
  kind         text NOT NULL CHECK (kind IN ('nr', 'gf', 'prime', 'autre')),
  nr_delta     smallint,
  source       text NOT NULL DEFAULT 'import' CHECK (source IN ('import', 'campagne', 'demo'))
);
CREATE INDEX employee_history_emp_idx ON employee_history (employee_id, year);

-- ---------- Utilisateurs, rôles, délégations ----------
CREATE TABLE role_assignment (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id   uuid NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  role      app_role NOT NULL,
  team_id   uuid REFERENCES team(id),          -- renseigné pour un manager (équipe managée)
  source    text NOT NULL DEFAULT 'annuaire' CHECK (source IN ('annuaire', 'local', 'referentiel')),
  UNIQUE (user_id, role, team_id)
);

CREATE TABLE delegation (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id           uuid NOT NULL REFERENCES team(id),
  delegate_user_id  uuid NOT NULL REFERENCES app_user(id),
  kind              delegation_kind NOT NULL,
  valid_from        date,
  valid_to          date,
  reason            text NOT NULL DEFAULT '',
  created_by        uuid REFERENCES app_user(id),
  created_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,
  CHECK (valid_from IS NULL OR valid_to IS NULL OR valid_to >= valid_from)
);
CREATE INDEX delegation_user_idx ON delegation (delegate_user_id) WHERE deleted_at IS NULL;

-- Surcharges d'organisation réappliquées après chaque import (RG-92)
CREATE TABLE org_override (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind        override_kind NOT NULL,    -- mv : salarié→équipe ; tg : équipe→regroupement ; tm : équipe→MdM ; mg : équipe→manager
  target_key  text NOT NULL,             -- NNI (mv) ou source_key de l'équipe
  value       text NOT NULL,
  author_id   uuid REFERENCES app_user(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, target_key)
);

-- ---------- Campagnes et enveloppes ----------
CREATE TABLE campaign (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code                      text NOT NULL UNIQUE,          -- « c2027 »
  name                      text NOT NULL,
  year                      smallint NOT NULL UNIQUE CHECK (year BETWEEN 2020 AND 2100),
  open_date                 date NOT NULL,
  transmit_date             date NOT NULL,
  arbitration_date          date NOT NULL,
  close_date                date NOT NULL,
  effect_date               date NOT NULL,                 -- avancements, défaut 1er janvier
  bonus_effect_date         date NOT NULL,                 -- primes, défaut 1er mars
  status                    campaign_status NOT NULL DEFAULT 'preparation',
  bonus_cap_pct             numeric(5,2) NOT NULL DEFAULT 8,   -- plafond (repère) de prime de performance
  min_years_since_adv       numeric(4,1) NOT NULL DEFAULT 2,   -- délai depuis le dernier avancement
  grid_id                   uuid REFERENCES salary_grid(id),
  version                   integer NOT NULL DEFAULT 1,
  created_by                uuid REFERENCES app_user(id),
  created_at                timestamptz NOT NULL DEFAULT now(),
  CHECK (open_date < transmit_date AND transmit_date < arbitration_date AND arbitration_date <= close_date)
);

CREATE TABLE envelope_definition (
  campaign_id  uuid NOT NULL REFERENCES campaign(id) ON DELETE CASCADE,
  key          envelope_key NOT NULL,
  label        text NOT NULL,
  mode         envelope_mode NOT NULL,
  pct          numeric(6,3) CHECK (pct >= 0),
  ratio        numeric(6,3) CHECK (ratio >= 0),
  PRIMARY KEY (campaign_id, key),
  CHECK ((key = 'nr' AND mode IN ('u', 'ratio')) OR (key <> 'nr' AND mode IN ('eur', 'pct')))
);

CREATE TABLE envelope_allocation (
  campaign_id  uuid NOT NULL,
  key          envelope_key NOT NULL,
  team_id      uuid NOT NULL REFERENCES team(id),
  amount       numeric(12,2) NOT NULL CHECK (amount >= 0),   -- unités NR ou euros
  PRIMARY KEY (campaign_id, key, team_id),
  FOREIGN KEY (campaign_id, key) REFERENCES envelope_definition(campaign_id, key) ON DELETE CASCADE
);

-- ---------- Mesures ----------
CREATE TABLE measure (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id             uuid NOT NULL REFERENCES campaign(id),
  employee_id             uuid NOT NULL REFERENCES employee(id),
  type                    measure_type NOT NULL,
  value                   integer NOT NULL CHECK (value >= 0),   -- gf : 0/1 ; nr : 0..5 ; € sinon
  effective_date          date NOT NULL,
  status                  measure_status NOT NULL DEFAULT 'brouillon',
  sent_value              integer,                                -- valeur au dernier envoi (NULL = jamais transmise)
  return_comment          text,
  rh_anomaly              text,
  rh_ok                   boolean NOT NULL DEFAULT false,
  override_justification  text CHECK (override_justification IS NULL OR length(override_justification) >= 10),
  override_by             uuid REFERENCES app_user(id),
  override_at             timestamptz,
  version                 integer NOT NULL DEFAULT 1,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, employee_id, type),                       -- RG-20
  CHECK (type <> 'nr' OR value BETWEEN 0 AND 5),
  CHECK (type <> 'gf' OR value IN (0, 1))
);
CREATE INDEX measure_campaign_status_idx ON measure (campaign_id, status);

-- Journal en ajout seul (remplace Measure.log)
CREATE TABLE measure_event (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  measure_id      uuid NOT NULL REFERENCES measure(id) ON DELETE CASCADE,
  at              timestamptz NOT NULL DEFAULT now(),
  actor_user_id   uuid REFERENCES app_user(id),
  actor_name      text NOT NULL,
  action          text NOT NULL,     -- « Proposition créée », « Transmise à la direction », « Validée »…
  before_display  text NOT NULL DEFAULT '',
  after_display   text NOT NULL DEFAULT '',
  justification   text NOT NULL DEFAULT '',
  before_state    jsonb,             -- état complet avant, pour l'annulation (RG-120 cible)
  after_state     jsonb
);
CREATE INDEX measure_event_measure_idx ON measure_event (measure_id, at);

CREATE TABLE employee_comment (
  employee_id     uuid NOT NULL REFERENCES employee(id) ON DELETE CASCADE,
  campaign_id     uuid NOT NULL REFERENCES campaign(id) ON DELETE CASCADE,   -- PV-18 : global aujourd'hui
  text            text NOT NULL,
  author_user_id  uuid REFERENCES app_user(id),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (employee_id, campaign_id)
);

-- ---------- Imports et audit ----------
CREATE TABLE hr_import (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name       text NOT NULL,
  file_ref        text,               -- clé dans le stockage de fichiers
  file_sha256     text,
  sheet           text,
  status          import_status NOT NULL DEFAULT 'analyse',
  employee_count  integer NOT NULL DEFAULT 0,
  columns_found   integer NOT NULL DEFAULT 0,
  skipped         integer NOT NULL DEFAULT 0,
  problems        jsonb NOT NULL DEFAULT '[]',
  diff            jsonb,
  imported_by     uuid REFERENCES app_user(id),
  imported_at     timestamptz NOT NULL DEFAULT now(),
  applied_at      timestamptz
);
ALTER TABLE employee_hr_snapshot ADD CONSTRAINT snapshot_import_fk FOREIGN KEY (import_id) REFERENCES hr_import(id);
ALTER TABLE employee ADD CONSTRAINT employee_import_fk FOREIGN KEY (last_import_id) REFERENCES hr_import(id);

CREATE TABLE audit_log (
  id         bigserial PRIMARY KEY,
  at         timestamptz NOT NULL DEFAULT now(),
  actor_id   uuid REFERENCES app_user(id),
  action     text NOT NULL,          -- login, export, import, campaign.update, org.move…
  entity     text,
  entity_id  text,
  payload    jsonb
);
CREATE INDEX audit_log_at_idx ON audit_log (at);

-- ---------- Vues utiles ----------
-- Masse salariale par équipe (RG-62)
CREATE VIEW v_team_payroll AS
SELECT t.id AS team_id,
       count(e.*)                                        AS headcount,
       count(e.*) FILTER (WHERE NOT e.non_statutory)     AS statutory_headcount,
       coalesce(sum(e.fixed_salary), 0)                  AS payroll,
       coalesce(sum(e.fixed_salary) FILTER (WHERE e.non_statutory), 0) AS payroll_non_stat
FROM team t
LEFT JOIN employee e ON e.team_id = t.id AND e.active
GROUP BY t.id;
