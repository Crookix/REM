# 02. Règles métier

Ce catalogue reprend **toutes les règles de gestion présentes dans le code** [Existant], avec leur emplacement, pour qu'elles soient réimplémentées à l'identique en Python. Les écarts recommandés sont signalés **[Proposé]** et les doutes **[À valider]**.

Notation : `Y` = année de la campagne courante (`camp().annee`), `e` = salarié, `m` = mesure.

## 1. Grille IEG et salaires

| Id | Règle | Code |
|---|---|---|
| RG-01 | La grille donne, pour chaque NR (60 à 370 par pas de 5 dans la grille par défaut), 9 montants **mensuels bruts** correspondant aux échelons 4 à 12. Grille par défaut : IEG au 1er janvier 2027, 35 h, majoration résidentielle 25 %. | `grille.ts`, `ieg2027.json` |
| RG-02 | Salaire annuel = mensuel × **13**, arrondi à l'euro : `sal(nr, ech) = round(mens(nr, ech) × 13)`. | `grille.ts` `sal` |
| RG-03 | `mens(nr, ech)` : si le NR n'existe pas dans la grille, on prend le premier NR supérieur ou égal (à défaut le plus haut). L'échelon est borné à 4..12. | `grille.ts` `mens`, `lvl` |
| RG-04 | `lvl(nr, k)` : NR situé k crans plus haut (k > 0) ou plus bas (k < 0) dans la liste triée des NR de la grille, borné au premier et au dernier NR. Un NR absent est d'abord ramené au premier NR supérieur ou égal. | `grille.ts` `lvl` |
| RG-05 | Échelon estimé par l'âge (entrée supposée à 23 ans) : `4 + nombre de seuils franchis` parmi 6, 9,5, 13, 17, 21, 25, 30, 34 ans d'ancienneté. | `echFromAge` |
| RG-06 | Échelon d'un salarié importé : colonne « Echelon » bornée à 4..12 et arrondie, sinon RG-05 avec l'âge (40 ans par défaut). | `echOfImport` |
| RG-07 | Fixe annuel d'un statutaire : « Masse salariale annuelle réelle » de l'extraction si présente, sinon `round(sal(nr, ech) × coeff)` où `coeff` est le coefficient de temps de travail (1 par défaut). | `applyImport`, `refix` |
| RG-08 | Fixe d'un non statutaire : masse salariale réelle, sinon « Montant du salaire de base non statutaire ». | `parseSheet` |
| RG-09 | Après remplacement de la grille, le fixe de chaque statutaire **sans** masse réelle est recalculé (RG-07). | `refix`, `replaceGrid` |
| RG-10 | Une grille collée depuis Excel est acceptée ligne par ligne si la ligne contient au moins 10 cellules (séparateurs `;` ou tabulation), un NR > 0 en première cellule et 9 montants > 0 en dernières cellules. Les lignes d'en-tête contenant « NR » sont ignorées sans être comptées en erreur. | `parseGrid` |
| RG-11 | Coût moyen d'un NR dans l'unité (indicatif) : moyenne sur les statutaires de `sal(lvl(nr, 1), ech) − sal(nr, ech)`. | `nrCost` |

[À valider] La grille est **globale** (une seule pour toutes les campagnes). Une grille par campagne ou par date d'effet est proposée (PV-20).

## 2. Ancienneté et âge

| Id | Règle | Code |
|---|---|---|
| RG-12 | Âge : colonne « Âge » importée, sinon `2026 − année de naissance` (démo, 1985 par défaut). | `age` |
| RG-13 | Ancienneté dans le GF : valeur importée, sinon `2026,5 − année du dernier « Changement de GF »` de l'historique, sinon **valeur fictive** dérivée du NNI (démo). Nulle pour un non statutaire. | `ancGF` |
| RG-14 | Ancienneté dans le NR : valeur importée, sinon `2026,5 − année du dernier « +n NR » ou changement de GF`, sinon `min(ancienneté GF, 2,5)`. | `ancNR` |
| RG-15 | Lecture d'une ancienneté importée : nombre ≤ 60 = années, > 60 = mois, > 3000 = date Excel (écart au 31/12/2026), texte « X ans Y mois », ou date `jj/mm/aaaa`. | `xanc` |
| RG-16 | Classes d'ancienneté du filtre : moins de 3 ans, 3 à 6 ans, 6 ans et plus. | `ANC`, `ancK` |

