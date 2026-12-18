# 08. Modèle de données

## 1. Stockages actuels [Existant]

### 1.1 Navigateur : `localStorage`, clés selon le build

- `rem-demo-v1` : version standard / environnement de travail, éventuellement import RH.
- `rem-public-demo-v1` : build public `VITE_DEMO_PUBLIQUE=1`, scénario fictif séparé, sans migration depuis la version standard.
- `rem-habilitations-demo` : ancienne clé indépendante ; laissée intacte mais jamais relue. Les droits de simulation sont maintenant dans `habLocal` de l'état courant. Un import ou réimport confirmé invalide les droits simulés précédents et les reconstruit ; la remise à zéro les efface avec leur journal. Les habilitations serveur ne sont jamais concernées.

Ne pas confondre séparation des clés et isolation de sécurité des origines web : déployer le public sur une origine différente de l'entreprise. Aucun import RH en démo publique.

**Démo neuve (contrôle du 18/12/2026)** : 29 salariés fictifs dont 3 non statutaires, 4 équipes, 15 profils, campagne 2027 ouverte, 44 mesures (32 brouillons, 10 transmises, 2 validées), 3 commentaires, une délégation. Le jeu initial est fourni par `src/domain/demo.ts` et `seed()` dans `src/state/model.ts`. Les essais, imports et changements d'organisation restent dans ce navigateur ; les habilitations de démonstration partagent la clé de l’état courant. Une déconnexion ne remet pas les données à zéro. Le serveur ne contient aucun salarié, salaire, proposition ou campagne métier persistés par REM.

Tout l'état métier (`AppState`, version `v: 4`) est sérialisé en JSON à chaque action (`save()`). Au chargement (`load()`) :

- un état en version 2 ou 3 est monté en version 4 (grille remise à la grille par défaut) ; un état absent ou inconnu est remplacé par la démo (`seed()`) ;
- les anciennes corrections de forfait jours (`S.fj`) deviennent des exceptions RH ;
- les mesures restées `transmise` dans un dossier validé jusqu'au bout passent à `validee`.

| Clé | Contenu | Portée |
|---|---|---|
| `v` | Version du format (4) | – |
| `grid` | Grille importée (NR → 9 montants mensuels), `null` = grille IEG 2027 intégrée | Globale |
| `user` | Profil courant (identifiant) | – |
| `cur` | Campagne courante | – |
| `camps[]` | Campagnes : calendrier, statut, SNB, paramètres, règles, plages, taux de RVI, jalons, alertes, taux pré-remplis, libellés et enveloppes (`cfg`), circuit (`supervisors`, `director`, `reviews`), NR des directions (`nrGroups`) | Par campagne |
| `m` | Mesures de la campagne courante, clé `NNI:nature` | Campagne courante |
| `store` | Mesures des autres campagnes, par identifiant de campagne | Par campagne |
| `del[]` | Délégations | Globale |
| `com` | Commentaire du manager par NNI | Globale (PV-18) |
| `rev` | Examen du manager, par campagne puis NNI : `none:<date>` (sans mesure) ou `ok:<date>` (validé) ; une ancienne date seule vaut « sans mesure » | Par campagne |
| `ann` | Annonces faites, par campagne puis NNI (date) | Par campagne |
| `exc[]` | Exceptions RH (`c` = campagne, absente = permanente) | Mixte |
| `jp[]` | Historique du paramétrage (`c`, `at`, `by`, `txt`) | Par campagne |
| `habLocal` | Habilitations et journal simulés (optionnel), liés au jeu de données courant ; ne contient jamais les droits de connexion du serveur. | Globale |
| `imp` | Import RH : nom du fichier, feuille, date, **tous les salariés importés**, anomalies | Globale |
| `org` | Surcharges d'organisation : `mv` (NNI → équipe), `tg` (équipe → regroupement), `tm` (équipe → N+1), `mg` (équipe → nom du manager) | Globale |

Ordre de grandeur : quelques centaines de Ko pour 300 salariés ; la limite du `localStorage` (≈ 5 Mo) est atteinte vers 5 000 salariés avec leur historique. En cas d'échec d'écriture, l'application continue en mémoire sans prévenir (`save()`).

