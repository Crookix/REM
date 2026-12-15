# 05. Diagramme de classes

## 1. Objets métier actuels [Existant]

Transcription des interfaces de `src/domain/types.ts`. Les noms d'attributs sont ceux du code (abrégés) ; leur signification est donnée dans [08-modele-donnees.md](08-modele-donnees.md).

```mermaid
classDiagram
  direction LR

  class AppState {
    v : 4
    grid : Grid | null
    user : string
    cur : string
    camps : Campaign[]
    store : Record~campId, Measures~
    del : Delegation[]
    m : Measures
    com : Record~nni, string~
    imp? : ImportData
    org? : OrgOverrides
  }

  class Campaign {
    id : string
    nom : string
    annee : number
    ouv, trans, arb, clo : date
    effet, effetPrime : date
    statut : CampStatus
    plafond : number
    delai : number
    lib : Record~EnvKey, string~
    cfg : Record~EnvKey, EnvCfg~
  }

  class EnvCfg {
    mode : u | ratio | eur | pct
    ratio? : number
    pct? : number
    v : Record~teamId, number~
  }

  class Employee {
    nni : string
    nom : string
    poste : string
    team : string
    gf : number
    nr : number
    ns : boolean
    fixe : number
    last : number
    ech : number
    hist : HistEntry[]
    age?, ech0?, coeff?, masse?
    ancgf?, ancnr?
    mgrRaw?, unite?, dum?, sdum?, fsdum?
    m3e?, college?, sexe?
    rvid?, rvit?, rvim?, pvt?, pvm?
    com?, abs?
  }

  class Team {
    id : string
    nom : string
    grp : string
    mgr : string
  }

  class User {
    id : string
    nom : string
    role : Role
    team? : string
  }

  class Measure {
    t : MType
    nni : string
    val : number | boolean
    date : string
    st : MStatus
    sent? : number | boolean
    ret? : string
    rh? : string
    rhOk? : boolean
    ovr? : Override
    log : LogEntry[]
  }

  class LogEntry {
    d : string
    who : string
    a : string
    b : string
    af : string
    j? : string
  }

  class Override {
    by : string
    j : string
    d : string
  }

  class Delegation {
    team : string
    a : string
    t : saisie | lecture
    du : date
    au : date
    m : string
  }

  class ImportData {
    file : string
    sheet : string
    date : string
    emps : ImportedEmployee[]
    pb : string[]
    found : number
  }

  class OrgOverrides {
    mv? : Record~nni, teamId~
    tg? : Record~teamId, grp~
    tm? : Record~teamId, userId~
    mg? : Record~teamId, managerName~
  }

  class Grid {
    NR → 9 montants mensuels
  }

  AppState "1" *-- "*" Campaign : camps
  AppState "1" *-- "*" Measure : m (campagne courante) / store (autres)
  AppState "1" *-- "*" Delegation : del
  AppState "1" *-- "0..1" ImportData : imp
  AppState "1" *-- "0..1" OrgOverrides : org
  AppState "1" o-- "0..1" Grid : grid
  Campaign "1" *-- "5" EnvCfg : cfg
  Measure "1" *-- "*" LogEntry : log
  Measure "1" *-- "0..1" Override : ovr
  Measure "*" --> "1" Employee : nni
  Employee "*" --> "1" Team : team
  User "*" --> "0..1" Team : team (manager)
  Delegation "*" --> "1" Team : team
  Delegation "*" --> "1" User : a (délégataire)
  ImportData "1" *-- "*" Employee : emps (avant reconstruction)
```

Points remarquables :

- `Team.mgr` est un **nom**, pas une référence à un `User` ou à un `Employee`.
- Les mesures sont indexées par la chaîne `nni:type`, et rangées par campagne dans `store` (les campagnes non courantes) et `m` (la campagne courante).
- `Employee`, `Team`, `User` ne sont pas persistés : ils sont reconstruits à chaque chargement à partir de la démo ou de `ImportData`, puis des surcharges `OrgOverrides`.
- `com` (commentaires) et `del` (délégations) ne dépendent pas de la campagne.