[Proposé] Remplacer les années 2026 codées en dur par la date de référence de l'extraction ou de la campagne (PV-08). Supprimer l'ancienneté fictive en production : afficher « non renseignée ».

## 3. Types de mesure

| Type | Libellé par défaut | Valeur | Enveloppe | Code SI | Pérenne |
|---|---|---|---|---|---|
| `nr` | NR individuel | entier 0 à 5 (unités) | `nr` | AVNR | oui |
| `gf` | Changement de GF | booléen | `nr` (2 unités) | CHGF | oui |
| `ai` | Augmentation individuelle (non statutaires) | euros/an, entier ≥ 0 | `rc` | AIREC | oui |
| `pp` | Prime de performance (RVI après import) | euros, entier ≥ 0 | `pp` | PPERF | non |
| `pe` | Prime exceptionnelle (PVPA après import) | euros, entier ≥ 0 | `pe` | PEXC | non |

| Id | Règle | Code |
|---|---|---|
| RG-20 | Un salarié a **au plus une mesure par type et par campagne** (clé `nni:type`). | `S.m[nni + ':' + t]` |
| RG-21 | Un statutaire peut recevoir `nr`, `gf`, `pp`, `pe`. Un non statutaire reçoit `ai`, `pp`, `pe`. | `Saisie.tsx` `Row`, `RowNS` |
| RG-22 | Saisie `nr` : arrondi, borné à 0..5. Saisie `pp`, `pe`, `ai` : arrondi à l'euro, minimum 0. | `Saisie.tsx` |
| RG-23 | La prime de performance peut se saisir en **taux** : `montant = round(fixe × taux / 100)`. Le taux affiché vaut `montant / fixe × 100` (2 décimales). L'assiette est le fixe **avant** les mesures de la campagne. | `rate`, `PrimeCells` |
| RG-24 | Unités consommées : `nr` = valeur ; `gf` = 2 si coché, sinon 0 ; autres = 0. | `units` |
| RG-25 | Montant imputé sur l'enveloppe : unités pour `nr` et `gf`, euros pour les autres. | `amount` |

## 4. Situation après campagne et coûts

| Id | Règle | Code |
|---|---|---|
| RG-30 | Nouvelle situation d'un statutaire : `u = nr + (gf ? 2 : 0)`, nouveau GF = GF + 1 si `gf`, nouveau NR = `lvl(nr, u)`, nouveau fixe = `fixe + round((sal(nouveau NR, ech) − sal(NR, ech)) × coeff)`. L'échelon ne change pas. | `newSit` |
| RG-31 | Nouvelle situation d'un non statutaire : nouveau fixe = `fixe + round(ai)`. | `newSit` |
| RG-32 | Coût en année pleine d'une mesure pérenne (`deltaFull`) : `ai` → valeur ; `gf` → `round((sal(lvl(nr,2),ech) − sal(nr,ech)) × coeff)` ; `nr` → base = `lvl(nr, 2)` si un changement de GF est proposé, sinon `nr`, puis `round((sal(lvl(base, u), ech) − sal(base, ech)) × coeff)`. Primes : 0. | `deltaFull` |
| RG-33 | Part de l'année restant après la date d'effet : 1 si la date est avant le 1er janvier de `Y`, 0 si après le 31 décembre, sinon `(jours jusqu'au 31/12 + 1) / 365`. | `yearFrac` |
| RG-34 | Surcoût sur l'année = Σ `deltaFull × yearFrac(date d'effet)` des mesures pérennes. Surcoût en année pleine = Σ `deltaFull`. Primes = Σ montants. Bénéficiaires = salariés ayant au moins une mesure non nulle. Mode « Toutes les propositions » ou « Validées seulement ». | `bilanData` |

[À valider] RG-32 utilise le changement de GF **proposé** même en mode « validées seulement » (PV-27) ; les règles d'arrondi et de proratisation sont marquées « à confirmer » dans l'écran Paramétrage (PV-09). Le calcul sur 365 jours ignore les années bissextiles.

## 5. Statuts et cycle de vie d'une mesure

```mermaid
stateDiagram-v2
  [*] --> brouillon : saisie d'une valeur non nulle (manager ou direction)
  brouillon --> [*] : valeur remise à 0 (jamais transmise)
  brouillon --> transmise : transmission par le manager
  renvoyee --> transmise : nouvelle transmission
  transmise --> transmise : modification par le manager ou la direction
  transmise --> validee : validation par la direction<br/>(justification si alerte ouverte)
  transmise --> renvoyee : renvoi par la direction (commentaire)
  renvoyee --> renvoyee : correction par le manager
  validee --> [*]
