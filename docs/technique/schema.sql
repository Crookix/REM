-- Schéma cible REM pour PostgreSQL 16 [Proposé].
-- Point de départ pour la première migration Alembic : les règles RG-xx citées sont dans 02-regles-metier.md.
-- Aujourd'hui, les données de campagne sont dans le navigateur (localStorage) et le serveur Node n'a qu'une base
-- SQLite (habilitations, sessions, connexions en cours, journal) : voir 08-modele-donnees.md §1.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------- Types ----------
CREATE TYPE role_rem          AS ENUM ('admin', 'rh', 'dir', 'mdm', 'manager', 'saisie', 'lecteur');
CREATE TYPE statut_campagne   AS ENUM ('preparation', 'ouverte', 'cloturee');
CREATE TYPE nature_mesure     AS ENUM ('nr', 'gf', 'ai', 'pp', 'pe', 'jd', 'rs');
CREATE TYPE statut_mesure     AS ENUM ('brouillon', 'transmise', 'validee', 'renvoyee');
CREATE TYPE priorite_mesure   AS ENUM ('P1', 'P2', 'P3');
CREATE TYPE mode_date         AS ENUM ('imposee', 'mois', 'libre');
CREATE TYPE dispositif_env    AS ENUM ('nr', 'pp', 'pe', 'rc', 'gl', 'rs');
CREATE TYPE mode_enveloppe    AS ENUM ('pct', 'eur', 'u', 'ratio');
CREATE TYPE niveau_org        AS ENUM ('DUM', 'SDUM', 'FSDUM');
CREATE TYPE type_etape        AS ENUM ('n1', 'codir', 'direction');
CREATE TYPE genre_exception   AS ENUM ('jdd', 'exclu', 'fj', 'date', 'montant', 'env');
CREATE TYPE type_delegation   AS ENUM ('saisie', 'lecture');
CREATE TYPE etat_import       AS ENUM ('analyse', 'pret', 'applique', 'rejete');