### 1.2 Serveur : SQLite `DATA_DIR/rem.sqlite`

Source : `server/db.mjs` (mode WAL, requêtes préparées).

| Table | Colonnes | Rôle |
|---|---|---|
| `habilitations` | `id` (PK), `nni`, `nom`, `role` (admin, rh, dir, mdm, manager, saisie, lecteur), `equipe` (libellé du périmètre), `maj_le`, `maj_par` ; index unique `habilitations_unique` (`nni`, `role`, `IFNULL(equipe,'')`) | Droits d'accès, cumulables : une ligne par rôle et périmètre |
| `sessions` | `empreinte` (PK, SHA-256 du jeton), `nni`, `nom`, `id_token`, `expire`, `cree_le` ; index sur `expire` | Sessions ouvertes |
| `connexions_en_cours` | `etat` (PK), `verificateur`, `nonce`, `expire` | Transactions OIDC (10 min) |
| `journal` | `id`, `quand`, `nni`, `action`, `detail` | Connexions et changements d'habilitation |

Pas de migration versionnée : le schéma est créé par `CREATE TABLE IF NOT EXISTS` au démarrage. Seule exception, `migrer()` recrée `habilitations` avec un `id` quand elle date de la première version (NNI clé primaire) en gardant les lignes. Le rôle actif n'est pas en base : il est dans le cookie `rem_role` (id de l'habilitation), revérifié à chaque requête.

## 2. Modèle cible [Proposé]

DDL complet : [schema.sql](schema.sql) (PostgreSQL 16, vérifié : 31 tables et une vue). Principes :

1. **Tout rattaché à la campagne** : paramètres, règles, plages, enveloppes, dossiers, mesures, suivi (examen, annonce, commentaire).
2. **Personnes identifiées par NNI** : utilisateurs (habilitations) et salariés ; le manager et le N+1 d'une équipe deviennent des clés étrangères vers `utilisateur` (au lieu d'un nom, PV-09).
3. **Organisation par code** : DUM, SDUM, FSDUM avec leurs codes de l'extraction (`noeud_organisation`), équipes rattachées à un nœud.
4. **Circuit figé à l'envoi** : `dossier_etape` garde les valideurs du dossier au moment de l'envoi, comme `review.route` aujourd'hui.
5. **Contraintes en base** pour les règles stables (bornes, unicités, cohérence nature / type / priorité) ; les règles qui dépendent du contexte (droits, circuit, enveloppes) restent dans les services.
6. **Traçabilité** : journal par mesure, historique du dossier, historique du paramétrage, audit général.
7. **Concurrence** : colonne `version` sur les objets modifiés par plusieurs personnes (verrou optimiste, `If-Match`).

### 2.1 Diagramme entité-association

```mermaid
erDiagram
  UTILISATEUR ||--o{ HABILITATION : a
  UTILISATEUR ||--o{ SESSION : ouvre
  UNITE ||--o{ NOEUD_ORGANISATION : contient
  NOEUD_ORGANISATION ||--o{ NOEUD_ORGANISATION : parent
  NOEUD_ORGANISATION ||--o{ EQUIPE : regroupe
  UNITE ||--o{ EQUIPE : contient
  EQUIPE ||--o{ SALARIE : affecte
  UTILISATEUR |o--o{ EQUIPE : manage
  SALARIE ||--o{ HISTORIQUE_SALARIE : a
  IMPORT_RH |o--o{ SALARIE : source
  UNITE ||--o{ CAMPAGNE : organise
  GRILLE ||--o{ GRILLE_LIGNE : contient
  GRILLE |o--o{ CAMPAGNE : bareme
  CAMPAGNE ||--o{ JALON : a
  CAMPAGNE ||--o{ REGLE_MESURE : regle
  CAMPAGNE ||--o{ PLAGE_M3E : definit
  CAMPAGNE ||--o{ TAUX_RVI : fixe
  CAMPAGNE ||--o{ ENVELOPPE : dote
  ENVELOPPE ||--o{ DOTATION_EQUIPE : repartit
  EQUIPE ||--o{ DOTATION_EQUIPE : recoit
  CAMPAGNE ||--o{ ATTRIBUTION_NR : attribue
  NOEUD_ORGANISATION ||--o{ ATTRIBUTION_NR : DUM
  UTILISATEUR ||--o{ ATTRIBUTION_NR : responsable
  CAMPAGNE ||--o{ CIRCUIT_EQUIPE : designe
  CAMPAGNE ||--o{ DOSSIER : suit
  EQUIPE ||--o{ DOSSIER : transmet
  DOSSIER ||--|{ DOSSIER_ETAPE : circuit
  UTILISATEUR ||--o{ DOSSIER_ETAPE : valide
  DOSSIER ||--o{ DOSSIER_HISTORIQUE : trace
  CAMPAGNE ||--o{ MESURE : contient
  SALARIE ||--o{ MESURE : beneficie
  MESURE ||--o{ MESURE_JOURNAL : trace
  SALARIE ||--o{ EXCEPTION_RH : deroge
  CAMPAGNE |o--o{ EXCEPTION_RH : portee
  EQUIPE ||--o{ DELEGATION : delegue
  UTILISATEUR ||--o{ DELEGATION : recoit
  CAMPAGNE ||--o{ SUIVI_SALARIE : suit
  SALARIE ||--o{ SUIVI_SALARIE : concerne
  CAMPAGNE ||--o{ HISTORIQUE_PARAMETRAGE : trace
  UTILISATEUR |o--o{ AUDIT : auteur
```

