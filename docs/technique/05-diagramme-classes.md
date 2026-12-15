# 05. Diagramme de classes

## 1. Modèle du frontend [Existant]

Source : `src/domain/types.ts`. Les noms sont ceux du code (abrégés). Le modèle est un arbre JSON (`AppState`) sauvegardé dans le `localStorage` ; les liens se font par identifiant (NNI, id d'équipe, id d'utilisateur), sans intégrité contrôlée.

```mermaid
classDiagram
  direction LR
  class AppState {
    +int v
    +Grid grid
    +string user
    +string cur
    +Campaign[] camps
    +Record~string,Measures~ store
    +Measures m
    +Delegation[] del
    +Record~string,string~ com
    +ImportData imp
    +OrgOverrides org
    +Record rev
    +Record ann
    +Exception[] exc
    +JournalParam[] jp
  }
  class Campaign {
    +string id
    +string nom
    +int annee
    +date ouv
    +date trans
    +date arb
    +date clo
    +date effet
    +date effetPrime
    +CampStatus statut
    +number snb
    +date snbEffet
    +int moisMasse
    +number jddDiv
    +Record rvi
    +Plage[] plages
    +Record~string,Regle~ regles
    +Jalon[] jalons
    +Alertes alertes
    +TauxDef tauxDef
    +Record~EnvKey,string~ lib
    +Record~EnvKey,EnvCfg~ cfg
    +Record supervisors
    +string director
    +Record~string,Review~ reviews
    +NrGroup[] nrGroups
    +int plafond
    +int delai
  }
  class Review {
    +string[] route
    +int step
    +string reason
    +History[] history
  }
  class NrGroup {
    +string group
    +string owner
    +int limit
    +string[] members
  }
  class EnvCfg {
    +string mode
    +number ratio
    +number pct
    +Record~string,number~ v
  }
  class Regle {
    +string date
    +string jour
    +bool saisie
    +bool env
    +string code
    +string jdd
  }
  class Plage {
    +string m3e
    +int min
    +int max
  }
  class Jalon {
    +string id
    +string lib
    +date date
  }
  class Measure {
    +MType t
    +string nni
    +number|bool val
    +date date
    +MStatus st
    +string mot
    +string pri
    +string plage
    +number|bool sent
    +string ret
    +string rh
    +bool rhOk
    +Override ovr
    +bool def
    +LogEntry[] log
  }
  class LogEntry {
    +string d
    +string who
    +string a
    +string b
    +string af
    +string j
  }
  class Exception {
    +string id
    +string nni
    +ExcKind k
    +MType t
    +any v
    +string motif
    +string by
    +string at
    +string c
  }
  class Delegation {
    +string team
    +string a
    +string t
    +date du
    +date au
    +string m
  }
  class Employee {
    +string nni
    +string nom
    +string poste
    +string team
    +int gf
    +int nr
    +bool ns
    +int fixe
    +int ech
    +date echNext
    +int age
    +number coeff
    +number masse
    +number ancgf
    +number ancnr
    +string m3e
    +string college
    +bool fj
    +string rvid
    +number msrvi
    +number mspv
    +HistEntry[] hist
  }
  class Team {
    +string id
    +string nom
    +string grp
    +string sdum
    +string service
    +string leaf
    +string pathCode
    +string parentCode
    +string mgr
  }
  class User {
    +string id
    +string nom
    +Role role
    +string team
    +bool admin
    +string perim
  }
  class ImportData {
    +string file
    +string sheet
    +string date
    +ImportedEmployee[] emps
    +string[] pb
    +int found
  }
  class OrgOverrides {
    +Record mv
    +Record tg
    +Record tm
    +Record mg
  }
  AppState "1" *-- "*" Campaign
  AppState "1" *-- "*" Measure : m et store
  AppState "1" *-- "*" Delegation
  AppState "1" *-- "*" Exception
  AppState "1" *-- "0..1" ImportData
  AppState "1" *-- "0..1" OrgOverrides
  Campaign "1" *-- "*" Review : par équipe
  Campaign "1" *-- "*" NrGroup : par DUM
  Campaign "1" *-- "6" EnvCfg
  Campaign "1" *-- "*" Regle : par type
  Campaign "1" *-- "*" Plage
  Campaign "1" *-- "*" Jalon
  Measure "1" *-- "*" LogEntry
  Measure "*" --> "1" Employee : nni
  Exception "*" --> "1" Employee : nni
  Employee "*" --> "1" Team : team
  Delegation "*" --> "1" Team : team
  Delegation "*" --> "1" User : a
  User "*" --> "0..1" Team : team
  Review "*" --> "*" User : route
  NrGroup "*" --> "1" User : owner
```

