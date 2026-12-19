# 02. Règles métier

Toutes les règles ci-dessous sont **[Existant]** : elles sont codées dans `src/state/model.ts` (fonction citée entre parenthèses) et s'exécutent dans le navigateur. Le backend Python devra les reprendre à l'identique, sauf mention **[À valider]**. Les montants sont en euros bruts ; « annuel » veut dire 13 mensualités.

## 1. Campagne

| Id | Règle | Code |
|---|---|---|
| RG-01 | Une campagne a un nom, une année (2020 à 2100, **une seule campagne par année**), trois dates obligatoires (`ouv < trans < arb` : ouverture de la saisie, limite de transmission, validation finale) et une date indicative de clôture facultative (`arb ≤ clo` si renseignée), une date d'effet des avancements (`effet`, 1er janvier par défaut) et des primes (`effetPrime`, 1er mars par défaut). | `createCamp` |
| RG-02 | Une nouvelle campagne naît « en préparation », avec un SNB à 0 % et sa date d'effet au 1er janvier. Elle peut reprendre les libellés et les enveloppes de la campagne courante ; sinon elle repart des valeurs par défaut et la dotation NR en mode « par équipe » vide. | `createCamp` |
| RG-03 | Statuts : `preparation` → `ouverte` → `cloturee`. La clôture d’une campagne ouverte est réservée au profil RH (hors rôle administrateur), manuelle et journalisée. La confirmation présente les dossiers non finalisés et les mesures non validées ; elle ne vaut pas validation. Une transition depuis clôturée est réservée aux RH dans le modèle. Les autres transitions restent à préciser. | `setCampStatus` |
| RG-04 | Étape affichée : préparation ; saisie jusqu'à la date de transmission ; validation jusqu'à la date de validation finale ; annonces ensuite ; clôturée. La date indicative de clôture ne change jamais le statut ni la saisie. La saisie dépend du statut et des règles de jalons et de direction (RG-05a/b). | `phase` |
| RG-05 | Les RH peuvent ajouter des jalons au calendrier (nom et date obligatoires). | `addJalon`, `setJalon`, `removeJalon` |
| RG-05a | Un jalon, y compris l'une des trois dates obligatoires du calendrier (que les RH peuvent aussi renommer, sans pouvoir les retirer), peut porter une action : « Fermer la saisie » ou « Rouvrir la saisie ». La date indicative de clôture est exclue de ces actions, y compris si un ancien paramétrage en contenait une. L'action s'applique toute seule à partir du jour du jalon (compris), à toutes les directions. Le dernier jalon à action atteint l'emporte (à date égale, le dernier ajouté). Rien n'est fermé hors campagne `ouverte`. | `jalonActif`, `saisieDir`, `saisieFermee`, `setEtape`, `etapeLib` |
| RG-05b | Les RH peuvent forcer la saisie d'une direction (« Ouverte » ou « Fermée ») : ce réglage prime sur les jalons jusqu'à ce qu'ils la remettent « Selon le calendrier ». Un changement qui ouvre ou ferme la saisie dès aujourd'hui est confirmé. | `setSaisieDir`, `Campaign.saisieDir` |
| RG-06 | Les champs numériques sont bornés : mois couverts par l'extraction 1 à 12 (10 par défaut), jours pour valoriser un JDD 1 à 31 (21,67 par défaut), SNB −20 % à +20 % (trois décimales). | `setCampField` |
| RG-07 | Chaque changement de paramétrage est noté dans l'historique de la campagne (date, auteur, texte). | `trace`, `S.jp` |
| RG-08 | Les champs `plafond` et `delai` sont stockés et modifiables mais ne sont utilisés par aucune règle. **[À valider PV-30]** | `Campaign` |

## 2. Salariés, organisation et périmètres