## 2. Modèle métier cible [Proposé]

Le modèle cible normalise ces structures pour la base de données et ajoute l'identité issue de l'annuaire.

```mermaid
classDiagram
  direction TB

  class OrgUnit {
    +UUID id
    +str code
    +str label
    +str level  « unite | dum | sdum | fsdum | regroupement »
    +UUID parent_id
  }

  class Team {
    +UUID id
    +str name
    +str source_key
    +UUID group_id
    +UUID manager_employee_id
    +UUID parent_manager_user_id
  }

  class Employee {
    +UUID id
    +str nni
    +str full_name
    +str position
    +bool non_statutory
    +int gf
    +int nr
    +int echelon
    +Decimal fixed_salary
    +Decimal real_payroll
    +Decimal work_time_ratio
    +int last_advancement_year
    +Decimal seniority_gf
    +Decimal seniority_nr
    +int age
    +UUID team_id
    +bool active
  }

  class EmployeeHrSnapshot {
    +UUID employee_id
    +UUID import_id
    +str m3e
    +str college
    +str rvi_scheme
    +Decimal rvi_rate_prev
    +Decimal rvi_amount_prev
    +Decimal pvpa_rate_prev
    +Decimal pvpa_amount_prev
    +str absences
    +str hr_comment
    +str sex
  }

  class EmployeeHistory {
    +UUID employee_id
    +int year
    +str label
    +str kind « nr | gf | prime | autre »
  }

  class AppUser {
    +UUID id
    +str external_id « oid / sub annuaire »
    +str upn
    +str display_name
    +UUID employee_id
    +bool active
  }

  class RoleAssignment {
    +UUID user_id
    +Role role
    +UUID team_id
    +str source « annuaire | local »
  }

  class Delegation {
    +UUID id
    +UUID team_id
    +UUID delegate_user_id
    +DelegationKind kind
    +date valid_from
    +date valid_to
    +str reason
  }

  class Campaign {
    +UUID id
    +str code
    +str name
    +int year
    +date open_date
    +date transmit_date
    +date arbitration_date
    +date close_date
    +date effect_date
    +date bonus_effect_date
    +CampStatus status
    +Decimal bonus_cap_pct
    +Decimal min_years_since_adv
    +UUID grid_id
    +int version
    +open()
    +close()
  }

  class EnvelopeDefinition {
    +UUID campaign_id
    +EnvKey key
    +str label
    +str mode
    +Decimal pct
    +Decimal ratio
  }

  class EnvelopeAllocation {
    +UUID campaign_id
    +EnvKey key
    +UUID team_id
    +Decimal amount
  }

  class Measure {
    +UUID id
    +UUID campaign_id
    +UUID employee_id
    +MType type
    +Decimal value
    +date effective_date
    +MStatus status
    +Decimal sent_value
    +str return_comment
    +str rh_anomaly
    +bool rh_ok
    +str override_justification
    +UUID override_by
    +datetime override_at
    +int version
    +units() int
    +amount() Decimal
    +delta_full() Decimal
    +alerts() list~str~
    +is_modified_after_send() bool
    +transmit()
    +validate(justification)
    +send_back(comment)
    +flag_rh(text)
    +mark_rh_ok()
  }

  class MeasureEvent {
    +UUID id
    +UUID measure_id
    +datetime at
    +UUID actor_user_id
    +str actor_name
    +str action
    +str before
    +str after
    +str justification
  }

  class EmployeeComment {
    +UUID employee_id
    +UUID campaign_id
    +str text
    +UUID author_user_id
    +datetime updated_at
  }

  class SalaryGrid {
    +UUID id
    +str label
    +date valid_from
    +bool is_default
  }

  class SalaryGridRow {
    +UUID grid_id
    +int nr
    +int echelon
    +Decimal monthly_amount
  }

  class HrImport {
    +UUID id
    +str file_name
    +str sheet
    +datetime imported_at
    +UUID imported_by
    +int employee_count
    +list problems
    +str status « analysé | appliqué | rejeté »
  }

  class OrgOverride {
    +UUID id
    +str kind « mv | tg | tm | mg »
    +str target_key
    +str value
    +UUID author_user_id
  }

  class AuditLog {
    +UUID id
    +datetime at
    +UUID actor_user_id
    +str action
    +str entity
    +str entity_id
    +json payload
  }

  OrgUnit "0..1" <-- "*" OrgUnit : parent
  OrgUnit "1" <-- "*" Team : regroupement
  Team "1" <-- "*" Employee : équipe
  Employee "0..1" <-- "*" Team : manager
  Employee "1" *-- "*" EmployeeHistory
  Employee "1" *-- "*" EmployeeHrSnapshot
  HrImport "1" <-- "*" EmployeeHrSnapshot
  AppUser "0..1" --> "0..1" Employee : est
  AppUser "1" *-- "*" RoleAssignment
  RoleAssignment "*" --> "0..1" Team
  AppUser "1" <-- "*" Team : manager de managers
  Delegation "*" --> "1" Team
  Delegation "*" --> "1" AppUser : délégataire
  Campaign "1" *-- "5" EnvelopeDefinition
  Campaign "1" *-- "*" EnvelopeAllocation
  EnvelopeAllocation "*" --> "1" Team
  Campaign "*" --> "1" SalaryGrid
  SalaryGrid "1" *-- "*" SalaryGridRow
  Campaign "1" *-- "*" Measure
  Measure "*" --> "1" Employee
  Measure "1" *-- "*" MeasureEvent
  MeasureEvent "*" --> "1" AppUser : auteur
  Employee "1" *-- "*" EmployeeComment
  Campaign "1" *-- "*" EmployeeComment
```