Énumérations :

| Type | Valeurs |
|---|---|
| `Role` | `manager`, `mdm`, `rh`, `dir` (Direction sans périmètre, CODIR avec une DUM), `lecteur` (vue sur un périmètre). Côté frontend, `admin` est un `rh` avec `User.admin`, et `saisie` un `manager` avec `User.perim` |
| `MType` | `nr`, `gf`, `ai`, `pp`, `pe`, `rs`, `jd` |
| `EnvKey` | `nr`, `pp`, `pe`, `rc`, `gl`, `rs` |
| `MStatus` | `brouillon`, `transmise`, `validee`, `renvoyee` |
| `CampStatus` | `preparation`, `ouverte`, `cloturee` |
| `ExcKind` | `fj`, `date`, `montant`, `env`, `jdd`, `exclu` |

Particularités à connaître :

- Les mesures de la campagne courante sont dans `S.m`, celles des autres campagnes dans `S.store[idCampagne]` ; la clé d'une mesure est `NNI:nature`.
- `Employee`, `Team` et `User` ne sont **pas** dans l'état : ils sont recalculés à chaque chargement à partir de l'import (`S.imp`) ou de la démo, puis corrigés par `S.org` (`applyImport`, `applyOrg`).
- Les utilisateurs du circuit sont des identifiants générés : `m1…` (managers), `pa` (Direction), `dum:<DUM>` (CODIR), `sdum:[DUM,SDUM]` (chefs de service).
- Le manager d'une équipe est un **nom** (`Team.mgr`), pas un NNI (PV-09).

## 2. Modèle du serveur Node [Existant]

```mermaid
classDiagram
  class Habilitation {
    +int id PK
    +string nni
    +string nom
    +RoleServeur role
    +string equipe
    +datetime maj_le
    +string maj_par
  }
  class Session {
    +string empreinte PK
    +string nni
    +string nom
    +string id_token
    +int expire
    +int cree_le
  }
  class ConnexionEnCours {
    +string etat PK
    +string verificateur
    +string nonce
    +int expire
  }
  class EntreeJournal {
    +int id PK
    +datetime quand
    +string nni
    +string action
    +string detail
  }
  Session "*" ..> "*" Habilitation : nni
  EntreeJournal "*" ..> "*" Habilitation : nni
```