| Id | Règle | Code |
|---|---|---|
| RG-10 | Un salarié est **statutaire** (GF et NR sur la grille IEG) ou **non statutaire** (`ns`, hors grille, GF = NR = 0). | `Employee.ns` |
| RG-11 | Fixe annuel : masse salariale réelle de l'extraction si présente, sinon `salaire(NR, échelon) × coefficient`. Recalculé quand la grille change. | `applyImport`, `refix` |
| RG-12 | Échelon : celui de l'extraction borné entre 4 et 12, sinon estimé à partir de l'âge. | `echOfImport`, `echFromAge` |
| RG-13 | Ancienneté dans le GF et dans le NR : colonnes de l'extraction, sinon déduites de l'historique, sinon estimées. Les calculs se font par rapport à l'année des données `ANNEE_DONNEES = 2026`. | `ancGF`, `ancNR`, `calendar.ts` |
| RG-14 | Hiérarchie : DUM → SDUM → service (FSDUM) → équipe. L'équipe est construite à l'import à partir du libellé d'équipe, sinon de la FSDUM, de la SDUM ou de la DUM ; les salariés d'une SDUM qui a aussi des sous-équipes forment une équipe « Rattachement direct ». | `applyImport`, `hierarchy` |
| RG-15 | Le manager d'une équipe est le nom le plus fréquent de la colonne Manager de ses salariés (« Manager à préciser » sinon). | `applyImport` |
| RG-16 | Les RH peuvent déplacer un salarié, changer le regroupement d'une équipe, son N+1 (`tm`) ou son manager. Déplacer un salarié est **refusé** tant que son équipe d'origine ou d'arrivée a un dossier en cours de validation dans une campagne non clôturée. | `orgSet`, `applyOrg` |
| RG-17 | Périmètre visible : un manager voit ses équipes, celles de son périmètre de saisie (`saisie`), celles qu'il a en délégation de saisie et celles en délégation de lecture. Un profil « Vue sur un périmètre » (`lecteur`) voit les équipes de son périmètre, en lecture seule. Une équipe est dans un périmètre si son identifiant, son nom, son service, sa SDUM ou sa direction porte ce libellé (sans casse). Un chef de service (`mdm`) ou un membre du CODIR voit les équipes dont le circuit de validation passe par lui. La Direction et les RH (administrateur compris) voient tout. | `allowedTeams`, `myTeams`, `dansPerimetre` |
| RG-18 | Une délégation (équipe, bénéficiaire, saisie ou lecture, du, au, motif) n'est active qu'entre ses dates, comparées à la date du jour. La date de fin ne peut pas précéder la date de début. Seul un manager en bénéficie. | `delAct`, `addDelegation` |
| RG-145 | La Direction, le responsable d'une direction (CODIR) et le chef de service (N+1) se choisissent parmi **tous les salariés du fichier**, par leur nom ou leur NNI, qu'ils managent une équipe ou non (Organigramme › Modifier, Paramètres › CODIR). Un même salarié ne peut pas être à la fois Direction et responsable d'une direction. Avant toute désignation, un poste importé sans titulaire est « à affecter » : son profil provisoire porte le nom de l'unité et n'est montré dans la liste des profils de simulation que tant qu'il tient un rôle. Dans la simulation, une habilitation Direction ou Manager sur un service, ajoutée ou retirée dans Droits, met l'organigramme à jour. | `setDirector`, `setDumOwner`, `setSupervisor`, `personne`, `syncDirection`, `syncChef` |
| RG-146 | Onglet facultatif « Organisation » du fichier RH : colonnes « Périmètre » et « NNI », « Nom » facultatif (obligatoire si le NNI n'est pas dans le fichier). Le niveau du périmètre donne le rôle : « Unité », « Direction » ou le libellé/code de l'unité → Direction ; libellé ou code DUM → responsable de direction ; libellé ou code SDUM/FSDUM → chef de service de ses équipes. Les lignes illisibles ou introuvables sont ignorées et signalées après l'import. Sans cet onglet, rien ne change. | `parseOrgSheet`, `appliquerOrganisation` |
| RG-147 | Onglet facultatif des managers du fichier RH (« NNI », « Nom », « Prénom », « Emploi (libellé) », DUM, SDUM, FSDUM) : le rôle se déduit de l'emploi et du rattachement. Emploi contenant « adjoint » : ignoré. « Chef de service » : chef du service de rattachement ; un rattachement « U-… » (unité du chef) désigne le service de la même direction dont le libellé lui ressemble le plus (abréviations admises), rien en cas d'égalité. « Responsable d'équipe » ou « d'entité » avec un FSDUM : manager de cette équipe. Sans FSDUM, rattaché à un état-major (« D-… » ou « ETAT-MAJOR … ») : Direction si la DUM est « DIRECTION », sinon responsable de sa direction. Les autres lignes sont signalées après l'import, à affecter dans l'organigramme. La direction d'état-major de l'unité affiche la Direction. Les prénoms composés (« JEAN-BAPTISTE ») ne sont plus inversés. | `parseManagerSheet`, `appliquerManagers`, `sectionDe`, `pretty` |
| RG-148 | La RVI se détaille par dispositif (RPC, RPEM…), éléments de la RVI : dans le suivi des enveloppes (un tableau par dispositif sous celui de la RVI, lignes sans salarié du dispositif masquées), dans les bandeaux d'enveloppes (une case par dispositif après la RVI) et dans le tableau de bord. Dotation d'un dispositif : masse RVI de ses salariés × taux du dispositif (RG-74) ; proposé et validé : les RVI de ses salariés (dispositif du profil, à défaut de l'extraction). Une RVI d'un salarié sans dispositif est comptée à part (« Sans dispositif »). Les mesures de RVI sont nommées par le dispositif du salarié (fiche, journal, propositions, annonce). | `rviParts`, `libMesure`, `EnvStrip`, `Enveloppes` |
| RG-149 | La dotation RVI n'est plus saisie ni répartie : c'est la somme des primes (RPC, RPEM…). Pour chaque équipe et chaque dispositif, masse RVI des salariés du dispositif × taux individuel du salarié (RG-156), à défaut taux de la prime réglé par les RH dans le catalogue des primes (Paramètres › Primes et profils), arrondie à l'euro ; la RVI d'un périmètre est la somme de ses équipes. La répartition automatique (RG-82, spec 001) et la répartition des primes par le CODIR ne portent plus sur la RVI. Paramètres › Répartition des enveloppes montre la RVI en lecture seule, prime par prime. Tant qu'aucun salarié n'a de dispositif, l'ancien réglage de l'enveloppe RVI s'applique. | `dotOf`, `dotRviDisp`, `REP_KEYS`, `PRIME_KEYS` |
| RG-150 | Répartition automatique des NR : à chaque niveau (unité › direction › sous-direction › service › équipe), chaque part est arrondie à l'entier du dessous ; ce qui ne tombe pas juste n'est pas redistribué. Il reste au niveau au-dessus (colonne « Reste ») et le total non distribué jusqu'aux équipes est affiché en haut : « Reste à distribuer : N NR ». Les RH le placent en saisissant une valeur à la main. Les enveloppes en euros gardent l'arrondi au plus fort reste (somme juste). | `cascade`, `split`, `repReste` |
| RG-151 | Une personne est identifiée par son **NNI** et n'a qu'**un profil**, quel que soit le nombre de ses périmètres. Responsable de plusieurs directions (Organigramme, Paramètres › CODIR, onglet « Organisation » ou des managers du fichier, Droits), elle a un seul profil CODIR (`dir:NNI`) qui porte toutes ses directions : circuit de validation, répartition des NR et des primes, tableau de bord. Les équipes qu'elle manage (NNI du manager lu dans « Manager-NNI », l'onglet des managers ou choisi dans l'organigramme) s'ajoutent à son périmètre : sur ces équipes, elle saisit, transmet et annonce comme un manager (« Mes propositions », menu Annonces) ; sur ses directions, elle valide. Elle ne choisit pas de rôle : elle choisit seulement les équipes affichées (sélecteur de périmètre). Son profil est sa fonction la plus élevée (Direction, puis CODIR, chef de service, manager) ; la liste des profils de simulation la montre une fois avec tous ses périmètres. Avec le serveur, ses habilitations de terrain (CODIR, chef de service, manager, saisie sur un périmètre) forment une seule connexion ; un choix de profil ne reste proposé que si elle cumule aussi RH, Direction ou Vue. Un profil connu par son seul nom (manager lu sans NNI dans l'extraction, ancien responsable de direction enregistré par son nom) prend le NNI du seul salarié du fichier qui porte ce nom ; deux salariés homonymes restent deux personnes. Une personne qui manage plusieurs équipes saisit pour toutes depuis son profil unique. | `nniProfil`, `profilsDe`, `profilPrincipal`, `myTeams`, `enSaisie`, `appliquerMoi`, `fusionnerCodir` |
| RG-152 | Codification DATA (17 positions, colonne « Codification DATA » ou « Code DATA » de l'extraction, gardée seulement si elle fait 17 caractères) : p3 donne le dispositif de RVI (2 RPEM, 3 RPM, 4 RPC, 5 PAC, 6 PC2A, 8 ICH ; N ou 1 : sans RVI), qui fait foi sur la colonne « Dispositif de RVI » ; p4 l'autonomie (0 aucune, 1 JDD, 2 PVPA), qui donne le forfait jours quand la colonne forfait est vide (avant le collège). À chaque import, un profil est pré-créé par combinaison dispositif × autonomie trouvée (« RPC + PVPA », « RPC + JDD », « RPEM », « Sans prime »…), règle « dispositif + autonomie du code », primes cochées en conséquence (prime du dispositif si elle est au catalogue, PVPA ou JDD). Un profil déjà présent avec la même règle n'est pas recréé : renommage, primes et corrections RH sont gardés au réimport. Trace dans l'historique. | `decodeData`, `creerProfilsData`, `rviEff`, `autonomieOf`, `forfaitBase` |
| RG-153 | Blocages du code DATA : salarié parti ou blanchi (p15) : aucune mesure ; non éligible aux mesures salariales (p2 = N) : ni NR, GF, augmentation individuelle ni RS ; primes neutralisées (p13) : ni RVI, PVPA ni JDD ; longue maladie O1 (p5-6) : ni RVI ni PVPA. Le manager ne peut plus saisir ces mesures ; une valeur déjà saisie peut seulement être retirée (message à la saisie) ; le pré-remplissage les ignore. Les RH voient les signalements du code (maternité, détachement, changement de dispositif, cadre ICH, thésard, hors population de référence) dans les motifs de la fiche et des listes. | `bloqueData`, `canEdit`, `setVal`, `signalementsData`, `motifsRH` |
| RG-154 | Colonnes de l'extraction lues en plus (spec 005, B11) : « Commentaire 2 » (affiché sous le commentaire 1 dans la fiche), « Taux Modulé de RVI A-1 » (fiche, s'il diffère du taux réel), « Taux individuel » (taux de RVI propre au salarié, affiché aux RH et utilisé dans la dotation RVI, RG-156), « Date de début DSN » et « Date de fin DSN » (période DSN, pour les faits générateurs EVIC à venir), « Date de CSP » (affichée aux RH). | `parseSheet`, `FicheRH`, `Commentaire` |
| RG-155 | Congé maternité ou adoption (code DATA, position 11) : quand la RVI proposée est sous le taux modulé de RVI de l'an dernier (à défaut le taux réel), ou la PVPA sous le taux PVPA de l'an dernier, REM avertit sans bloquer : message à la saisie, mention sous le champ (fiche et tableau), motif RH et rappel avant la transmission. Comme la mise en forme du fichier initial, rien ne s'affiche tant qu'aucun montant n'est proposé. | `baisseMaternite`, `libMaternite`, `saisirMontant`, `motifsRH`, `montantsAVerifier` |
| RG-156 | Dotation RVI d'un dispositif dans une équipe : somme, sur ses salariés, de la masse RVI projetée × le taux individuel lu dans l'extraction (« Taux individuel »), à défaut × le taux du dispositif réglé dans le catalogue des primes ; arrondie à l'euro. Comme le fichier initial (enveloppe de RVI individuelle = taux individuel × masse salariale RVI). Paramètres › Répartition des enveloppes affiche le taux effectif (dotation ÷ masse). Complète RG-149. | `tauxRviDot`, `dotRviDisp` |
| RG-157 | Intercomparaison du salaire fixe (fiche, comme le Zoom salarié de l'outil Excel) : salaire fixe annuel en équivalent temps plein, aujourd'hui et au 31 décembre (projection, mesures comprises), situé par rapport au 1er décile, 1er quartile, médiane, 3e quartile et 9e décile d'un échantillon de même clé : plage M3E (A à I, J sans plage ; macro-emploi ICH K à O pour un cadre ICH du code DATA dont l'emploi figure au référentiel) et tranche d'âge (case « Même tranche d'âge », sinon Z tout âge). Échantillon : table « Intercomparaison » EDF SA importée avec le fichier Paramètre (onglet Graphiques, repérée par ses en-têtes) ; sans table, salariés de l'unité ; dans la démonstration, table fictive. Rien n'est montré sous 10 salariés. | `interco`, `intercoCle`, `intercoPlage`, `positionInterco`, `lireParametres` |
| RG-19 | Dans le nuage GF/NR de l'accueil, le manager (y compris en saisie sur un périmètre), la vue sur un périmètre et le chef de service voient des points anonymes. | `anonPts` |

## 3. Mesures

### 3.1 Natures, types et règles

| Id | Règle | Code |
|---|---|---|
| RG-20 | Sept natures de mesure, une seule de chaque nature par salarié et par campagne (clé `NNI:nature`) : `nr` (unités NR), `gf` (oui/non, +1 GF et +2 NR), `ai` (€ par an, non statutaires), `pp` RVI (€), `pe` PVPA (€), `jd` JDD (jours, demi-journées possibles), `rs` NR stratégique (unités NR). | `TYPES`, `MTYPES` |
| RG-21 | `nr`, `gf` et `ai` ont un **type** repris de la colonne « Mesure à attribuer » : NR avt choix ou NR mobilité ; GF ADP ou GF mobilité ; AI Reconnaissance ou AI Professionnalisation. Le premier de la liste par défaut. | `MOTIFS`, `motOf`, `setMot` |
| RG-22 | Chaque type (et `pp`, `pe`, `jd`, `rs`) a une **règle** par campagne, réglée par les RH : mode de date (`imposee` avec un jour mm-jj, `mois` = toujours un 1er du mois, `libre`), date à saisir par le manager (`saisie`), compte ou non dans son enveloppe (`env`), code d'export (`code`), et pour `jd` qui peut en recevoir (`hf` : hors forfait jours, `tous`). Seules les valeurs différentes du défaut sont stockées. | `REGLES0`, `regleOf`, `setRegle` |
| RG-23 | Règles par défaut : NR avt choix (date libre, code AVC) ; NR mobilité (1er du mois, à saisir, AVC) ; GF ADP et GF mobilité (1er du mois, à saisir, REC) ; AI Reconnaissance (imposée au 01-01, AI REC) ; AI Professionnalisation (libre, AI PROF) ; `pp` (libre, sans code) ; `pe` (libre, 34F) ; `jd` (libre, compte dans l'enveloppe PVPA, JDD, hors forfait) ; `rs` (libre, AVC). | `REGLES0` |
| RG-24 | Changer une règle met à jour la date des mesures non validées de ce type (date imposée appliquée, ou ramenée au 1er du mois), sauf si une exception RH force la date. | `setRegle` |

### 3.2 Date d'effet et priorité

| Id | Règle | Code |
|---|---|---|
| RG-25 | Date d'une nouvelle mesure : date forcée par une exception RH ; sinon date imposée ; sinon vide si la règle demande une saisie ; sinon jour de la règle ou date de la campagne (`effetPrime` pour `pp`, `pe`, `jd` ; 1er janvier pour `ai` ; `effet` pour les autres), ramenée au 1er du mois si la règle l'exige. | `dateDefaut`, `regleDate` |
| RG-26 | Le manager ne peut pas changer une date imposée ou forcée. Une date saisie sur une règle « 1er du mois » est ramenée au 1er. Une date commune peut être appliquée à plusieurs natures d'un salarié en une fois. | `setDate`, `dateBloquee` |
| RG-27 | Changer le type d'une mesure réapplique la règle : date imposée, date vidée si elle est à saisir, date par défaut si elle manquait, ramenée au 1er du mois. | `setMot` |
| RG-28 | Les avancements (`nr`, `gf`, `ai`) portent une **priorité** P1, P2 ou P3. P2 et P3 sont indicatives : la mesure ne compte ni dans les enveloppes, ni dans les coûts, ni dans les exports (`inCamp`). | `setPri`, `needsPri`, `inCamp`, `vc` |

### 3.3 Saisie et droits sur une mesure

| Id | Règle | Code |
|---|---|---|
| RG-30 | On ne modifie une mesure que si la campagne est `ouverte`. Une mesure validée ne se modifie plus (sauf `rs`). | `canEdit` |
| RG-31 | Un **manager** modifie les mesures de ses équipes (et délégations de saisie) tant que le dossier de l'équipe n'est pas verrouillé et que la saisie de sa direction n'est pas fermée (RG-05a, RG-05b) ; sinon, seulement les mesures renvoyées. Un dossier renvoyé reste corrigeable même saisie fermée. Saisie fermée, il peut encore « Valider ma saisie ». | `canEdit`, `locked`, `saisieBloquee` |
| RG-32 | La personne qui a le dossier en main dans le circuit peut **ajuster une mesure transmise** avant de valider. La modification est journalisée « Modifiée pendant la validation du dossier » et la valeur transmise suit la nouvelle valeur. | `canEdit`, `setVal` |
| RG-33 | Les primes (RVI, PVPA) et les JDD ne se proposent que si le profil du salarié les coche (RG-143), sauf pour retirer une valeur existante. | `canEdit`, `setVal`, `primeOk` |
| RG-34 | Créer une mesure demande une valeur non nulle ; elle naît en `brouillon` avec sa date par défaut et une entrée de journal. Remettre à zéro un brouillon jamais transmis le supprime. | `setVal` |
| RG-35 | Modifier une valeur efface la décision « passer outre », le marqueur « pré-remplie » et la validation RH du changement de plage (`rhOk`). Si la mesure était transmise et que c'est le manager qui modifie, le journal note « Modifiée après transmission » (statut « Modifiée après envoi »). | `setVal`, `isMod` |
| RG-36 | Une mesure garde un journal : date, auteur, action, avant, après, justification. | `logM`, `Measure.log` |
| RG-37 | Le commentaire du manager sur un salarié ne se modifie plus quand le dossier de l'équipe est verrouillé. Il est rattaché au salarié, pas à la campagne **[À valider PV-18]**. | `setComment` |
| RG-38 | Le manager indique l'examen de chaque salarié (par campagne), uniquement campagne ouverte, sur ses équipes, dossier non verrouillé et saisie non fermée : « À examiner », « Sans mesure » (salarié sans proposition) ou « Validé » (propositions prêtes). Un salarié est examiné s'il a une proposition ou un examen. | `setRev`, `revMode`, `RevSelect.tsx` |

### 3.4 NR stratégiques (réserve CODIR)

| Id | Règle | Code |
|---|---|---|
| RG-40 | Les NR stratégiques (`rs`) ne sont **visibles et attribuables que par les RH et la Direction**, pas par les autres membres du CODIR ni par les managers. Ils ne concernent que les statutaires non exclus. | `canRes`, `visible`, `canEdit` |
| RG-41 | Un NR stratégique est **validé d'office** à sa création, hors circuit, et reste modifiable (ou supprimable en le remettant à 0) tant que la campagne est ouverte. Il n'entre pas dans le dossier de l'équipe. | `setVal`, `teamMeasures` |
| RG-42 | La réserve CODIR est une dotation unique de l'unité (`cfg.rs.v['*']`), consommée par tous les NR stratégiques qui comptent dans leur enveloppe. | `env('rs')` |

### 3.5 Statut d'une mesure et d'un salarié

```mermaid
stateDiagram-v2
  [*] --> brouillon : création (manager, ou pré-remplissage RH)
  [*] --> validee : NR stratégique (RH ou Direction)
  brouillon --> transmise : le manager valide sa saisie (dossier)
  transmise --> renvoyee : un valideur renvoie le dossier
  renvoyee --> transmise : le manager valide de nouveau sa saisie
  transmise --> validee : validation finale du dossier
  brouillon --> [*] : remise à zéro
```

| Id | Règle | Code |
|---|---|---|
| RG-45 | Statut du salarié, dans cet ordre : « Exclu de la campagne », « Sans mesure » (examiné), « À examiner », « Renvoyé », « En validation », « Modifié après envoi », « Brouillon », « Validé », sinon « n sur N validées ». | `stEmp` |
| RG-46 | Alertes sur une mesure : NR individuel de 3 ou plus (justification attendue) ; changement de GF qui change de plage M3E et n'est pas encore validé par les RH ; anomalie signalée par les RH. | `alerts` |

## 4. Profils de primes, forfait jours et JDD (spec 004)

Les exceptions RH (anciennes RG-50 à RG-57 : éligibilité forcée aux JDD, exclusion de la campagne, forfait, date, montant ou enveloppe forcés) sont supprimées le 18 déc. 2026 et effacées des données au chargement. Les profils les remplacent.

| Id | Règle | Code |
|---|---|---|
| RG-50 | Éligibilité aux JDD : le profil du salarié coche « JDD » (RG-143). | `jddOk`, `primeOk` |
| RG-51 | Forfait jours : colonne de l'extraction, sinon collège (les cadres sont au forfait), sinon (démo) GF ≥ 12 ou non statutaire. Plus de correction RH. | `forfait` |
| RG-52 | Valeur d'un JDD = fixe annuel ÷ 13 ÷ jours de la campagne (21,67 par défaut), arrondie à l'euro pour le total. | `jddJour`, `jddEur` |
| RG-140 | Une prime du catalogue a un nom, une enveloppe (RVI ou PVPA), un taux, un taux maximum et une rubrique de paie. Celles du fichier Paramètre viennent de l'import (spec 003) ; les RH et l'administrateur peuvent en créer et retirer celles qu'ils ont créées. | `addPrime`, `delPrime`, `setDisp` |
| RG-141 | Un profil a un nom, une règle (statut, collège, forfait jours, dispositif de RVI (code DATA, à défaut l'extraction ; « Sans RVI » possible), autonomie du code DATA ; critère vide = indifférent) et des primes cochées (catalogue et JDD). Seuls l'administrateur et les RH le gèrent, campagne non clôturée, avec trace dans l'historique. | `canProf`, `addProfil`, `setRegleProfil`, `togglePrime`, `moveProfil`, `delProfil` |
| RG-142 | Profil d'un salarié : la correction RH si elle existe (un profil ou « aucun »), sinon le premier profil, dans l'ordre de la liste, dont la règle correspond ; sinon aucun. Les corrections sont gardées au réimport pour les salariés retrouvés. Les profils fictifs de la démo partent au premier import ; les profils du code DATA sont pré-créés à l'import (RG-152). | `profilOf`, `setProfilEmp`, `commitImport` |
| RG-143 | Le manager ne propose que les primes du profil : RVI si le profil coche une prime de l'enveloppe RVI (son dispositif, qui fait foi sur celui de l'extraction), PVPA si une prime de l'enveloppe PVPA, JDD si « JDD ». Une prime déjà saisie hors profil est gardée, signalée aux RH, et ne peut plus qu'être retirée. Un salarié sans profil est signalé aux RH (accueil, fiche, liste). Les NR, GF et augmentations ne dépendent pas du profil. | `primeOk`, `canEdit`, `setVal`, `motifsRH`, `sansProfil` |
| RG-144 | La RVI s'impute sur l'enveloppe RVI, la PVPA sur l'enveloppe PVPA ; les JDD restent comptés en euros dans l'enveloppe PVPA. Le tableau de bord détaille la RVI par dispositif du profil. | `env`, `dash` |

## 5. Calculs

| Id | Règle | Code |
|---|---|---|
| RG-60 | Salaire annuel d'un statutaire : `mensuel(NR, échelon) × 13`, arrondi à l'euro, d'après le barème calculé à partir du référentiel (RG-133). Monter de k NR = avancer de k lignes dans le barème (NR 30 à 370). | `grille.ts` : `sal`, `lvl` ; `gridFromRef` |
| RG-61 | Unités NR d'une mesure : `nr` et `rs` = valeur ; `gf` = 2 si oui. | `units` |
| RG-62 | Surcoût annuel en année pleine : `ai` = montant ; `gf` = (salaire à NR+2 − salaire actuel) × coefficient ; `nr` = même calcul à partir du NR après GF éventuel ; `rs` = à partir du NR après GF et NR individuels. P2/P3 = 0. Arrondi à l'euro. | `deltaFull` |
| RG-63 | Proratisation : part de l'année restant après la date d'effet, au jour, sur 365 jours ; 1 si la date précède l'année, 0 si elle la dépasse. | `yearFrac` |
| RG-64 | Passage d'échelon : si la date du prochain échelon tombe dans l'année de la campagne (échelon < 12, statutaire). | `echPass` |
| RG-65 | Projection du fixe sur l'année : découpage aux dates d'effet (SNB, échelon, NR, GF, NR stratégique), fixe au 31 décembre et fixe versé sur l'année. Le SNB s'applique aux statutaires seulement, à partir de sa date d'effet. Option « validées seulement ». | `projection`, `masseProj` |
| RG-66 | Assiette des primes : RVI = « Masse salariale RVI » × 12 ÷ mois couverts ; PVPA = « Masse salariale PVPA » × 12 ÷ mois couverts ; à défaut, le fixe. Le taux affiché est montant ÷ assiette. | `primeBase`, `rate` |
| RG-67 | Prime de l'an dernier : montant et taux A-1 de l'extraction (un taux < 1 est lu comme une fraction), sinon l'historique. | `primeA1` |
| RG-68 | Coût moyen d'un NR dans l'unité : moyenne sur les statutaires de (salaire à NR+1 − salaire actuel). Sert à convertir la dotation NR en euros. | `nrCost` |

## 6. Plages M3E et taux de RVI

| Id | Règle | Code |
|---|---|---|
| RG-70 | Plages de GF par position M3E (A : 17-19, B : 15-17, C : 13-15, D : 11-13, E : 10-12, F : 9-11, G : 7-9, H : 3-7, I : 1-4), modifiables par campagne (GF 1 à 25). | `PLAGES0`, `setPlage` |
| RG-71 | Plage d'un salarié : sa position M3E si l'extraction la donne, sinon la plus basse qui contient son GF. Plage visée par un changement de GF : celle choisie par le manager quand le nouveau GF est à cheval, sinon la plage actuelle si elle le contient. | `plageOf`, `plageCible`, `setPlageCible` |
| RG-72 | Un changement de GF qui change de plage doit être **validé par les RH** (seul contrôle RH sur une mesure). Choisir une autre plage ou modifier la valeur annule cette validation. | `plageChg`, `rhOk`, `alerts` |
| RG-73 | Les RH peuvent signaler une anomalie sur une mesure non validée et non brouillon (texte libre). L'anomalie s'ajoute aux alertes de la mesure. Elle ne bloque pas la validation du dossier. | `rhFlag`, `Actions.tsx` |
| RG-74 | Taux d'enveloppe de RVI par dispositif : le taux réglementaire du catalogue des primes (fichier 2026 : RPC 8 %, RPM 6 %, RPEM 2,5 %, PAC 4 %, PC2A 5 %, ICH 10 % ; PVPA 1 %), modifiable dans Paramètres › Primes et profils. Le dispositif d'un salarié est celui de son profil (RG-143). | `rviTaux`, `setDisp`, `dispRVI` |

## 6 bis. Référentiel de l'année (fichier Paramètre, spec 003)

| Id | Règle | Code |
|---|---|---|
| RG-130 | Le référentiel d'une campagne contient : SNB de base et son année, coefficients par NR (30 à 370) et par échelon (1 à 12), NR mini et maxi par GF, plages M3E, taux réglementaire, taux maximum et rubrique de paie par dispositif (PVPA comprise), pas NR moyen, plafond bas salaire, tranches d'âge, unités → CSP, motifs d'anomalie, liens d'aide. Sans import ni modification : valeurs du fichier 2026. | `referentiel.ts`, `refC` |
| RG-131 | Seuls l'administrateur et les RH importent ou modifient le référentiel, campagne non clôturée. Contrôle dans le modèle. | `canRef`, `refSet` |
| RG-132 | L'import du fichier Paramètre remplace seulement les tableaux reconnus (repérés par leurs en-têtes), après confirmation d'un bilan. Il ne touche ni aux salariés ni aux mesures ; les montants sont recalculés. Le classeur entier peut être donné : l'onglet qui contient le plus de tableaux reconnus est lu. En cas d'échec, le message donne la cause (fichier vide ou d'un autre format, protégé, abîmé, illisible, ou onglets parcourus et en-têtes attendus) ; le bilan nomme les en-têtes attendus de chaque partie introuvable. Désactivé dans la démo publique. | `lireParametres`, `bilanParametres`, `commitParametres`, `formatRefuse`, `raisonIllisible` |
| RG-133 | Mensuel d'un statutaire = SNB × Coeff_NR ÷ 100 × Coeff_Ech × 1,25, puis × temps de travail × (1 + majoration de l'extraction) ÷ 1,25 si l'extraction donne une majoration. La revalorisation annuelle du SNB (RG-65) s'applique ensuite. Avec le SNB 550,24 le barème retrouve la grille IEG 2027 au centime. | `gridFromRef`, `kSal` |
| RG-134 | Une mesure NR, GF ou NR stratégique est refusée si le NR obtenu dépasse le NR maxi du GF obtenu (et le NR actuel), ou si un changement de GF laisse le NR sous le NR mini du nouveau GF. Un salarié déjà hors bornes n'est pas signalé. | `horsBornes`, `setVal` |
| RG-135 | Une prime RVI ou PVPA dont le taux dépasse le taux maximum du dispositif est refusée ; le plafond général reste appliqué, la limite la plus basse l'emporte. Le curseur s'arrête au taux maximum. | `tauxMax`, `verifMontant`, `curseurPrime` |
| RG-136 | Bas salaire : statutaire dont le salaire annuel calculé est sous le plafond saisi par les RH (0 = pas de repérage). Compté à l'accueil des RH, aucune enveloppe. | `basSalaire` |
| RG-137 | Tranche d'âge d'après l'âge et les tranches du référentiel : filtre des propositions et tableau du bilan, RH et administrateur seulement. | `trancheEmp`, `parTranche` |
| RG-138 | CSP d'un salarié : CSP cadres de son unité pour le collège cadre (à défaut, forfait jours), CSP exécution-maîtrise sinon. Quand la table existe, l'export SI RH est découpé par CSP (« CSP inconnu » sinon). Table absente de la démo publique. | `cspOf`, `exportTxt('si')` |
| RG-139 | Motifs repérés seuls (RH et administrateur) : champ manquant (colonne présente dans l'extraction mais vide), non statutaire, butée de plage, bas salaire, longue maladie. Les RH choisissent un motif de la liste du référentiel en signalant une anomalie. | `motifsRH`, `askFlag` |

## 7. Pré-remplissage des primes et alertes salarié

| Id | Règle | Code |
|---|---|---|
| RG-75 | Les RH fixent un taux pré-rempli pour la RVI et la PVPA (0 à 100 %), ou la RVI au taux du dispositif du salarié. | `tauxDefaut`, `setTauxDef` |
| RG-76 | Pré-remplir crée un brouillon `assiette × taux` (marqué `def`) pour chaque salarié sans cette prime, non exclu, d'une équipe non verrouillée. Interdit sur une campagne clôturée. Les pré-remplissages non modifiés par le manager peuvent être retirés en bloc. | `preremplir`, `retirerPreremplies` |
| RG-77 | Alertes salarié (statutaires non exclus) : sans NR depuis au moins N années (4 par défaut) ; dans le même GF depuis au moins N années (6 par défaut). Seuils 0 à 40 ans par demi-année ; 0 désactive. | `ALERTES0`, `setAlerte`, `empAlerts` |
| RG-78 | Repères affichés au manager : passage d'échelon prévu dans l'année et alertes du salarié. Ils ne proposent rien d'eux-mêmes. | `hints` |

## 8. Enveloppes

| Id | Règle | Code |
|---|---|---|
| RG-80 | Six dispositifs : `nr` (NR), `pp` (RVI), `pe` (PVPA), `rc` (reconnaissance des non statutaires), `gl` (masse globale), `rs` (réserve CODIR). `rc` n'est affiché que si le périmètre a des non statutaires. | `ENVS`, `envKeys` |
| RG-81 | Dotation `pp`, `pe`, `rc`, `gl` : mode « % de la masse » (masse de l'équipe, ou masse des non statutaires pour `rc`, × taux, arrondie à la centaine) ou mode « montant par équipe ». | `dotOf`, `setEnvMode`, `setEnvValue`, `setEnvParam` |
| RG-82 | Répartition automatique (NR, PVPA, reconnaissance, enveloppe globale ; pas la RVI, RG-149) : la DRH fixe le volume de l'unité (NR ou €) ; il est fixe et le taux en découle (% des statutaires en NR ; % de la masse salariale pour les euros), affiché à l'unité et sur chaque ligne. Le total descend seul : directions, sous-directions, services, équipes, au prorata de l'effectif statutaire (NR) ou de la masse salariale (masse non statutaire pour la reconnaissance). Voir `specs/001-repartition-automatique/feature.md`. | `repState`, `cascade`, `setRepTotal`, `tauxOf` |
| RG-83 | Arrondis : NR entiers à l’entier du dessous sans redistribuer le reste (RG-150) ; euros par 100 €, méthode des plus forts restes ; la somme des parts en euros tombe juste (le reste sous les 100 € va au nœud le plus lourd). Un nœud sans poids reçoit 0. | `split` |
| RG-84 | Valeur saisie à la main (RH partout ; membre du CODIR sous sa direction, pas la part de la direction) : elle reste figée. Une direction garde sa part ; à l'intérieur, le reste se répartit entre les nœuds non figés au prorata de leur poids non figé. Une saisie qui fait dépasser un niveau supérieur est refusée. « ↺ » rend un nœud au prorata, « Tout remettre au prorata » efface toutes les valeurs figées. Tant que la DRH n'a rien saisi, les dotations d'avant restent (paramétrage par équipe ou %). | `setRepNode`, `resetRep`, `canRep` |
| RG-85 | Consommation : proposé = somme des mesures retenues de la nature (P1, comptées dans l'enveloppe) ; validé = celles au statut `validee`. NR : en unités (un GF compte 2) ; primes : en euros, les JDD comptant dans la PVPA pour leur montant (`jddEur`) ; `gl` : surcoûts en année pleine de `nr`, `gf`, `ai`. | `env`, `amount`, `compte` |
| RG-86 | Le dépassement d'enveloppe est **signalé, jamais bloquant**. | `env`, écrans |
| RG-87 | Les libellés des enveloppes `pp` et `pe` deviennent RVI et PVPA après un import réel. | `commitImport`, `setCampLib` |

## 9. Circuit de validation par dossier d'équipe

```mermaid
flowchart LR
  M["Manager<br/>valide sa saisie"] --> N1["N+1<br/>chef de service"]
  N1 -->|valide| DUM["Membre du CODIR<br/>responsable de la DUM"]
  DUM -->|valide| D["Direction<br/>validation finale"]
  D -->|valide| V(("Toutes les mesures<br/>du dossier validées"))
  N1 -. renvoie avec motif .-> M
  DUM -. renvoie avec motif .-> M
  D -. renvoie avec motif .-> M
```

| Id | Règle | Code |
|---|---|---|
| RG-90 | Il n'y a **plus d'arbitrage mesure par mesure** : chaque étape valide le dossier entier de l'équipe ou le renvoie au manager avec un motif. | `reviewTeam` |
| RG-91 | Circuit d'une équipe, sans doublon : N+1 (rattachement saisi par les RH, sinon la SDUM de l'import), responsable de la DUM (celui à qui les NR ont été confiés), Direction (`camp.director`, sinon le premier `dir`). | `reviewRoute`, `supervisorId`, `dumOwner`, `directorId` |
| RG-92 | Les RH peuvent changer le N+1 d'une équipe ou la Direction tant qu'aucun dossier concerné n'est verrouillé. Un membre du CODIR responsable d'une DUM ne peut pas devenir Direction. | `configureReview` |
| RG-93 | **Valider sa saisie** (manager de l'équipe, campagne ouverte, dossier non verrouillé) exige : un responsable de DUM et une Direction désignés ; une priorité sur chaque avancement non validé ; une date d'effet sur chaque mesure non validée. Effet : le dossier est créé à l'étape 0 et **verrouillé** ; les mesures à zéro sont supprimées ; les autres passent à `transmise`. | `submitTeam` |
| RG-94 | Seule la personne attendue à l'étape courante peut valider ou renvoyer, campagne ouverte. Un renvoi exige un motif : le dossier est déverrouillé, les mesures transmises passent à `renvoyee` avec ce motif. | `reviewTeam`, `returnTeam`, `pendingFor` |
| RG-95 | La validation à la dernière étape (Direction) **valide toutes les mesures transmises** de l'équipe. | `reviewTeam`, `dossierValide` |
| RG-96 | Un nouvel envoi après un renvoi repart de la première étape ; l'historique du dossier (auteur, date, action) est conservé. | `submitTeam` |
| RG-97 | Validation en lot : un valideur peut valider plusieurs dossiers en attente d'un coup, depuis l'Accueil ou les Propositions. | `ReviewFlow.tsx` |
| RG-98 | Au chargement, un dossier validé jusqu'au bout valide les mesures restées `transmise` (données d'avant ce fonctionnement). | `load` |

## 10. Import RH et barème

| Id | Règle | Code |
|---|---|---|
| RG-100 | L'extraction « Outil Reconnaissance » (.xlsb ou .xlsx) est lue dans le navigateur ; colonnes reconnues par leur libellé (NNI, nom, GF, NR, échelon, âge, coefficient, masse, anciennetés, Manager, DUM/SDUM/FSDUM et leurs codes, Équipe, unité, M3E, collège, forfait jours, dispositif et montants RVI, PVPA, masses RVI et PVPA, date du prochain échelon, mesure à attribuer, commentaires, absences, sexe…). Les lignes en anomalie sont listées. | `importRH.ts` |
| RG-101 | Appliquer un import **remplace tout** : délégations, mesures de toutes les campagnes, commentaires, examens, annonces, surcharges d'organisation, dossiers, rattachements, attributions de NR ; libellés et enveloppes remis aux valeurs d'import (RVI 8 %, PVPA 1 %, `rc` 2,5 %, `gl` 3 %, NR par équipe vide, réserve 0). **[À valider PV-14]** | `commitImport` |
| RG-102 | Après import, les profils sont générés : un manager par équipe (`m1`, `m2`…), profils RH et administrateur de simulation aux libellés neutres, sans périmètre fictif hérité, une Direction `pa`, un membre du CODIR par DUM (`dum:<DUM>`), un chef de service par SDUM (`sdum:[...]`). | `applyImport` |
| RG-103 | Le barème (grille NR × échelon) peut être remplacé par un collage ; les fixes calculés sont alors recalculés. | `replaceGrid`, `parseGrid` |
| RG-104 | La démo publique utilise un stockage dédié et refuse tout import RH. Les droits simulés sont conservés dans le même état que les salariés ; ils sont reconstruits lors d'un import/réimport confirmé ou d'une réinitialisation confirmée, sans toucher aux habilitations serveur. | `storage`, `commitImport`, `resetDemo`, `habLocal` |

## 11. Annonces, reportings et exports

| Id | Règle | Code |
|---|---|---|
| RG-110 | Le manager note qu'une annonce est faite (par salarié et par campagne) ; un texte d'annonce est préparé pour chaque salarié dont tout est validé, y compris sans mesure. | `setAnn`, `views/annonce.ts` |
| RG-111 | Bilan : surcoût sur l'année et en année pleine des avancements (`nr`, `gf`, `ai`, `rs`), montant des primes et des JDD, bénéficiaires ; en « proposé » ou « validé » ; filtre par équipe, nature et statut. | `bilanData` |
| RG-112 | Export CSV : une ligne par mesure avec DUM, SDUM, service, équipe, nature, type, priorité, valeur, date, statut, alertes et exceptions. | `exportTxt('csv')` |
| RG-113 | Export SI RH (mesures validées et retenues seulement) : **FG Ariel ACR** une ligne par salarié et par date d'effet (motif = code de la règle du GF à cette date, sinon des NR ; ancien et nouveau GF/NR) ; **FG Ariel EVIC** RVI, PVPA et JDD (rubrique = code de la règle, sinon RVI selon le dispositif RPC/RPM 312, RPEM 92, PAC/PC2A 460, ICH 583, PVPA 34F) ; **FG Non Stat** augmentations des non statutaires (salaire ETP avant et après) ; section des exceptions RH à contrôler. **[À valider PV-17]** | `exportTxt('si')` |
| RG-114 | Synthèse pour la direction : surcoûts, primes, bénéficiaires, consommation des enveloppes NR, RVI, PVPA, nombre de mesures en validation. | `exportTxt('dir')` |
| RG-115 | Historique sur 5 ans d'un salarié : GF, NR, échelon et fixe reconstitués à partir de l'historique. | `hist5` |
| RG-158 | Analyses du bilan (onglet « Analyses » de l'outil Excel), sur les salariés du périmètre affiché et les mesures sans priorité ou en P1 : **fréquence des NR sur 3 ans** (population de référence = position 1 du code DATA, à défaut les statutaires ; NR acquis = position 10 + NR de la campagne, changement de GF = 2 NR ; 0 à 8 puis « 9 et plus ») ; **taux de promotion** par collège = changements de GF (ADP ou mobilité) ÷ effectif de référence du collège ; **bénéficiaires par nombre de NR** (1, 2, 3, 4, 5 et plus) par collège ; **RVI par plage M3E** pour un dispositif : boîtes à moustaches des montants (minimum, quartiles, maximum), taux attribués par tranche de 1 % (0 à 1 %, …, plus de 15 %) en part des bénéficiaires de chaque plage, taux mini, moyen, maxi et écart-type par plage et par sexe ; **JDD par plage M3E et par sexe** : éligibles, bénéficiaires, jours mini, moyen, maxi, coût global et coût moyen par éligible. Collège : colonne de l'extraction, à défaut le GF (12 et plus cadre, 8 à 11 maîtrise, sinon exécution). **[Hypothèse : seuils GF]** | `src/state/analyses.ts`, `views/Analyses.tsx` |
| RG-159 | Bordereaux des CSP (Paramètres › Bordereaux et faits générateurs, RH) : par date de CSP de l'extraction (« Sans date de CSP » sinon), mesures **validées**, sans priorité ou P1, des statutaires. Populations : cadre ICH (position 12 du code DATA), cadre (GF 12 et plus, ou GF 12 atteint par le changement de GF), sinon exécution-maîtrise. **BRD AC** et **RD AC** : NR au choix (« NR avt choix ») ; **BRD REC** et **RD REC** : changement de GF ADP, cadres ICH avec les cadres, motif « Reclassement ADP » ; **BRD LM** : longues maladies O1 ou O3 du code DATA (ou date de début de longue maladie), dans chaque session, avec date du dernier NR, fin théorique à 3 ans et attribution de NR oui ou non. NR et GF de mobilité non repris (comme le fichier Excel). En-tête : « COMMISSION SECONDAIRE DU PERSONNEL », nom et date de la CSP réglés par les RH, « Accélérée - Forclusion du … » pour les cadres, unité. Un classeur par session, un onglet par bordereau non vide. | `src/state/bordereaux.ts` (`bordereaux`, `popCsp`, `sessionsCsp`), `views/admin/Editions.tsx` |
| RG-160 | Faits générateurs numérotés (RH) : **ACR_nn** et **ACRNS_nn** par date de CSP (motifs par défaut N03 au choix, G22 GF ADP, G45 AI reconnaissance, G46 AI professionnalisation, réglables dans Codes d'export ; triés par NNI, date d'effet, motif) ; **EVIC_nn** (RVI et PVPA sur la période DSN de l'extraction, date d'effet = fin de période, à défaut le mois de la date d'effet) et **JDD_nn** (code 9Z14, nombre = jours × 7 h, 15 jours au plus, du 04/01 de l'année, « RECO aaaa- Attribution JDD A-1 ») ; rien pour un salarié parti, blanchi, aux primes neutralisées ou en longue maladie O1. Mesures validées seulement. Fichiers .xlsx nommés « ACR_03_<code unité> » ; le numéro (ACR et ACRNS, EVIC et JDD) avance à chaque édition et l'édition est tracée dans l'historique. | `fgAriel`, `fgEvicJdd`, `numeroterFG`, `state/classeur.ts` |

## 12. Habilitations

Ces règles sont contrôlées **par le serveur** (`server/db.mjs`, `server/app.mjs`), et reprises dans l'écran pour répondre tout de suite (`src/state/habilitations.ts`).

| Id | Règle | Code |
|---|---|---|
| RG-121 | Rôles : `admin`, `rh`, `dir` (Direction sans périmètre, CODIR avec une DUM), `mdm`, `manager`, `saisie`, `lecteur`. Un `manager` a une équipe, un `mdm` une SDUM ou un service, `saisie` et `lecteur` un périmètre (équipe, service, SDUM ou direction) ; `admin` et `rh` n'en ont pas (`-` = aucun). Périmètre et nom limités à 120 caractères. | `controler`, `habiliter` |
| RG-122 | Une personne peut cumuler plusieurs habilitations ; une seule par (NNI, rôle, périmètre). Ajouter une habilitation identique renvoie l'existante. | index `habilitations_unique` |
| RG-123 | Rôle actif par défaut : le plus haut (admin, rh, dir, mdm, manager, saisie, lecteur) ; la personne peut en choisir un autre parmi les siens. | `habilitationsDe`, `choisirRole` |
| RG-124 | Seul l'administrateur (rôle actif) ajoute, modifie ou retire une habilitation ; les RH et la Direction la consultent. Il ne peut pas modifier ses propres droits, ni retirer ou changer le dernier administrateur. | `habilitations()` (app.mjs) |
| RG-125 | Changer le rôle ou le périmètre d'une habilitation, ou la retirer, ferme toutes les sessions de la personne. Chaque ajout, changement et retrait est journalisé avec le NNI de l'administrateur. | `modifier`, `retirerHabilitation` |
| RG-126 | Sans habilitation, un NNI listé dans `REM_ADMINS` est administrateur (premier démarrage). Une ancienne habilitation `coord` devient `rh` à l'ouverture de la base. | `droits`, `ouvrirBase` |

## 13. Annulation

| Id | Règle | Code |
|---|---|---|
| RG-120 | Une action peut être annulée une fois (copie complète de l'état avant l'action). Valider sa saisie, valider ou renvoyer un dossier et changer de profil effacent la possibilité d'annuler. | `snap`, `restoreUndo`, `clearUndo` |
