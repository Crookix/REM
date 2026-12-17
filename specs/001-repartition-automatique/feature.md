# Fonctionnalité : répartition automatique des NR et des primes depuis l'unité

**Dossier** : `specs/001-repartition-automatique`
**Créée le** : 17 décembre 2026
**Statut** : en cours (branche `claude/project-thread-1s1tkj`)
**Demande d'Adri (17 déc. 2026)** : « Je veux que la DRH puisse affecter un nombre de NR sur l'ensemble de l'unité, mettre un taux cible, et que cela fasse la répartition automatiquement jusqu'aux équipes, idem sur les primes. »

Ce fichier garde tout ce qui est décidé et fait pour cette fonctionnalité. Il est mis à jour à chaque étape.

## Diagnostic de l'existant (17 déc. 2026)

1. **Les PR 38 et 39 n'étaient plus dans main.** Le 17 déc. à 09:29 UTC (10 h 29 à Paris), main a été repoussée en force de `cbe7eaa` (PR 39) vers `9d823fc` (« comit local », un commit local du 16 déc.). Les PR 38 (tiroirs NR par direction) et 39 (primes réparties par le CODIR) ont disparu de main. Elles sont réintégrées dans la branche (merge `e2d1026`), avec les changements de « comit local » gardés là où ils se recouvrent.
2. **Même avec ces PR, rien n'était automatique.**
   - NR : la DRH saisissait une dotation direction par direction (`saveNR`). Sous la direction, le membre du CODIR saisissait chaque équipe ; le prorata des effectifs n'était qu'une suggestion à appliquer à la main.
   - Primes : en « % de la masse », chaque équipe avait bien sa part, mais il n'y avait ni total de l'unité ni moyen d'ajuster un niveau intermédiaire. Le CODIR ressaisissait sa direction équipe par équipe (`savePrimes`).
   - Aucun niveau intermédiaire (sous-direction, service) n'était pris en compte.

## Scénarios

### 1. La DRH fixe les NR de l'unité (P1)

La DRH saisit 40 NR pour l'unité. Chaque direction, sous-direction, service et équipe reçoit aussitôt sa part, au prorata des statutaires.

- **Étant donné** 40 NR pour l'unité, **alors** la somme des dotations des équipes vaut 40 et chaque équipe a sa part, à moins d'un NR près.
- **Étant donné** un taux cible de 50 % (NR rapportés aux statutaires), **alors** le total de l'unité est la moitié de l'effectif statutaire, arrondi.

### 2. La DRH fixe une prime par un taux ou un montant (P1)

- **Étant donné** un taux cible de 5 % sur la RVI, **alors** le total de l'unité vaut 5 % de la masse salariale, arrondi à 100 €, réparti au prorata de la masse.

### 3. Ajuster un niveau à la main (P1)

- **Étant donné** une direction figée à 3 NR, **alors** les autres directions se partagent le reste de l'unité.
- **Étant donné** une équipe figée à 0, **alors** sa part va aux autres équipes de sa direction, et la direction garde son total.
- **Étant donné** une valeur qui ferait dépasser le niveau au-dessus, **alors** elle est refusée.
- « ↺ » rend un nœud au prorata ; « Tout remettre au prorata » efface toutes les valeurs figées.

### 4. Le membre du CODIR ajuste sa direction (P2)

- Il voit seulement ses directions, sans le total de l'unité.
- Il peut figer une sous-direction, un service ou une équipe de sa direction, mais pas la part de la direction elle-même.

## Exigences

- **EF-01** : la DRH saisit pour chaque enveloppe (NR, RVI, PVPA, reconnaissance, enveloppe globale) un total de l'unité **ou** un taux cible ; l'un met l'autre à jour.
- **EF-02** : la répartition descend seule : unité › direction › sous-direction › service › équipe.
- **EF-03** : base du prorata : effectif statutaire pour les NR ; masse salariale pour les primes et l'enveloppe globale ; masse non statutaire pour la reconnaissance.
- **EF-04** : arrondis à 1 NR et à 100 € avec la méthode des plus forts restes ; la somme tombe juste.
- **EF-09** : chaque ligne (direction, sous-direction, service, équipe) a aussi un taux en %, saisissable : NR rapportés aux statutaires, ou part de la masse. Un nombre tiré d'un taux, à l'unité comme sur une ligne, est arrondi à l'entier du dessous (au pas de 100 € du dessous pour les euros). Une ligne saisie par un taux est figée comme une saisie en nombre.
- **EF-05** : une valeur saisie à la main est figée, à tout niveau ; le reste se recalcule.
- **EF-06** : un taux cible suit la base : après un nouvel import, le total se recalcule.
- **EF-07** : pas de textes explicatifs dans l'application.
- **EF-08** : la réserve CODIR (NR stratégiques) reste une dotation de l'unité, hors répartition.

## Décisions