```

| Id | Règle | Code |
|---|---|---|
| RG-40 | Création : la première saisie non nulle crée la mesure en `brouillon`, avec la date d'effet par défaut (RG-46) et une entrée de journal « Proposition créée ». Une saisie nulle sans mesure ne crée rien. | `setVal` |
| RG-41 | Remise à zéro : si la mesure est en `brouillon` et n'a jamais été transmise (`sent` absent), elle est **supprimée**. Sinon la valeur 0 est conservée. | `setVal` |
| RG-42 | Toute modification de valeur annule la justification de dérogation (`ovr`) et le contrôle RH conforme (`rhOk = false`). L'anomalie RH (`rh`) est conservée. | `setVal` |
| RG-43 | Modification par la **direction** : si la mesure est `transmise`, la valeur transmise (`sent`) est alignée sur la nouvelle valeur (la mesure n'apparaît pas « modifiée après envoi »). Journal : « Modifiée directement par la direction ». | `setVal` |
| RG-44 | Modification par le **manager** d'une mesure `transmise` : journal « Modifiée après transmission » avec l'ancienne valeur transmise et la nouvelle. La mesure reste `transmise` et devient « modifiée après envoi » (RG-52). | `setVal` |
| RG-45 | **Transmission** (manager) : toutes les mesures `brouillon` ou `renvoyee` des équipes où il a la saisie passent en `transmise` ; `sent = val` ; le commentaire de renvoi est effacé. Les mesures à valeur nulle sont supprimées. | `transmit` |
| RG-46 | Date d'effet par défaut : pour `nr`, la date de la mesure `gf` du salarié si elle existe ; pour **tous les autres types**, la date de la mesure `nr` si elle existe ; sinon `effetPrime` (1er mars) pour `pp` et `pe`, `effet` (1er janvier) pour les autres. [À valider] Une prime créée après un NR hérite donc de la date du NR (PV-19). | `setVal` |
| RG-47 | Changement de date d'effet : appliqué ensemble à `nr` et `gf` (statutaire) ou à `ai` (non statutaire), uniquement aux mesures non validées ; la date doit être dans l'année `Y`. Les primes n'ont pas de date modifiable dans l'interface. | `setDate`, `DateCell` |
| RG-48 | **Validation** (direction) : uniquement une mesure `transmise`. Si une alerte est ouverte (RG-55), une justification d'au moins **10 caractères** est obligatoire ; elle est conservée (`ovr` : auteur, texte, date). `sent = val`. Une mesure validée n'est plus modifiable par personne. | `validate`, `askValidate` |
| RG-49 | **Renvoi** (direction) : uniquement une mesure `transmise`, avec un commentaire d'au moins **5 caractères** ; statut `renvoyee`. | `sendBack`, `askSendBack` |
| RG-50 | **Contrôle RH conforme** (RH) : sur une mesure non validée, sans anomalie ni conformité déjà posée ; `rhOk = true`. | `rhOk`, `Actions` |
| RG-51 | **Anomalie RH** (RH) : sur une mesure non validée, texte d'au moins **5 caractères** ; `rh = texte`, `rhOk = false`, la dérogation éventuelle est retirée. L'anomalie devient une alerte (RG-55). | `rhFlag`, `askFlag` |
| RG-52 | « Modifiée après envoi » : mesure `transmise` dont `sent` est défini et différent de `val`. | `isMod` |
| RG-53 | Chaque action ajoute une entrée au journal de la mesure : date, auteur, action, avant, après, justification. | `logM` |

[À valider] Aucune règle ne permet de lever une anomalie RH (sinon par dérogation de la direction) ni de dé-valider une mesure (PV-10). Les RH peuvent agir sur des brouillons (PV-11).

### 5.1 Statut affiché d'un salarié

Calculé sur ses mesures à valeur non nulle, dans cet ordre (`stEmp`) :

1. aucune mesure : « Aucune mesure » ;
2. au moins une `renvoyee` : « Renvoyé » ;
3. au moins une modifiée après envoi : « Modifié après envoi » ;
4. au moins un `brouillon` : « Brouillon » ;
5. toutes `validee` : « Validé » ;
6. sinon « n sur N validées » ou « En arbitrage ».

## 6. Alertes RH

| Id | Règle | Code |
|---|---|---|
| RG-55 | Alertes d'une mesure (`alerts`) : (a) `nr` ou `gf` avec au moins une unité, alors que `Y − année du dernier avancement < délai` (2 ans par défaut) ; (b) `nr` ≥ 3 : « justification attendue » ; (c) `pp` dont le taux dépasse le **plafond** (8 % par défaut, 15 % après import) ; (d) anomalie signalée par les RH. | `alerts` |
| RG-56 | Une alerte est **ouverte** si elle existe et qu'aucune dérogation n'a été posée. | `alertOpen` |
| RG-57 | Une alerte **ne bloque jamais** la saisie ni la transmission. Elle impose une justification à la validation (RG-48). | `Param.tsx`, `askValidate` |

## 7. Enveloppes

| Id | Règle | Code |
|---|---|---|
| RG-60 | Cinq dispositifs : `nr` (unités), `pp`, `pe`, `rc`, `gl` (euros). `rc` n'est affiché que si le périmètre compte des non statutaires. | `ENVS`, `envKeys` |
| RG-61 | Dotation `nr` d'une équipe : mode `ratio` → `round(effectif statutaire × ratio)` ; mode `u` → valeur saisie par équipe. | `dotOf` |
| RG-62 | Dotation en euros (`pp`, `pe`, `rc`, `gl`) : mode `pct` → `round(masse × pct / 100 / 100) × 100` (arrondi à la centaine) ; mode `eur` → valeur saisie par équipe. Masse = somme des fixes de l'équipe, **non statutaires seuls** pour `rc`, tous les salariés pour les autres. | `dotOf`, `masse`, `masseNS` |
| RG-63 | Proposé et validé d'une enveloppe : somme des montants (RG-25) des mesures rattachées, toutes valeurs confondues pour « proposé » (y compris validées), mesures `validee` seulement pour « validé ». Une mesure n'est jamais comptée deux fois. | `env` |
| RG-64 | Enveloppe **globale** `gl` : proposé = Σ `deltaFull` (année pleine) des mesures `nr`, `gf`, `ai` non nulles ; validé = idem pour les mesures validées. | `env` |
| RG-65 | Un dépassement (proposé > dotation) est signalé, sans bloquer la transmission. | `Saisie.tsx` |
| RG-66 | Répartition d'un total de NR entre équipes au prorata de l'effectif statutaire, méthode des plus forts restes ; le mode passe à `u`. | `splitNR` |
| RG-67 | Une dotation saisie est bornée à 0 minimum. Les paramètres `pct` et `ratio` aussi. | `setEnvValue`, `setEnvParam` |
| RG-68 | Valeurs par défaut d'une nouvelle campagne : `nr` mode `u` (12, 10, 9 en démo), `pp` mode `eur`, `pe` 1,2 %, `rc` 2,5 %, `gl` 3 %. Après import : `nr` ratio 0,6, `pp` 8 %, `pe` 1 %, `rc` 2,5 %, `gl` 3 %. | `CAMP0`, `commitImport` |

## 8. Campagnes

| Id | Règle | Code |
|---|---|---|
| RG-70 | Statuts : `preparation` → `ouverte` → `cloturee`. Pas de retour arrière. Ouverture et clôture réservées aux RH et à la coordination ; la clôture demande une confirmation. | `setCampStatus`, `Campagnes.tsx` |
| RG-71 | Création : année entière entre 2020 et 2100, **unique** ; quatre dates obligatoires et ordonnées : ouverture < transmission < arbitrage ≤ clôture. Nom par défaut « Campagne AAAA ». Dates d'effet par défaut : 1er janvier (avancements) et 1er mars (primes) de l'année. Statut initial `preparation`. | `createCamp` |
| RG-72 | À la création, on peut **recopier** le paramétrage de la campagne courante (plafond, délai, libellés, enveloppes) ; sinon valeurs par défaut (plafond 8 %, délai 2 ans). | `createCamp` |
| RG-73 | Saisie possible uniquement si la campagne est `ouverte` (RG-80). Une campagne `cloturee` est en lecture seule, paramètres compris. | `canEdit`, `Param.tsx`, `EnvAdmin.tsx` |
| RG-74 | Les mesures sont rangées **par campagne**. Changer de campagne n'efface rien. | `switchCamp` |
| RG-75 | Paramètres modifiables : nom, année, dates, dates d'effet par défaut, plafond de prime, délai depuis le dernier avancement, libellés des 5 dispositifs (un libellé vide est refusé). | `setCampField`, `setCampLib` |

[À valider] Les dates du calendrier (transmission, arbitrage) sont **informatives** : aucune règle n'empêche de transmettre ou valider après échéance (PV-13).

## 9. Droits et périmètre

Les règles de droits sont détaillées dans [07-authentification.md](07-authentification.md). Résumé :

| Id | Règle | Code |
|---|---|---|
| RG-80 | Modifier une mesure : campagne ouverte, mesure non validée, et soit manager d'une équipe où il a la saisie (équipe propre ou délégation de saisie active), soit direction (toutes équipes). | `canEdit` |
| RG-81 | Périmètre visible : manager = ses équipes + délégations actives (saisie ou lecture) ; tous les autres profils = toutes les équipes. | `scopeTeams` |
| RG-82 | Délégation active si `du ≤ aujourd'hui ≤ au` (bornes facultatives). Fin avant début refusée. | `delAct`, `addDelegation` |
| RG-83 | Commentaire sur un salarié : seul un manager ayant la saisie sur son équipe peut l'écrire ; tous ceux qui voient la fiche le lisent. | `Fiche.tsx` |
| RG-84 | Dans le nuage GF/NR par âge de la fiche, manager et manager de managers voient des points **anonymes** ; les points couvrent toute l'unité. | `anonPts`, `Charts.tsx` |
| RG-85 | Une fiche hors périmètre ne s'ouvre pas, y compris par lien direct. L'assistant refuse de parler d'un salarié hors périmètre. | `route`, `Fiche`, `answer` |