-- ---------- Identité, habilitations, sessions (reprise de server/db.mjs) ----------
CREATE TABLE utilisateur (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nni         varchar(64) NOT NULL UNIQUE CHECK (nni ~ '^[A-Z0-9._-]{1,64}$'),
  nom         text,
  email       text,
  actif       boolean NOT NULL DEFAULT true,
  cree_le     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE habilitation (
  -- entier, comme aujourd'hui : il est dans l'URL /api/habilitations/{id} et le cookie rem_role
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  utilisateur_id   uuid NOT NULL REFERENCES utilisateur(id) ON DELETE CASCADE,
  role             role_rem NOT NULL,
  -- code FSDUM/SDUM/DUM de l'extraction ; NULL pour l'administrateur, les RH et la Direction
  perimetre_code   text,
  perimetre_libelle text,
  debut            date,
  fin              date,
  maj_le           timestamptz NOT NULL DEFAULT now(),
  maj_par          text,
  CHECK (role NOT IN ('manager', 'mdm', 'saisie', 'lecteur') OR perimetre_code IS NOT NULL),
  CHECK (role NOT IN ('admin', 'rh') OR perimetre_code IS NULL),
  CHECK (fin IS NULL OR debut IS NULL OR fin >= debut),
  -- rôles cumulables : une ligne par (personne, rôle, périmètre)
  UNIQUE NULLS NOT DISTINCT (utilisateur_id, role, perimetre_code)
);

CREATE TABLE session (
  empreinte          char(64) PRIMARY KEY,          -- SHA-256 du jeton du cookie rem_session
  utilisateur_id     uuid REFERENCES utilisateur(id) ON DELETE CASCADE,
  nni                varchar(64) NOT NULL,
  nom                text,
  id_token           text,
  expire             timestamptz NOT NULL,
  derniere_activite  timestamptz NOT NULL DEFAULT now(),
  cree_le            timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX session_expire ON session (expire);

CREATE TABLE connexion_en_cours (
  etat          text PRIMARY KEY,
  verificateur  text NOT NULL,
  nonce         text NOT NULL,
  expire        timestamptz NOT NULL
);

-- ---------- Organisation ----------
CREATE TABLE unite (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code     text NOT NULL UNIQUE,
  libelle  text NOT NULL
);

CREATE TABLE noeud_organisation (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unite_id   uuid NOT NULL REFERENCES unite(id),
  parent_id  uuid REFERENCES noeud_organisation(id),
  niveau     niveau_org NOT NULL,
  code       text NOT NULL,
  libelle    text NOT NULL,
  UNIQUE (unite_id, niveau, code)
);

CREATE TABLE equipe (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unite_id                uuid NOT NULL REFERENCES unite(id),
  noeud_id                uuid REFERENCES noeud_organisation(id),
  code                    text NOT NULL,
  libelle                 text NOT NULL,
  niveau_feuille          text NOT NULL DEFAULT 'Équipe' CHECK (niveau_feuille IN ('Équipe', 'FSDUM', 'SDUM', 'Direct')),
  -- RG-16 : regroupement modifiable par les RH
  regroupement            text,
  manager_utilisateur_id  uuid REFERENCES utilisateur(id),
  manager_nom             text,
  -- RG-91 : N+1 par défaut (rattachement de l'organisation)
  n1_utilisateur_id       uuid REFERENCES utilisateur(id),
  actif                   boolean NOT NULL DEFAULT true,
  UNIQUE (unite_id, code)
);

-- ---------- Imports et salariés ----------
CREATE TABLE import_rh (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unite_id     uuid REFERENCES unite(id),
  fichier      text NOT NULL,
  feuille      text,
  empreinte    char(64) NOT NULL,
  taille       bigint NOT NULL CHECK (taille > 0),
  etat         etat_import NOT NULL DEFAULT 'analyse',
  lignes       integer,
  anomalies    jsonb NOT NULL DEFAULT '[]',
  rapport      jsonb,
  par_id       uuid REFERENCES utilisateur(id),
  le           timestamptz NOT NULL DEFAULT now(),
  applique_le  timestamptz
);

CREATE TABLE salarie (
  nni                 varchar(64) PRIMARY KEY,
  unite_id            uuid NOT NULL REFERENCES unite(id),
  equipe_id           uuid REFERENCES equipe(id),
  nom                 text NOT NULL,
  poste               text,
  statutaire          boolean NOT NULL,
  gf                  smallint NOT NULL DEFAULT 0,
  nr                  smallint NOT NULL DEFAULT 0,
  echelon             smallint CHECK (echelon BETWEEN 4 AND 12),
  prochain_echelon    date,
  age                 smallint,
  coefficient         numeric(6,4) NOT NULL DEFAULT 1,
  masse               numeric(12,2),
  fixe_annuel         integer NOT NULL,
  anciennete_gf       numeric(5,2),
  anciennete_nr       numeric(5,2),
  dernier_avancement  smallint,
  m3e                 varchar(2),
  college             text,
  forfait_jours       boolean,
  dispositif_rvi      text,
  rvi_taux_a1         numeric(7,4),
  rvi_montant_a1      numeric(12,2),
  pvpa_taux_a1        numeric(7,4),
  pvpa_montant_a1     numeric(12,2),
  masse_rvi           numeric(12,2),
  masse_pvpa          numeric(12,2),
  mesure_a_attribuer  text,
  -- données sensibles : accès restreint, conservation à définir (PV-16)
  sexe                char(1) CHECK (sexe IN ('F', 'H')),
  absences            text,
  commentaire_rh      text,
  import_id           uuid REFERENCES import_rh(id),
  maj_le              timestamptz NOT NULL DEFAULT now(),
  CHECK (statutaire OR (gf = 0 AND nr = 0)),
  CHECK (NOT statutaire OR nr BETWEEN 60 AND 370)
);
CREATE INDEX salarie_equipe ON salarie (equipe_id);

CREATE TABLE historique_salarie (
  nni      varchar(64) NOT NULL REFERENCES salarie(nni) ON DELETE CASCADE,
  annee    smallint NOT NULL,
  libelle  text NOT NULL,
  PRIMARY KEY (nni, annee, libelle)
);

-- ---------- Barème ----------
CREATE TABLE grille (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  libelle  text NOT NULL,
  cree_le  timestamptz NOT NULL DEFAULT now(),
  cree_par uuid REFERENCES utilisateur(id)
);
CREATE TABLE grille_ligne (
  grille_id  uuid NOT NULL REFERENCES grille(id) ON DELETE CASCADE,
  nr         smallint NOT NULL CHECK (nr BETWEEN 60 AND 370),
  echelon    smallint NOT NULL CHECK (echelon BETWEEN 4 AND 12),
  mensuel    numeric(10,2) NOT NULL CHECK (mensuel > 0),
  PRIMARY KEY (grille_id, nr, echelon)
);

-- ---------- Campagne et paramétrage ----------
CREATE TABLE campagne (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unite_id             uuid NOT NULL REFERENCES unite(id),
  nom                  text NOT NULL,
  annee                smallint NOT NULL CHECK (annee BETWEEN 2020 AND 2100),
  statut               statut_campagne NOT NULL DEFAULT 'preparation',
  ouverture            date NOT NULL,
  transmission         date NOT NULL,
  validation_finale    date NOT NULL,
  cloture              date NOT NULL,
  effet                date NOT NULL,
  effet_prime          date NOT NULL,
  snb                  numeric(6,3) NOT NULL DEFAULT 0 CHECK (snb BETWEEN -20 AND 20),
  snb_effet            date,
  mois_masse           smallint NOT NULL DEFAULT 10 CHECK (mois_masse BETWEEN 1 AND 12),
  jdd_diviseur         numeric(5,2) NOT NULL DEFAULT 21.67 CHECK (jdd_diviseur BETWEEN 1 AND 31),
  alerte_sans_nr       numeric(3,1) NOT NULL DEFAULT 4 CHECK (alerte_sans_nr BETWEEN 0 AND 40),
  alerte_temps_gf      numeric(3,1) NOT NULL DEFAULT 6 CHECK (alerte_temps_gf BETWEEN 0 AND 40),
  taux_defaut_pp       numeric(5,2) CHECK (taux_defaut_pp BETWEEN 0 AND 100),
  taux_defaut_pe       numeric(5,2) CHECK (taux_defaut_pe BETWEEN 0 AND 100),
  pp_selon_dispositif  boolean NOT NULL DEFAULT false,
  grille_id            uuid REFERENCES grille(id),
  direction_id         uuid REFERENCES utilisateur(id),
  version              integer NOT NULL DEFAULT 1,
  UNIQUE (unite_id, annee),
  CHECK (ouverture < transmission AND transmission < validation_finale AND validation_finale <= cloture)
);

CREATE TABLE jalon (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campagne_id  uuid NOT NULL REFERENCES campagne(id) ON DELETE CASCADE,
  libelle      text NOT NULL CHECK (libelle <> ''),
  date         date NOT NULL
);

-- RG-22 : une ligne par type de mesure réglé (seules les règles différentes du défaut sont nécessaires)
CREATE TABLE regle_mesure (
  campagne_id  uuid NOT NULL REFERENCES campagne(id) ON DELETE CASCADE,
  cle          text NOT NULL CHECK (cle IN ('NR avt choix', 'NR mobilité', 'GF ADP', 'GF mobilité',
                                            'AI Reconnaissance', 'AI Professionnalisation', 'pp', 'pe', 'jd', 'rs')),
  mode_date    mode_date NOT NULL,
  jour         char(5) CHECK (jour ~ '^\d{2}-\d{2}$'),
  saisie       boolean NOT NULL,
  enveloppe    boolean NOT NULL,
  code_export  text NOT NULL DEFAULT '',
  jdd          text CHECK (jdd IN ('hf', 'tous')),
  PRIMARY KEY (campagne_id, cle)
);

CREATE TABLE plage_m3e (
  campagne_id  uuid NOT NULL REFERENCES campagne(id) ON DELETE CASCADE,
  m3e          char(1) NOT NULL CHECK (m3e BETWEEN 'A' AND 'I'),
  gf_min       smallint NOT NULL CHECK (gf_min BETWEEN 1 AND 25),
  gf_max       smallint NOT NULL CHECK (gf_max BETWEEN 1 AND 25),
  PRIMARY KEY (campagne_id, m3e),
  CHECK (gf_min <= gf_max)
);

CREATE TABLE taux_rvi (
  campagne_id  uuid NOT NULL REFERENCES campagne(id) ON DELETE CASCADE,
  dispositif   text NOT NULL,
  taux         numeric(5,2) NOT NULL CHECK (taux BETWEEN 0 AND 30),
  PRIMARY KEY (campagne_id, dispositif)
);

-- ---------- Enveloppes ----------
CREATE TABLE enveloppe (
  campagne_id    uuid NOT NULL REFERENCES campagne(id) ON DELETE CASCADE,
  dispositif     dispositif_env NOT NULL,
  mode           mode_enveloppe NOT NULL,
  pct            numeric(6,3) CHECK (pct >= 0),
  ratio          numeric(6,3) CHECK (ratio >= 0),
  libelle        text NOT NULL,
  -- réserve CODIR de l'unité (dispositif rs), en NR (RG-42)
  montant_unite  numeric(12,2) CHECK (montant_unite >= 0),
  version        integer NOT NULL DEFAULT 1,
  PRIMARY KEY (campagne_id, dispositif),
  CHECK (dispositif <> 'nr' OR mode = 'u')
);

CREATE TABLE dotation_equipe (
  campagne_id  uuid NOT NULL,
  dispositif   dispositif_env NOT NULL,
  equipe_id    uuid NOT NULL REFERENCES equipe(id),
  montant      numeric(12,2) NOT NULL CHECK (montant >= 0),
  PRIMARY KEY (campagne_id, dispositif, equipe_id),
  FOREIGN KEY (campagne_id, dispositif) REFERENCES enveloppe(campagne_id, dispositif) ON DELETE CASCADE,
  CHECK (dispositif <> 'nr' OR montant = trunc(montant))
);

-- RG-82 à RG-84 : NR attribués à une direction et confiés à un membre du CODIR
CREATE TABLE attribution_nr (
  campagne_id     uuid NOT NULL REFERENCES campagne(id) ON DELETE CASCADE,
  dum_id          uuid NOT NULL REFERENCES noeud_organisation(id),
  responsable_id  uuid NOT NULL REFERENCES utilisateur(id),
  total           integer NOT NULL CHECK (total >= 0),
  -- équipes de la direction au moment de l'attribution : si elles changent, l'attribution n'est plus valable
  equipes         uuid[] NOT NULL,
  maj_le          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campagne_id, dum_id)
);

-- ---------- Circuit de validation ----------
-- RG-92 : N+1 propre à la campagne (remplace equipe.n1_utilisateur_id)
CREATE TABLE circuit_equipe (
  campagne_id        uuid NOT NULL REFERENCES campagne(id) ON DELETE CASCADE,
  equipe_id          uuid NOT NULL REFERENCES equipe(id),
  n1_utilisateur_id  uuid REFERENCES utilisateur(id),
  PRIMARY KEY (campagne_id, equipe_id)
);

CREATE TABLE dossier (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campagne_id   uuid NOT NULL REFERENCES campagne(id) ON DELETE CASCADE,
  equipe_id     uuid NOT NULL REFERENCES equipe(id),
  etape         smallint NOT NULL DEFAULT 0 CHECK (etape >= 0),
  motif_renvoi  text,
  version       integer NOT NULL DEFAULT 1,
  UNIQUE (campagne_id, equipe_id)
);

-- Circuit figé à l'envoi (RG-91, RG-93) : 1 à 3 étapes, sans doublon de valideur
CREATE TABLE dossier_etape (
  dossier_id   uuid NOT NULL REFERENCES dossier(id) ON DELETE CASCADE,
  rang         smallint NOT NULL CHECK (rang >= 0),
  type         type_etape NOT NULL,
  valideur_id  uuid NOT NULL REFERENCES utilisateur(id),
  PRIMARY KEY (dossier_id, rang),
  UNIQUE (dossier_id, valideur_id)
);

CREATE TABLE dossier_historique (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dossier_id  uuid NOT NULL REFERENCES dossier(id) ON DELETE CASCADE,
  quand       timestamptz NOT NULL DEFAULT now(),
  par_id      uuid REFERENCES utilisateur(id),
  par_nom     text NOT NULL,
  action      text NOT NULL
);

-- ---------- Mesures ----------
CREATE TABLE mesure (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campagne_id       uuid NOT NULL REFERENCES campagne(id) ON DELETE CASCADE,
  nni               varchar(64) NOT NULL REFERENCES salarie(nni),
  nature            nature_mesure NOT NULL,
  type_mesure       text CHECK (type_mesure IN ('NR avt choix', 'NR mobilité', 'GF ADP', 'GF mobilité',
                                                'AI Reconnaissance', 'AI Professionnalisation')),
  -- nr, rs : unités ; gf : 1 = oui ; ai, pp, pe : euros ; jd : jours (pas de 0,5)
  valeur            numeric(12,2) NOT NULL CHECK (valeur >= 0),
  priorite          priorite_mesure,
  plage_visee       char(1) CHECK (plage_visee BETWEEN 'A' AND 'I'),
  date_effet        date,
  statut            statut_mesure NOT NULL DEFAULT 'brouillon',
  valeur_transmise  numeric(12,2),
  motif_renvoi      text,
  anomalie_rh       text,
  plage_validee_rh  boolean NOT NULL DEFAULT false,
  outrepasse_par    text,
  outrepasse_motif  text,
  outrepasse_le     timestamptz,
  preremplie        boolean NOT NULL DEFAULT false,
  version           integer NOT NULL DEFAULT 1,
  cree_le           timestamptz NOT NULL DEFAULT now(),
  maj_le            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (campagne_id, nni, nature),
  CHECK (nature NOT IN ('nr', 'rs') OR valeur = trunc(valeur)),
  CHECK (nature <> 'gf' OR valeur IN (0, 1)),
  CHECK (nature <> 'jd' OR valeur * 2 = trunc(valeur * 2)),
  CHECK ((type_mesure IS NULL) = (nature NOT IN ('nr', 'gf', 'ai'))),
  CHECK (priorite IS NULL OR nature IN ('nr', 'gf', 'ai')),
  CHECK (plage_visee IS NULL OR nature = 'gf'),
  CHECK (nature <> 'rs' OR statut = 'validee'),
  CHECK (statut = 'brouillon' OR date_effet IS NOT NULL OR valeur = 0)
);
CREATE INDEX mesure_campagne_statut ON mesure (campagne_id, statut);
CREATE INDEX mesure_nni ON mesure (nni);

CREATE TABLE mesure_journal (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  mesure_id      uuid NOT NULL REFERENCES mesure(id) ON DELETE CASCADE,
  quand          timestamptz NOT NULL DEFAULT now(),
  par_id         uuid REFERENCES utilisateur(id),
  par_nom        text NOT NULL,
  action         text NOT NULL,
  avant          text NOT NULL DEFAULT '',
  apres          text NOT NULL DEFAULT '',
  justification  text
);
CREATE INDEX mesure_journal_mesure ON mesure_journal (mesure_id, quand);

-- ---------- Exceptions, délégations, suivi ----------
CREATE TABLE exception_rh (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nni          varchar(64) NOT NULL REFERENCES salarie(nni),
  -- NULL : permanente (toutes les campagnes)
  campagne_id  uuid REFERENCES campagne(id) ON DELETE CASCADE,
  genre        genre_exception NOT NULL,
  nature       nature_mesure,
  valeur       text,
  motif        text NOT NULL CHECK (btrim(motif) <> ''),
  par_id       uuid REFERENCES utilisateur(id),
  par_nom      text NOT NULL,
  le           timestamptz NOT NULL DEFAULT now(),
  CHECK ((nature IS NULL) = (genre IN ('jdd', 'exclu', 'fj')))
);
-- RG-54 : une seule exception du même genre sur la même mesure et la même portée
ALTER TABLE exception_rh ADD CONSTRAINT exception_unique
  UNIQUE NULLS NOT DISTINCT (nni, genre, nature, campagne_id);

CREATE TABLE delegation (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  equipe_id        uuid NOT NULL REFERENCES equipe(id),
  beneficiaire_id  uuid NOT NULL REFERENCES utilisateur(id),
  type             type_delegation NOT NULL,
  du               date,
  au               date,
  motif            text,
  cree_par         uuid REFERENCES utilisateur(id),
  cree_le          timestamptz NOT NULL DEFAULT now(),
  CHECK (au IS NULL OR du IS NULL OR au >= du)
);

-- S.rev, S.ann et S.com de l'existant, rattachés à la campagne (PV-18)
CREATE TABLE suivi_salarie (
  campagne_id  uuid NOT NULL REFERENCES campagne(id) ON DELETE CASCADE,
  nni          varchar(64) NOT NULL REFERENCES salarie(nni),
  -- RG-38 : none = sans mesure, ok = propositions validées par le manager ; NULL = à examiner
  examen       text CHECK (examen IN ('none', 'ok')),
  examine_le   timestamptz,
  annonce_le   timestamptz,
  commentaire  text,
  PRIMARY KEY (campagne_id, nni)
);

-- ---------- Traces ----------
CREATE TABLE historique_parametrage (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  campagne_id  uuid NOT NULL REFERENCES campagne(id) ON DELETE CASCADE,
  quand        timestamptz NOT NULL DEFAULT now(),
  par_nom      text NOT NULL,
  texte        text NOT NULL
);

CREATE TABLE audit (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quand        timestamptz NOT NULL DEFAULT now(),
  utilisateur_id uuid REFERENCES utilisateur(id),
  nni          varchar(64),
  action       text NOT NULL,
  objet_type   text,
  objet_id     text,
  avant        jsonb,
  apres        jsonb,
  adresse_ip   inet
);
CREATE INDEX audit_quand ON audit (quand DESC);
CREATE INDEX audit_objet ON audit (objet_type, objet_id);

-- ---------- Vue : dossiers en attente par valideur ----------
CREATE VIEW v_dossier_en_attente AS
SELECT d.campagne_id, d.equipe_id, d.id AS dossier_id, d.etape, e.valideur_id, e.type
FROM dossier d
JOIN dossier_etape e ON e.dossier_id = d.id AND e.rang = d.etape
WHERE d.motif_renvoi IS NULL;