| Date | Sujet | Décision | Par |
|---|---|---|---|
| 17 déc. | Base du prorata | Statutaires (NR), masse salariale (primes) | choix par défaut de Claude, à confirmer |
| 17 déc. | Arrondis | 1 NR, 100 €, plus forts restes ; le reste sous 100 € va au nœud le plus lourd | choix par défaut de Claude, à confirmer |
| 17 déc. | Taux sur les NR | Un taux sur chaque ligne aussi ; un NR tiré d'un taux est arrondi à l'entier du dessous (ex. 50 % de 26 statutaires = 13 NR ; 30 % de 17 = 5 NR). Adri : affiché simplement en % | **Adri** |
| 17 déc. | Taux sur les primes | Même arrondi vers le bas, au pas de 100 € | choix par défaut de Claude, à confirmer |
| 17 déc. | Saisie manuelle et recalcul | Une valeur saisie reste figée. Une direction garde sa part ; à l'intérieur, le reste va aux nœuds non figés | choix par défaut de Claude, à confirmer |
| 17 déc. | Rôle du CODIR | Il ajuste sous sa direction, dans son total ; il ne voit pas le total de l'unité | choix par défaut de Claude, à confirmer |
| 17 déc. | Sens du taux cible NR | Un taux en % (NR rapportés aux statutaires), lié au nombre de NR | **Adri** |
| 17 déc. | Données d'avant | Tant que la DRH n'a rien saisi pour une enveloppe, les dotations d'avant restent. À la première saisie, le total actuel devient le total de l'unité et tout passe au prorata | choix de Claude |
| 17 déc. | Écrans retirés | « Dotations NR par direction » (PR 38) et la répartition des primes par le CODIR (PR 39) sont remplacés par la répartition automatique | choix de Claude |

## Réalisation

### Données

- `Campaign.rep[enveloppe] = { total?, taux?, fix }` (`src/domain/types.ts`) : le total ou le taux cible de l'unité, et les valeurs figées par nœud.
- Clés des nœuds : celles de `hierarchy()` (`["DUM","COPM"]`, `["SDUM",…]`, `["Service",…]`), et `["team", id]` pour une équipe.
- Réimport : les valeurs figées d'une équipe suivent l'équipe ; celles d'une équipe disparue sont abandonnées. Un import neuf efface `rep`.
- Nouvelle campagne qui reprend le paramétrage : `rep` est copié.

### Calcul (`src/domain/repartition.ts`)

- `buildTree` construit l'arbre à partir du chemin de chaque équipe.
- `split` partage un montant entre des nœuds, par pas, avec les plus forts restes.
- `cascade` descend depuis l'unité. Il garde les valeurs figées et signale (`over`) les nœuds dont les valeurs figées en dessous dépassent la part.

### Application (`src/state/model.ts`)

- `repState(k)` : arbre, total, base et valeurs, en cache jusqu'au prochain `save()`.
- `dotOf(équipe, k)` lit la répartition quand elle existe.
- `setRepTotal`, `setRepTaux`, `setRepNode`, `resetRep`, `canRep` : saisies et droits.

### Écran (`src/views/admin/Repartition.tsx`)

- Paramètres > Enveloppes : une section par enveloppe, avec « Unité » et « Taux cible » (DRH seulement) et l'arbre repliable. Les colonnes sont : Périmètre, Statutaires ou Masse, Proposé, Dotation, Taux, Reste. Le taux d'une ligne se saisit comme la dotation (`setRepNodeTaux`, `fromTaux`, `tauxOf`).
- Une valeur figée a un liseré bleu et un bouton « ↺ ». Ce qui dépasse est en orange.
- Accueil du CODIR : « NR à répartir » compte ce qui n'est pas descendu jusqu'aux équipes de ses directions ; « en attente de la DRH » tant que la DRH n'a rien saisi.

### Tests

- `tests/repartition-auto.test.ts` : partage et arrondis, valeurs figées, total sous les valeurs figées, taux cible NR et primes, droits du CODIR.
- Retirés avec les écrans remplacés : `tests/repartition-nr.test.ts` et `tests/repartition-primes.test.ts`.

## Journal

- **17 déc. 2026** : diagnostic, réintégration des PR 38 et 39, questions posées à Adri, première version de la répartition automatique (NR, RVI, PVPA, reconnaissance, enveloppe globale).
- **17 déc. 2026** : Adri confirme le taux cible NR en NR pour 100 statutaires (déjà le fonctionnement de la PR 40).
- **17 déc. 2026** : Adri demande un taux aussi sur les NR, arrondi à l'entier du dessous. Total de l'unité tiré du taux cible arrondi vers le bas (et non plus au plus proche), colonne Taux saisissable sur chaque ligne. La somme des équipes reste égale au total de l'unité (les parts au prorata restent réparties par les plus forts restes).
- **17 déc. 2026** : Adri veut simplement « Taux (%) » plutôt que « NR pour 100 statutaires » : seul le libellé change, le calcul est le même.