### 2.2 Tables

| Table | Rôle | Clé | Origine dans l'existant |
|---|---|---|---|
| `utilisateur` | Personne qui se connecte (NNI unique) | `id` | `habilitations.nni`, `User` |
| `habilitation` | Rôle et périmètre (code), avec dates ; plusieurs par personne | `id` (entier) | `habilitations` (SQLite) |
| `session`, `connexion_en_cours` | Sessions BFF et transactions OIDC | `empreinte`, `etat` | Tables SQLite homonymes |
| `unite` | Unité (entité de l'extraction) | `id` | `ENTITE` |
| `noeud_organisation` | DUM, SDUM, FSDUM avec code et parent | `id` | `Employee.dum/sdum/fsdum` et leurs codes |
| `equipe` | Équipe de saisie, manager et N+1 par défaut | `id` | `Team`, `S.org` |
| `salarie` | Données RH importées | `nni` | `Employee` |
| `historique_salarie` | Événements passés (année, libellé) | (`nni`, `annee`, `libelle`) | `Employee.hist` |
| `import_rh` | Trace d'un import et rapport | `id` | `S.imp` (sans les lignes) |
| `grille`, `grille_ligne` | Barème versionné, rattaché à la campagne | | `S.grid`, `IEG2027` |
| `campagne` | Calendrier, statut, SNB, paramètres, alertes, taux pré-remplis, Direction | `id` ; unique (`unite_id`, `annee`) | `Campaign` |
| `jalon`, `regle_mesure`, `plage_m3e`, `taux_rvi` | Paramétrage par campagne | | `jalons`, `regles`, `plages`, `rvi` |
| `enveloppe`, `dotation_equipe` | Mode, taux, libellé ; dotations par équipe ; réserve CODIR | | `cfg`, `lib` |
| `attribution_nr` | Total de NR d'une DUM, responsable, équipes à l'attribution | (`campagne_id`, `dum_id`) | `nrGroups` |
| `circuit_equipe` | N+1 propre à la campagne | (`campagne_id`, `equipe_id`) | `supervisors`, `org.tm` |
| `dossier`, `dossier_etape`, `dossier_historique` | Circuit de validation | | `reviews` |
| `mesure`, `mesure_journal` | Mesures et leur journal | `id` ; unique (`campagne_id`, `nni`, `nature`) | `S.m`, `S.store`, `Measure.log` |
| `exception_rh` | Exceptions, permanentes si `campagne_id` est nul | `id` ; unique (NNI, genre, nature, campagne) | `S.exc` |
| `delegation` | Délégations de saisie ou de lecture | `id` | `S.del` |
| `suivi_salarie` | Examiné, annoncé, commentaire, par campagne | (`campagne_id`, `nni`) | `S.rev`, `S.ann`, `S.com` |
| `historique_parametrage` | Changements de paramétrage | `id` | `S.jp` |
| `audit` | Toute action, avec avant/après | `id` | `journal` (SQLite) + nouveau |

### 2.3 Contraintes notables

| Contrainte | Règle |
|---|---|
| `campagne` : dates strictement ordonnées, année unique par unité, bornes du SNB, des mois couverts, du diviseur JDD et des seuils d'alerte | RG-01, RG-06, RG-77 |
| `mesure` : une par (campagne, NNI, nature) ; NR entiers ; GF 0 ou 1 ; JDD par demi-jour ; type seulement pour `nr`, `gf`, `ai` ; priorité seulement sur les avancements ; plage visée seulement pour `gf` ; `rs` toujours validé ; date obligatoire hors brouillon | RG-20, RG-21, RG-28, RG-41, RG-93 |
| `regle_mesure.cle` limitée aux dix clés connues | RG-22 |
| `exception_rh` : motif non vide ; nature absente pour `jdd`, `exclu`, `fj` ; une par genre, nature et portée | RG-53, RG-54 |
| `enveloppe` : NR toujours en mode `u` ; dotations NR entières | RG-82 |
| `dossier_etape` : un valideur une seule fois par dossier | RG-91 |
| `habilitation` : `manager`, `mdm`, `saisie` et `lecteur` ont un périmètre ; `admin`, `rh` sans ; `dir` avec (CODIR) ou sans (Direction) | `db.mjs` (`habiliter`) |
| `habilitation` : unique par (personne, rôle, périmètre) ; au moins un `admin` | `db.mjs`, `app.mjs` (`dernier_admin`) |
| `delegation`, `habilitation` : fin ≥ début | RG-18 |

### 2.4 Données calculées (non stockées)

Calculées par les services à la demande, comme aujourd'hui : fixe projeté, surcoûts, totaux d'enveloppes, statut du salarié, alertes, éligibilité JDD, forfait jours effectif, plage actuelle et visée, prorata NR, bilans et exports. Option : une vue matérialisée par campagne pour les totaux d'enveloppes si les temps de réponse l'exigent.

À la **clôture**, figer un instantané des résultats (mesures validées, coûts, enveloppes) pour qu'un changement ultérieur de grille ou de salarié ne modifie pas une campagne close (PV-20).

## 3. Volumétrie [À valider PV-15]

| Objet | Hypothèse par campagne |
|---|---|
| Salariés | 300 à 3 000 |
| Mesures | ≈ 2 par salarié (max 7) → 6 000 à 20 000 |
| Journal des mesures | ≈ 4 entrées par mesure → 25 000 à 80 000 |
| Dossiers | 1 par équipe → 20 à 200 |
| Audit | ≈ 100 000 lignes |

Un seul serveur PostgreSQL suffit largement ; index prévus sur (`campagne_id`, `statut`), `nni`, `equipe_id`.

## 4. Sécurité et conservation [À valider PV-16]

- Colonnes sensibles de `salarie` (`age`, `sexe`, `absences`, `commentaire_rh`) : accès restreint par rôle dans l'API ; ne pas importer `sexe` sans usage validé (les indicateurs d'égalité professionnelle de l'accueil l'utilisent aujourd'hui de façon agrégée).
- Fichiers d'extraction : chiffrés au repos, supprimés après application ou après un délai court.
- Durée de conservation des campagnes clôturées, des journaux et de l'audit : à fixer avec le DPO.
- Sauvegardes quotidiennes chiffrées ; restauration testée.

## 5. Reprise des données existantes [Proposé]

| Source | Reprise |
|---|---|
| SQLite `habilitations` | Script : une ligne → `habilitation` (un `utilisateur` par NNI distinct) ; le périmètre libellé est rapproché du code de l'extraction, les non-rapprochés sont listés aux RH |
| SQLite `journal` | Copié dans `audit` |
| SQLite `sessions`, `connexions_en_cours` | Non repris (reconnexion) |
| `localStorage` | Pas de reprise automatique : les données sont propres à chaque navigateur. Option : un export JSON depuis le navigateur des RH (`AppState`) importé une fois pour la campagne en cours, après accord des RH (PV-33) |
| Extraction RH | Nouvel import par l'API |