### 2.1 Énumérations

```mermaid
classDiagram
  class Role {
    <<enumeration>>
    manager
    mdm
    rh
    dir
    coord
  }
  class MType {
    <<enumeration>>
    nr
    gf
    ai
    pp
    pe
  }
  class EnvKey {
    <<enumeration>>
    nr
    pp
    pe
    rc
    gl
  }
  class MStatus {
    <<enumeration>>
    brouillon
    transmise
    validee
    renvoyee
  }
  class CampStatus {
    <<enumeration>>
    preparation
    ouverte
    cloturee
  }
  class DelegationKind {
    <<enumeration>>
    saisie
    lecture
  }
```

### 2.2 Services (couche applicative cible)

```mermaid
classDiagram
  class GridService {
    +lvl(nr, k) int
    +monthly(nr, ech) Decimal
    +annual(nr, ech) int
    +ech_from_age(age) int
    +parse(text) Grid
  }
  class CalcService {
    +units(m)
    +amount(m)
    +delta_full(m)
    +year_frac(date, year)
    +new_situation(emp, measures)
    +alerts(m, emp, campaign)
    +employee_status(measures)
  }
  class ScopeService {
    +edit_team_ids(user, today)
    +read_team_ids(user, today)
    +can_edit(user, measure)
    +anonymous_peers(user)
  }
  class MeasureService {
    +set_value()
    +set_effective_date()
    +transmit()
    +validate()
    +send_back()
    +rh_ok()
    +rh_flag()
    +revert()
  }
  class EnvelopeService {
    +dotation(team, key)
    +totals(team_ids, key)
    +split_nr(total)
  }
  class CampaignService {
    +create()
    +update()
    +open()
    +close()
  }
  class OrgService {
    +move_employee()
    +set_group()
    +set_manager()
    +set_parent_manager()
    +add_delegation()
    +remove_delegation()
  }
  class ImportService {
    +analyse(file)
    +commit(import_id)
  }
  class ReportingService {
    +summary(mode)
    +export(kind)
    +announcement(nni)
    +assistant(question)
  }

  MeasureService --> CalcService
  MeasureService --> ScopeService
  EnvelopeService --> CalcService
  ReportingService --> CalcService
  ReportingService --> EnvelopeService
  ImportService --> GridService
  CalcService --> GridService
```