`RoleServeur` : `admin`, `rh`, `dir`, `mdm`, `manager`, `saisie`, `lecteur`. Une personne peut avoir plusieurs lignes (unicité sur NNI + rôle + périmètre). Le rôle actif choisi est dans le cookie `rem_role` (identifiant de l'habilitation), pas en base.

Aucune clé étrangère : une session peut exister pour un NNI sans habilitation (la personne voit alors la page « accès pas encore ouvert »).

## 3. Modèle cible [Proposé]

Le modèle cible normalise l'état du navigateur, rattache tout à la campagne, identifie les personnes par NNI et sépare l'habilitation (droit d'accès) du salarié (donnée RH).

```mermaid
classDiagram
  direction TB
  class Utilisateur {
    +uuid id
    +string nni
    +string nom
    +string email
    +bool actif
  }
  class Habilitation {
    +uuid id
    +Role role
    +string perimetre_code
    +date debut
    +date fin
  }
  class Unite {
    +uuid id
    +string code
    +string libelle
  }
  class NoeudOrganisation {
    +uuid id
    +Niveau niveau
    +string code
    +string libelle
  }
  class Equipe {
    +uuid id
    +string code
    +string libelle
    +string niveau_feuille
  }
  class Salarie {
    +string nni
    +string nom
    +string poste
    +bool statutaire
    +int gf
    +int nr
    +int echelon
    +date prochain_echelon
    +decimal coefficient
    +int fixe_annuel
    +string m3e
    +string college
    +bool forfait_jours
    +string dispositif_rvi
    +int masse_rvi
    +int masse_pvpa
  }
  class Campagne {
    +uuid id
    +string nom
    +int annee
    +StatutCampagne statut
    +date ouverture
    +date transmission
    +date validation_finale
    +date cloture
    +date effet
    +date effet_prime
    +decimal snb
    +date snb_effet
    +int mois_masse
    +decimal jdd_diviseur
    +int version
  }
  class RegleMesure {
    +string cle
    +ModeDate mode_date
    +string jour
    +bool saisie
    +bool enveloppe
    +string code_export
    +string jdd
  }
  class Mesure {
    +uuid id
    +Nature nature
    +string type_mesure
    +decimal valeur
    +Priorite priorite
    +string plage_visee
    +date date_effet
    +StatutMesure statut
    +decimal valeur_transmise
    +string motif_renvoi
    +string anomalie_rh
    +bool plage_validee_rh
    +bool preremplie
    +int version
  }
  class Dossier {
    +uuid id
    +int etape
    +string motif_renvoi
    +bool verrouille
    +int version
  }
  class EtapeCircuit {
    +int rang
    +TypeEtape type
  }
  class Enveloppe {
    +Dispositif dispositif
    +ModeEnveloppe mode
    +decimal pct
    +string libelle
  }
  class DotationEquipe {
    +decimal montant
  }
  class AttributionNR {
    +int total
  }
  class ExceptionRH {
    +uuid id
    +Genre genre
    +Nature nature
    +string valeur
    +string motif
  }
  class Delegation {
    +TypeDelegation type
    +date du
    +date au
    +string motif
  }
  class ImportRH {
    +uuid id
    +string fichier
    +EtatImport etat
    +int lignes
  }
  class Audit {
    +bigint id
    +datetime quand
    +string action
    +string objet
    +json avant
    +json apres
  }
  Utilisateur "1" -- "*" Habilitation
  Unite "1" *-- "*" NoeudOrganisation
  NoeudOrganisation "0..1" <-- "*" NoeudOrganisation : parent
  NoeudOrganisation "1" *-- "*" Equipe
  Equipe "1" -- "*" Salarie
  Equipe "*" --> "0..1" Utilisateur : manager
  Campagne "1" *-- "*" RegleMesure
  Campagne "1" *-- "*" Enveloppe
  Enveloppe "1" *-- "*" DotationEquipe
  DotationEquipe "*" --> "1" Equipe
  Campagne "1" *-- "*" AttributionNR
  AttributionNR "*" --> "1" NoeudOrganisation : DUM
  AttributionNR "*" --> "1" Utilisateur : responsable
  Campagne "1" *-- "*" Dossier
  Dossier "*" --> "1" Equipe
  Dossier "1" *-- "1..3" EtapeCircuit
  EtapeCircuit "*" --> "1" Utilisateur : valideur
  Campagne "1" *-- "*" Mesure
  Mesure "*" --> "1" Salarie
  Campagne "1" *-- "*" ExceptionRH
  ExceptionRH "*" --> "1" Salarie
  Delegation "*" --> "1" Equipe
  Delegation "*" --> "1" Utilisateur : beneficiaire
  ImportRH "*" --> "1" Utilisateur : auteur
  Audit "*" --> "0..1" Utilisateur : auteur
```

Correspondance avec l'existant : `Campaign.reviews` → `Dossier` + `EtapeCircuit` ; `Campaign.nrGroups` → `AttributionNR` ; `Campaign.cfg` → `Enveloppe` + `DotationEquipe` ; `Campaign.regles` → `RegleMesure` ; `Measure.log`, `S.jp` et le journal SQLite → `Audit` ; `S.rev`, `S.ann`, `S.com` → tables par campagne et par salarié ; `Team` + hiérarchie importée → `NoeudOrganisation` + `Equipe`. Le détail des tables est dans [08-modele-donnees.md](08-modele-donnees.md).

## 4. Services du backend [Proposé]

```mermaid
classDiagram
  class ServiceCampagne {
    +creer()
    +modifier()
    +changer_statut()
    +regler_mesure()
    +preremplir()
  }
  class ServiceMesure {
    +enregistrer()
    +supprimer()
    +appliquer_date()
    +valider_plage()
    +signaler()
  }
  class ServiceDossier {
    +envoyer()
    +valider()
    +renvoyer()
    +circuit()
  }
  class ServiceEnveloppe {
    +totaux()
    +attribuer_nr()
    +repartir_nr()
    +prorata()
  }
  class ServiceCalcul {
    +surcout_annuel()
    +projection()
    +assiette_prime()
    +valeur_jdd()
    +plage()
  }
  class ServiceAutorisation {
    +equipes_visibles()
    +peut_modifier()
    +valideur_attendu()
  }
  class ServiceImport {
    +analyser()
    +appliquer()
  }
  class ServiceExport {
    +csv()
    +si_rh()
    +synthese()
  }
  ServiceMesure --> ServiceAutorisation
  ServiceMesure --> ServiceCalcul
  ServiceDossier --> ServiceAutorisation
  ServiceEnveloppe --> ServiceCalcul
  ServiceExport --> ServiceCalcul
  ServiceImport --> ServiceCalcul
```