## 10. Organisation

| Id | Règle | Code |
|---|---|---|
| RG-90 | Après import, une équipe = une FSDUM (à défaut SDUM, DUM, manager, ou « Sans équipe »). Regroupement = SDUM ou DUM au-dessus le plus fréquent. Manager = « Manager-NNI » le plus fréquent de l'équipe, mis en forme « Prénom Nom ». Nom de l'équipe en casse normale. | `applyImport` |
| RG-91 | Un profil manager est créé pour chaque équipe importée ; les profils non managers de la démo sont conservés. | `applyImport` |
| RG-92 | Les RH et la coordination peuvent changer l'équipe d'un salarié, le regroupement d'une équipe, le manager d'une équipe (choisi parmi ses salariés) et le rattachement d'une équipe à un manager de managers. Ces surcharges sont réappliquées après chaque import. | `orgSet`, `applyOrg` |
| RG-93 | Nom de l'entité : libellé d'unité du premier salarié importé. | `applyImport` |

[À valider] Le rattachement équipe → manager de managers (`tm`) est enregistré mais **n'a aucun effet** sur le périmètre : un manager de managers voit toutes les équipes (PV-05). Le manager est identifié par son **nom** et non par son NNI (PV-06).

## 11. Import de l'extraction RH

| Id | Règle | Code |
|---|---|---|
| RG-100 | Formats acceptés : .xlsx, .xlsb. L'onglet retenu est celui qui produit le plus de salariés. | `analyseFile` |
| RG-101 | La ligne d'en-tête est cherchée dans les 15 premières lignes : elle contient « Nom-Prénom - NNI » ou « NNI ». Les en-têtes sont comparés sans accents, casse ni ponctuation. Colonnes reconnues : voir [08, §5](08-modele-donnees.md). | `parseSheet`, `XCOL` |
| RG-102 | Colonnes obligatoires : « Nom-Prénom - NNI », « GF », « NR ». Si l'une manque, l'import est refusé avec la liste. | `parseSheet` |
| RG-103 | NNI : motif lettre + 5 chiffres extrait de la cellule, en majuscules ; à défaut les 8 premiers caractères. Ligne sans NNI ignorée. | `parseSheet` |
| RG-104 | Doublon de NNI : la seconde ligne est ignorée et signalée. | `parseSheet` |
| RG-105 | Non statutaire : GF et NR vides **et** salaire de base non statutaire ou masse renseignés. Statutaire sans GF ou NR : ligne ignorée et signalée. NR absent de la grille : signalé, montant interpolé (RG-03). | `parseSheet` |
| RG-106 | Valeurs par défaut : année du dernier avancement 2020, coefficient de temps de travail 1. Nom : colonne « Nom - Prénom » sinon partie de « Nom-Prénom - NNI » avant le NNI, mis en forme. | `parseSheet` |
| RG-107 | Un import **remplace** tous les salariés et équipes, et **efface** toutes les mesures de toutes les campagnes, les commentaires et les surcharges d'organisation. Les libellés passent à « RVI » et « PVPA », le plafond à 15 % et les enveloppes aux valeurs de RG-68. | `commitImport` |
| RG-108 | Message d'erreur si le fichier est illisible (ex. étiquette de confidentialité). | `analyseFile` |

[Proposé] En cible, un import **ne doit pas** effacer les mesures d'une campagne en cours. Il faut un import incrémental par NNI, avec rapport des arrivées, départs et changements (PV-14).

## 12. Exports

Chaque export ne contient que les salariés du périmètre de l'utilisateur et les mesures à valeur non nulle, triées par NNI.

| Id | Export | Contenu | Code |
|---|---|---|---|
| RG-110 | **Excel consolidé** (CSV `;`) | Colonnes : NNI ; Nom ; Équipe ; Mesure ; Valeur (libellé) ; Date d'effet ; Statut ; Contrôle RH (Alerte, Alerte outrepassée, Conforme, À contrôler) ; Justification. Toutes les mesures. | `exportTxt('csv')` |
| RG-111 | **SI RH, Ariel ACR** | Mesures `nr` et `gf` **validées**, une ligne par salarié : NNI ; motif `REC` si changement de GF sinon `AVC` ; ancien GF ; ancien NR ; nouveau GF ; nouveau NR (`lvl(nr, Σ unités)`) ; date d'effet la plus ancienne. | `exportTxt('si')` |
| RG-112 | **SI RH, Ariel EVIC** | Mesures `pp` et `pe` validées : NNI ; 1er du mois d'effet ; dernier jour du mois ; date d'effet ; rubrique de paie (`34F` pour `pe` ; pour `pp` selon le dispositif de RVI : RPC 312, RPM 312, RPEM 92, PAC 460, PC2A 460, ICH 583, sinon 312) ; montant. | `exportTxt('si')` |
| RG-113 | **SI RH, FG Non Stat** | Mesures `ai` validées : NNI ; Nom ; motif `AI REC` ; salaire de base ETP = `round(fixe / coeff)` ; nouveau = `round((fixe + ai) / coeff)` ; date d'effet `jj/mm/aaaa`. | `exportTxt('si')` |
| RG-114 | **Bilan direction** (texte) | Nom de campagne et périmètre ; surcoûts sur l'année et en année pleine (dont validé) ; primes (dont validé) ; bénéficiaires ; pour `nr`, `pp`, `pe` : proposé, dotation, dépassement ; nombre de mesures à arbitrer. | `exportTxt('dir')` |
| RG-115 | **Annonce au salarié** (texte modifiable) | Mesures **validées** seulement, phrase par type ; nouveau fixe si mesure pérenne ; commentaire du manager ; nombre de mesures encore en arbitrage. | `Fiche.tsx` `annonce` |

[À valider] Les codes motif et rubriques sont marqués « à confirmer » dans l'écran Bilan (PV-17).

## 13. Divers

| Id | Règle | Code |
|---|---|---|
| RG-120 | Chaque modification peut être annulée par « Annuler » dans la notification : un seul niveau, sur l'état complet. | `snap`, `restoreUndo` |
| RG-121 | Le commentaire du manager est rattaché au **salarié** (pas à la campagne). | `S.com` |
| RG-122 | Historique de la fiche : reconstitution des GF, NR, échelon et fixe des 5 dernières années à partir de l'historique des avancements. | `hist5` |
| RG-123 | Assistant : réponses calculées localement selon des mots-clés (salarié nommé, enveloppe/reste/solde, modifications, synthèse/arbitrage, règles de calcul), toujours limitées au périmètre. | `Assistant.tsx` `answer` |

[Proposé] RG-120 devient, côté serveur, une **action inverse journalisée** (ex. « annuler la dernière modification de cette mesure ») plutôt qu'une restauration globale, qui écraserait le travail des autres utilisateurs. RG-121 : rattacher le commentaire à la campagne (PV-18).
