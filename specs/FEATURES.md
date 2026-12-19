# Registre des fonctionnalités de REM

Une ligne par fonctionnalité : ce qu'elle fait, d'où elle vient (PR ou commit), ce qu'Adri a décidé et les règles de gestion qui la décrivent (`RG-xx` dans [docs/technique/02-regles-metier.md](../docs/technique/02-regles-metier.md)).

- « **Adri** » : décision d'Adri.
- « *choix par défaut* » : choix de Claude, pas encore confirmé.
- Une fonctionnalité qui a son propre dossier dans `specs/` y a son suivi détaillé.
- Qui peut faire chaque fonctionnalité, et à quels endroits de l'application : [QUI-FAIT-QUOI.md](QUI-FAIT-QUOI.md).

Ce registre est mis à jour à chaque nouvelle fonctionnalité. Dernière mise à jour : 18 décembre 2026 (intégration du lot 7 et des PR 47 à 50 ; specs 003 et 004).

## Historique de `main` à connaître

- **14 déc. 2026** : 10 commits poussés directement sur `main` avec Codex, sans PR (`820a030` à `373ef6d`). Ils apportent la validation par équipe, le CODIR et les dotations NR par direction (voir § 5 et 6).
- **17 déc. 2026, 09:29 UTC** : `main` a été repoussée en force de `cbe7eaa` vers `9d823fc` (« comit local », un commit local du 16 déc.), ce qui a effacé les PR 38 et 39. Elles sont réintégrées par la PR 40.

## 1. Socle et déploiement

| Fonctionnalité | Origine | Décisions | Règles |
|---|---|---|---|
| Application Vite + React + TypeScript, portée de la maquette HTML écran par écran | PR 1 | Adri : tout en français, simple, « ne doit pas faire IA » | — |
| Serveur d'entreprise Node (Windows ou conteneur), SSO Gardian (OIDC) ou en-tête de proxy, base SQLite (habilitations, sessions, journal) | PR 2 | Adri : pas de Cloudflare, un serveur d'entreprise | RG-121 à RG-126 |
| Mode démo sans serveur, données fictives dans le navigateur | PR 1, PR 2 | — | — |
| Version de recette en un seul fichier HTML (`npm run build:recette`) | PR 3 | Adri (15 déc.) : ne plus lui envoyer de recette ni de captures, sauf s'il en demande | — |
| ~~Démo publique sur Vercel~~ (retirée, PR 58) : site statique derrière un mot de passe commun (`middleware.ts`, variable `DEMO_MOT_DE_PASSE`), bandeau « données fictives », import de fichiers désactivé, redéploiement à chaque fusion dans `main` | PR 47, PR 58 | Adri (18 déc.) : supprimer la démo Vercel, qui ne sert plus ; Cloudflare reste seul hébergeur de la démo. Adri (17 déc.) : lien Vercel protégé par mot de passe ; saisies gardées dans chaque navigateur (pas partagées entre testeurs) ; redéploiement à chaque fusion dans `main`. *Choix par défaut* : mot de passe propre au site (la protection native de Vercel est payante), accès valable 7 jours, import désactivé | — |
| Démo publique aussi sur Cloudflare (Worker `rem` relié au dépôt), garde d'accès commune aux deux hébergeurs (`demo/acces.ts`) | PR 49 | Adri (17 déc.) : Vercel est bloqué sur son poste, la démo passe sur Cloudflare avec les mêmes règles ; la décision « pas de Cloudflare » reste valable pour le serveur d'entreprise. *Choix par défaut* : Worker avec fichiers statiques plutôt que Pages, Vercel gardé en parallèle jusqu'à son retrait (PR 58) | — |
| Documentation technique (architecture, règles, parcours, API, données, plan Python, points à valider) | PR 16, 17, 20 | — | tout le dossier `docs/technique/` |
| Carte « qui fait quoi et où » : rôles, droits et endroits de chaque fonctionnalité, avec les doublons et incohérences repérés | PR 41 | Adri (17 déc.) : pour repérer les doublons | [QUI-FAIT-QUOI.md](QUI-FAIT-QUOI.md) |
| Spec Kit (`/speckit-*`) et skills gstack dans les sessions Claude Code | PR 14, 21 | Spec Kit pour la spec, gstack pour la relecture, les tests et la PR (`CLAUDE.md`) | — |

## 2. Campagne

| Fonctionnalité | Origine | Décisions | Règles |
|---|---|---|---|
| Campagnes en préparation, ouverte, clôturée ; créées et gérées par les RH | PR 1, PR 9 | Adri : les RH gèrent tout dans la campagne ; pas d'assistant de création | RG-01 à RG-08 |
| Calendrier (ouverture, transmission, validation finale, clôture indicative facultative) et dates libres ajoutées | PR 9, PR 24 | Adri : nom, calendrier et statut seulement. Un calendrier incohérent est refusé, et la création comme la suppression d'une campagne en préparation sont confirmées | RG-01 à RG-08 |
| Jalons avec action (« Fermer la saisie », « Rouvrir la saisie ») et saisie ouverte ou fermée par direction | PR 43, PR 44 | Adri (17 déc.) : un jalon « fin de saisie » bloque la saisie des managers ; les RH ouvrent ou ferment ensuite la saisie d'une direction. *Choix par défaut* : action automatique le jour du jalon ; le réglage par direction prime sur les jalons ; « Valider ma saisie » et les dossiers renvoyés restent possibles saisie fermée. Adri (17 déc.) : les quatre dates du calendrier ont aussi un nom modifiable et une action facultative (PR 44). Suivi : [002-jalons-actions](002-jalons-actions/feature.md) | RG-05a, RG-05b, RG-31 |
| Tout reste modifiable après l'ouverture, avec un avertissement et un historique | PR 9 | Adri | RG-120 |
| Annuler la dernière action | PR 1 | — | RG-120 |

## 3. Salariés, organisation, import

| Fonctionnalité | Origine | Décisions | Règles |
|---|---|---|---|
| Import de l'extraction « Outil Reconnaissance » dans le navigateur | PR 1 | Adri : les colonnes obligatoires sont NNI, GF et NR. Rien n'est envoyé, et aucune donnée réelle ne va dans les fichiers partagés | RG-100 à RG-103 |
| Hiérarchie DUM › SDUM › service (FSDUM) › équipe, lue par codes à l'import | commits Codex (14 déc.) | Adri : une équipe = une FSDUM (à défaut une SDUM) | RG-10 à RG-19 |
| Réimport : confirmation avec bilan, mesures gardées pour les mêmes NNI, enveloppes qui suivent leur équipe | PR 23 | Adri : garder les mesures au réimport | RG-100 à RG-103 |
| Non statutaires (sans GF ni NR), repérés à l'import | PR 1 | Adri : enveloppe de reconnaissance séparée | RG-10 à RG-19 |
| Ancienneté dans le GF et le NR, avec filtre et comparaison à la médiane | PR 1 | Adri | — |
| Organigramme en boîtes, niveau par niveau, un responsable par niveau, modifiable sur place | PR 35 | Adri (16 déc.). *Choix par défaut* : changements refusés pendant une validation | RG-10 à RG-19 |
| Direction, responsables de direction et chefs de service choisis parmi tous les salariés (recherche par nom ou NNI), postes importés sans titulaire « à affecter », périmètre affiché dans la liste des profils | PR (18 déc.), fil « Affecter les membres de la direction après import » | Adri (18 déc.) : « Ouvrir à tous les salariés », car après import seuls les managers d'équipes de la direction étaient proposés et les chefs de service ne pouvaient pas être des personnes. *Choix de Claude* : un salarié ne peut pas être Direction et responsable d'une direction ; le rôle Direction ou Manager d'un service donné dans Droits met l'organigramme simulé à jour | RG-145 |
| Onglet « Organisation » du fichier RH (Périmètre, NNI, Nom) pour nommer ces responsables dès l'import | même PR | Adri (18 déc.) a proposé de mettre le CODIR dans un onglet du fichier. *Choix de Claude* : noms des colonnes, rôle déduit du niveau du périmètre, lignes ignorées signalées | RG-146 |
| Onglet des managers du fichier RH (NNI, nom, emploi, rattachement) : rôles déduits de l'emploi | même PR | Adri (18 déc.) a ajouté à son fichier un onglet « manager » avec titre et rattachement. *Choix de Claude* : règles de déduction RG-147 (adjoints ignorés, « U-… » rapproché du service voisin), libellé du profil avec son périmètre pour tous les managers, prénoms composés non inversés | RG-147 |
| Libellés « Manager » pour le CODIR et le chef de service, page CODIR, diagnostic de l'organisation | « comit local » (16 déc.) | Adri, commit local | — |
| Périmètre commun à tous les écrans ; toute liste se déplie direction › service › équipe | commits Codex, PR 18, PR 36 | Adri (16 déc.) : jamais de liste à plat. La page garde sa position quand le périmètre change | RG-10 à RG-19 |
| Délégations d'un manager à un autre (saisie ou lecture, avec des dates) | PR 1 | Adri | RG-10 à RG-19 |

## 4. Mesures

| Fonctionnalité | Origine | Décisions | Règles |
|---|---|---|---|
| Types de mesure issus de « Mesure à attribuer » (NR avt choix, NR mobilité, GF ADP, GF mobilité, AI Reconnaissance, AI Professionnalisation) | PR 4 | Adri | RG-20 à RG-24 |
| Priorité obligatoire : P1 compte dans la campagne, P2 et P3 sont indicatives | PR 4 | Adri | RG-25 à RG-28 |
| Date d'effet : saisie obligatoire, toujours un 1er du mois pour NR mobilité et GF ; imposée au 01/01 pour AI Reconnaissance | PR 4, PR 6 | Adri (14 déc.) | RG-25 à RG-28 |
| SNB : un taux et une date d'effet par campagne, qui revalorise la grille des statutaires dans les projections | PR 4 | Adri. Question ouverte : la grille 2027 intègre-t-elle déjà le SNB ? | RG-60 à RG-68 |
| Échelons : lus dans « Date du prochain échelon » | PR 4 | Adri | RG-60 à RG-68 |
| Plages M3E : un changement de plage passe par la validation RH | PR 4 | Adri | RG-70 à RG-74 |
| Primes RVI et PVPA en % ou en €, liés, avec l'A-1 dessous ; masses projetées sur 12 mois | PR 4 | Adri | RG-70 à RG-78 |
| Pré-remplissage des primes par les RH, ajustées ensuite par le manager | PR 9 | Adri | RG-75 à RG-78 |
| Curseur des primes dans la fiche, avec le montant de l'an dernier en pointillé | PR 33 | validé pendant l'audit UX | RG-75 à RG-78 |
| JDD des salariés hors forfait jours, comptés en € dans l'enveloppe PVPA | PR 7, PR 37 | Adri (16 déc.) : dans la PVPA. *Choix par défaut* : 1 JDD = fixe ÷ 13 ÷ 21,67, et le forfait jours est déduit du collège | RG-50 à RG-57 |
| Règles paramétrables par type de mesure (date, saisie, enveloppe, code d'export) | PR 8 | Adri : pas de cas codés en dur | RG-20 à RG-24 |
| ~~Exceptions RH sur un salarié (forfait jours, date, montant, hors enveloppe, exclusion), avec un motif~~ (supprimées le 18 déc., remplacées par les profils de primes) | PR 8, PR 9 | Adri | RG-50 à RG-57 |
| Réserve CODIR (NR stratégiques), vue et attribuée par la Direction et les RH seulement | PR 4, PR 5 | Adri (14 déc.) | RG-40 à RG-42 |
| Montants aberrants : à vérifier au-delà d'un seuil, refusés au-delà d'un plafond | PR 22 | seuils réglés par les RH | RG-75 à RG-78 |
| Modifier les mesures depuis la fiche ; le chef de service ajuste à la maille de son périmètre | PR 13 | Adri (15 déc.) | RG-30 à RG-38 |
| Référentiel issu de l'onglet Data de l'outil Reconnaissance (barème SNB × coefficients, NR mini et maxi par GF, taux maximum de RVI, bas salaire, tranches d'âge, CSP, motifs d'anomalie), importé chaque année et modifiable par l'administrateur et les RH | spec 003, PR lot 1 | Clara (18 déc.) : les valeurs du fichier font foi ; NR hors bornes et taux au-dessus du maximum refusés ; SNB 2026 du fichier puis revalorisation saisie par les RH ; macro-emplois ICH et compteurs FG non repris ; démo publique sans CSP ni lien externe. Détail et points à valider : [003-referentiel-parametres](003-referentiel-parametres/feature.md) | RG-130 à RG-139 |
| Messages d'échec des imports (fichier Paramètre et extraction RH) : fichier vide ou d'un autre format, protégé, abîmé ou illisible ; onglets parcourus et en-têtes attendus si rien n'est reconnu ; en-têtes attendus pour chaque partie introuvable | PR import-erreurs | Clara (18 déc.) : « si l'import ne marche pas, on sache pourquoi ». Le fichier Outil Reconnaissance entier peut être importé : seul l'onglet qui contient le plus de tableaux est lu | RG-132 |
| Profils de primes (lot 2). Les RH créent des profils (ex. « Cadre au forfait jours ») et cochent les primes auxquelles chacun donne droit (RPC, RPEM, PVPA, JDD…), à partir d'un catalogue de primes modifiable ; « Prime de performance » et « Prime exceptionnelle » disparaissent ; les exceptions RH sont supprimées | spec 004, PR lot 2 | Clara (18 déc.) : rattachement par règle à l'import et correction RH ; toute prime cochée est proposable par le manager ; deux enveloppes (RVI et PVPA) ; exclusion de la campagne supprimée ; les RH peuvent créer une prime. Détail : [004-profils-primes](004-profils-primes/feature.md) | RG-140 à RG-144 |
| « Primes et profils » rangé dans Paramètres › Organisation (et non plus Budget) ; liste des salariés de chaque profil et des salariés sans profil, avec recherche, et réaffectation un par un ou par lot (« Selon la règle », un profil ou « Aucun profil ») | PR (18 déc.), fil « Déplacer Profils dans Administration » | Adri (18 déc.) : « Bascule la section profil dans administration plutôt que budget », « voir les salariés qui sont dans tel ou tel profil et pouvoir les réaffecter ». *Choix de Claude* : « administration » lu comme le groupe Organisation (imports, CODIR, délégations, droits) ; catalogue des primes déplacé avec les profils (même écran) ; la Direction voit les listes sans pouvoir réaffecter | RG-142 |
| RVI détaillée par dispositif (RPC, RPEM…) : tableaux « RVI · RPC », « RVI · RPEM » dans le suivi des enveloppes, cases par dispositif dans les bandeaux d'enveloppes, tableau de bord sur les mêmes chiffres ; mesures de RVI nommées par le dispositif (fiche, journal, propositions, annonce) | PR (18 déc.), fil « Déplacer Profils dans Administration » | Adri (18 déc.) : « bien séparer la RVI entre RPC et RPEM, par exemple dans les enveloppes. La RPC et la RPEM sont des éléments de la RVI ». *Choix de Claude* : dotation d'un dispositif = masse × taux du dispositif (RG-74, inchangé) ; dotation RVI globale tranchée ensuite (RG-149) | RG-148 |
| Codes DATA : lecture de la colonne « Codification DATA » de l'extraction (17 positions), dispositif de RVI et autonomie (JDD ou PVPA) déduits du code, profils de primes pré-créés à l'import par combinaison (« RPC + PVPA », « RPC + JDD », « RPEM », « Sans prime »…), blocages (parti/blanchi, non éligible, primes neutralisées, longue maladie O1) et signalements RH (maternité, détachement, ICH, thésard…) ; code et autonomie sur la fiche RH | PR (19 déc.), fil « codes DATA » | Adri (19 déc.) : « intégrer (avec les code data) les profil des salariés pour les prépositionner, et pré-créer les profils », d'après le fichier « Outil Reconnaissance » (non versionné, données réelles). Remplace la décision du 18 déc. « pas la codification DATA ». *Choix de Claude* : code prioritaire sur la colonne « Dispositif de RVI » ; forfait = colonne, puis code, puis collège ; blocages appliqués dans la même PR (confirmé par Adri le 19 déc.). Plan des fonctionnalités manquantes (B1 à B11) : [005-codes-data](005-codes-data/feature.md) | RG-152, RG-153 |
| Congé maternité : avertissement quand la RVI ou la PVPA proposée baisse par rapport au taux de l'an dernier ; colonnes « Commentaire 2 », « Taux Modulé de RVI A-1 », « Taux individuel », période DSN et « Date de CSP » lues à l'import et montrées dans la fiche | PR (19 déc.), fil « codes DATA », lot 2 | Adri (19 déc.) : « Ok on enchaîne » (lot B2 + B11 du plan). *Choix de Claude* : avertissement et non blocage, comme la mise en forme conditionnelle du fichier initial ; repère RVI = taux modulé A-1, à défaut le taux réel ; Adri (19 déc., carte) : dotation RVI au taux individuel de chaque salarié, à défaut le taux du dispositif | RG-154, RG-155, RG-156 |
| Intercomparaison du salaire fixe dans la fiche : déciles, quartiles et médiane des salariés de même plage M3E (ou macro-emploi ICH) et même tranche d'âge, position du salarié aujourd'hui et au 31 décembre, boîte à moustaches ; table EDF SA importée avec le fichier Paramètre | PR (19 déc.), fil « codes DATA », lot 3 | Adri (19 déc.) : « attaque plutôt les intercomparaisons ». *Choix de Claude* : visible de tous ceux qui ouvrent la fiche (statistiques agrégées, 10 salariés au moins, comme le Zoom salarié) ; sans table importée, échantillon de l'unité ; table fictive dans la démo ; macro-emplois ICH lus pour la clé seulement (la spec 003 ne les reprenait pas) | RG-157 |
| Analyses dans « Bilans et analyses » : fréquence des NR sur 3 ans, taux de promotion par collège, bénéficiaires par nombre de NR, RVI par plage M3E (boîtes à moustaches des montants, taux par tranche de 1 %, taux par plage et par sexe), JDD par plage et par sexe | PR (19 déc.), fil « codes DATA », lot 4 | Adri (19 déc.) : « Ok ensuite ? » (lot B6 du plan). *Choix de Claude* : sur le périmètre affiché, mesures sans priorité ou P1, NR stratégiques exclus, collège déduit du GF à défaut de colonne (RG-158) |
| Bordereaux des CSP et faits générateurs numérotés : Paramètres › Bordereaux et faits générateurs ; nom, date de session et forclusion des CSP ; par date de CSP, classeur des bordereaux (BRD et RD AC, BRD et RD REC, BRD LM) par population (exécution-maîtrise, cadres, cadres ICH) ; fichiers ACR, ACRNS, EVIC et JDD numérotés (« ACR_03_<unité> »), numéro suivant à chaque édition ; codes motif N03, G22, G45 et 9Z14 par défaut | PR (19 déc.), fil « codes DATA », lot 5 | Adri (19 déc.) : « Ok quelle est la suite ? » (lot B7 + B8 du plan). *Choix de Claude* : mesures validées seulement ; mobilités hors bordereaux comme le fichier ; JDD sortis de l'EVIC vers le fichier JDD ; un classeur par session plutôt qu'un fichier par bordereau ; codes motif repris du fichier Excel (RG-159, RG-160) |
| RVI = somme des primes : plus de saisie ni de répartition de l'enveloppe RVI ; dotation de chaque prime = masse RVI de ses salariés × taux réglé par les RH, équipe par équipe ; tableau en lecture seule dans Répartition des enveloppes | PR (18 déc.), même fil | Adri (18 déc.) : « Les RH règlent chaque prime individuellement, ce n'est plus la RVI qui est saisie » (réponse à la question sur l'écart RVI / RPC + RPEM). *Choix de Claude* : arrondi à l'euro par équipe et par prime ; ancien réglage conservé tant qu'aucun salarié n'a de dispositif ; le CODIR ne répartit plus la RVI | RG-149 |
| Une personne (un NNI) a un seul profil et une seule connexion pour toutes ses directions et les petites équipes qu'elle manage ; sur ses équipes elle saisit comme un manager, sur ses directions elle valide ; pas de rôle à choisir, seulement ses équipes | PR 70 (18-19 déc.), même fil | Adri (18 déc.) : « l'outil doit reconnaître qu'un profil a plusieurs périmètres et cette personne doit avoir une seule connexion. Là on peut choisir trois fois Karine ». Adri (19 déc.) : « une personne est identifiée avec son NNI. Et je ne veux pas qu'elle choisisse un rôle mais seulement ses équipes » | RG-151 |
| NR arrondis à l'entier du dessous à chaque niveau de la répartition, sans redistribuer le reste ; « Reste à distribuer : N NR » en haut de l'enveloppe NR, reste de chaque niveau dans la colonne « Reste » | PR (18 déc.), même fil | Adri (18 déc.) : « Lorsque les RH distribuent les NR, j'ai demandé un arrondi à l'entier d'en dessous, il faudrait afficher ce qu'il reste à la fin s'il en reste ». *Choix de Claude* : arrondi au dessous à chaque niveau (plus de plus forts restes pour les NR) ; euros inchangés | RG-150 |
| Commentaire de l'extraction RH (colonne « Commentaire 1 ») affiché dans un bloc « Commentaire » de la fiche salarié, sous la situation actuelle, au lieu d'une ligne du bloc « Dans l'extraction RH » | même PR | Adri (18 déc.) : « Est-ce que je reprends bien les commentaires dans l'import ? À basculer dans la fiche salarié ». *Choix de Claude* : lecture seule, mêmes lecteurs qu'avant (toute personne qui ouvre la fiche après un import) | — |

## 5. Enveloppes

| Fonctionnalité | Origine | Décisions | Règles |
|---|---|---|---|
| Enveloppes NR, RVI, PVPA, reconnaissance (non statutaires) et globale (3 % de la masse) | PR 1 | Adri : des enveloppes NR et reconnaissance séparées, plus une enveloppe globale | RG-80 à RG-87 |
| Dotations NR par direction, confiées à un membre du CODIR qui les répartit | commits Codex, PR 38 | **Remplacé par la PR 40** | — |
| Répartition des primes d'une direction par son membre du CODIR | PR 39 | **Remplacé par la PR 40** | — |
| **Répartition automatique depuis l'unité** : la DRH fixe le volume de l'unité, et la répartition descend seule jusqu'aux équipes | PR 40, PR 42, PR 45 | Adri : les volumes (NR, primes, toutes les enveloppes) sont fixes, les taux en % sont variables et seulement affichés, à l'unité et sur chaque ligne (PR 45, qui remplace la saisie de taux de la PR 42). Le reste suit les *choix par défaut* détaillés dans [001-repartition-automatique/feature.md](001-repartition-automatique/feature.md) | RG-82 à RG-84 |
| Dépassement d'enveloppe en orange, seule couleur d'alerte | PR 2, PR 39 | Adri | — |

## 6. Circuit de validation

| Fonctionnalité | Origine | Décisions | Règles |
|---|---|---|---|
| « Valider ma saisie » par équipe, qui verrouille, puis N+1 › membre du CODIR › Direction | commits Codex, PR 29 | Adri : un circuit hiérarchique | RG-90 à RG-98 |
| La validation finale du dossier valide toutes ses mesures ; pas d'arbitrage mesure par mesure ; renvoi du dossier entier | PR 12 | Adri (15 déc.) | RG-90 à RG-98 |
| Confirmations qui rappellent les dépassements, les montants à vérifier et le motif du renvoi | PR 29 | validé pendant l'audit UX | RG-90 à RG-98 |
| Parcours CODIR : tâche du moment, points d'attention NR, « En attente de la DRH », « Valider 1 dossier » | PR 39 | Adri (17 déc.) : points A, B, C, D, F, G retenus ; H et I en attente | RG-90 à RG-98 |
| Validation en lot | PR 2 | — | RG-97 |

## 7. Accueil, écrans, reportings

| Fonctionnalité | Origine | Décisions | Règles |
|---|---|---|---|
| Accueil par profil, avec un tableau de bord par périmètre (mesures, RVI, PVPA, égalité pro) | PR 2, PR 4, PR 15 | Adri : 4 grandes cartes, et une barre « XXX € / YYY € (%) » à la place de enveloppe / consommé / restant | — |
| Revue salarié par salarié (« à examiner », « sans mesure ») | PR 2, PR 15, PR 27 | Adri | RG-45 à RG-46 |
| Propositions (les validations y sont fusionnées), en cartes sur téléphone | PR 15, PR 32 | Adri | — |
| Fiche salarié : historique sur 5 ans, nuage GF/NR selon l'âge (anonyme pour les managers) | PR 1 | Adri | — |
| Annonces : texte préparé et entretien noté | PR 2, PR 25 | — | RG-110 à RG-115 |
| Reportings et bilan ; exports SI RH (Ariel ACR, EVIC, FG Non Stat) préparés dans le modèle, sans bouton dans l’écran (remplacés le 19 déc. par l'écran Bordereaux et faits générateurs, RG-160) | PR 1, PR 8, PR à venir | Adri : les fichiers d'export seront traités plus tard ; codes motif à confirmer. Adri (17 déc.) : retrait des exports par copier-coller du bilan, une fonction d'export dédiée viendra | RG-110 à RG-115 |
| Recherche (Ctrl K) et tiroir Aide, à la place de l'assistant | PR 2 | Adri : l'assistant faisait « trop IA » | — |
| Pas de textes explicatifs dans l'application | règle transversale | Adri (14 déc.) | — |

## 8. Design et navigation

| Fonctionnalité | Origine | Décisions | Règles |
|---|---|---|---|
| Couleurs EDF (marine, bleu, orange), police Archivo | PR 10 | Adri (14 déc.) : piste A | — |
| Charte graphique EDF (février 2025) : logotype EDF (Turbine seule dans le rail et en favicon), couleurs de la charte (bleus #001A70 et #1057C8, orange #FE5815, vert #307A10, gris #333333, #E0E0E0 et #F8F7F7), police EDF 2020 si installée sinon Arial, à la place d'Archivo | PR à venir | Adri (18 déc.) : intégrer le logo, les couleurs et la typographie de la charte sans rien changer au design ni aux fonctionnalités. *Choix par défaut* : logo vectoriel repris du PDF de la charte, tout en blanc en thème sombre (déclinaison « fond dense ») ; police EDF 2020 non empaquetée (fichiers non fournis), Arial étant la police de secours de la charte ; textes orange gardés plus foncés (#B23D0A) pour le contraste ; thème sombre inchangé hormis l'orange | — |
| Menu à gauche façon Panorama, avec la campagne et les jalons, et un rail d'icônes entre 1024 et 1499 px | PR 15 | Adri (15 déc.) : la barre haute est rejetée | — |
| Paramètres avant la refonte du 17 décembre : 11 rubriques, une adresse par rubrique, menu épinglable | PR 9, PR 31 | Adri (14 déc.) : menu Campagne · Mesures · Enveloppes · Exceptions · Alertes · Référentiels · Administration | — |
| Téléphone : page à la largeur de l'écran, barre et frise corrigées | PR 11, PR 32 | — | — |
| Accessibilité : tableaux défilants au clavier, boutons nommés, erreurs annoncées (0 défaut axe) | PR 30 | — | — |
| Audit UX, lots P2 et P3 (textes, compteurs, accueils, écrans secondaires) | PR 24 à 34 | validé pendant l'audit UX | — |
| Nom REMCO (titres et libellés visibles) ; page de mot de passe de la démo au style premium : vidéo de cyclistes en fond et effets 3D, peloton dessiné si la vidéo ne charge pas (`demo/page.ts`, `demo/relief.ts`, `demo/peloton.ts`, `public/connexion/`, indépendants de Vercel) | PR 48, PR 50, PR 51 | Adri (17 déc.) : l'outil s'appelle REMCO ; page de connexion premium et animée, avec des vélos du Tour de France en fond (PR 50, qui remplace le vélo 3D de la PR 48). *Choix par défaut* : renommage visible seulement (dépôt, projet d'hébergement et clés du navigateur inchangés) ; peloton dans un col au coucher du soleil, maillots jaune, vert et à pois sans logo officiel ; dessiné en code, sans bibliothèque ni image, image fixe si « réduire les animations ». Adri (17 déc.) : une vraie vidéo libre de droits derrière, avec des effets 3D (PR 51). Vidéo fournie par Adri (fichier Pexels n° 5790281 d'après son nom), ramenée à une boucle de 15,5 s en 1600×900, sans son (5,5 Mo). *Choix par défaut* : voile marine pour la lisibilité, carte qui s'incline vers la souris avec un reflet, parallaxe du fond et du titre, flottement lent sur téléphone, médias de `/connexion/` servis sans mot de passe | — |

### Audit UX du 17 décembre 2026

Les changements ci-dessous ont été cumulés jusqu’à `ux/lot-7-recette` puis intégrés dans `main`, en conservant les évolutions parallèles des PR 47 à 50. Les numéros des lots désignent les étapes de réalisation. Les priorités et les contrôles sont suivis dans [l’audit](../docs/AUDIT.md).

| Fonctionnalité | Origine | Décision ou comportement | Règles |
|---|---|---|---|
| P4 · Paramètres | [ecde5178](https://github.com/Crookix/REM/commit/ecde51782da824e6bac94cbc287fd7ad7cc69240) | 12 rubriques en quatre catégories. Navigation latérale ou sélecteur selon la largeur et l’épinglage du menu. | Interface |
| P1 · Lot 1 · Accueil | [45b15cf2](https://github.com/Crookix/REM/commit/45b15cf2f05137f8a4a294103b80ca625fc20018) | Une action principale selon le profil et l’avancement. Les accès permanents aux propositions et aux reportings restent dans le menu. Confirmation avant transmission. | Interface |
| P1 · Lot 2 · Fiche salarié | [e83bf3c5](https://github.com/Crookix/REM/commit/e83bf3c53cb8383c81a606e6642b8e6118d8c030) | Regrouper les repères, la proposition et son impact. « Sans mesure » permet de marquer le salarié comme examiné. | Interface |
| P1 · Lot 2 · Lisibilité | [3fce584d](https://github.com/Crookix/REM/commit/3fce584d217d97d67c8c6c1d1e75de3abf46d074) | Adri a demandé de retirer les onglets supérieurs et d’aligner les deux primes, montants, taux et curseurs compris. | Interface |
| P1 · Textes secondaires | [76862ca9](https://github.com/Crookix/REM/commit/76862ca95ce4c73f7f6b08d5c964f939d42a85db) | Réserver la bordure et le retrait des sous-menus à la navigation pour supprimer les traits parasites dans REM. | Interface |
| P1 · Parcours par rôle | [a06ad9b5](https://github.com/Crookix/REM/commit/a06ad9b59b0b3940d70ef928f31098ea1514f6d7) | Distinguer consultation et répartition des enveloppes, limiter les boutons concurrents, retirer les doublons et écarter les salariés exclus de la liste à examiner. | Interface |
| P4 · Titres des catégories | [a299b9d7](https://github.com/Crookix/REM/commit/a299b9d75a93fd77148890df59dfa394cdbc69c6) | Adri a demandé de mieux distinguer les catégories. Titres bleus en gras dans le menu, catégorie active en blanc gras sur le bandeau marine. | Interface |
| P4 · Menu des Paramètres sans gras | PR 62 (18 déc.) | Adri a demandé de retirer le gras des Paramètres : catégories et rubriques en poids normal dans le menu latéral, rubrique sélectionnée seulement soulignée (sans filet bleu). | Interface |
| P4 · Montants des Bilans plus doux | PR 62 (18 déc.) | Adri trouvait les montants de Bilans et analyses trop agressifs (bleu foncé). Chiffres de synthèse en couleur de texte, demi-gras et un peu plus petits ; les filets de couleur des cartes restent. | Interface |

### Priorité 2 · Sécuriser la validation

| Fonctionnalité | Origine | Décision ou comportement | Règles |
|---|---|---|---|
| Comparaison par salarié au dernier retour | [78082e25](https://github.com/Crookix/REM/commit/78082e25e3b351bae62ec95ae404a968cdc2be0b) | Valeur, date, priorité, plage et type de mesure. Le type détaillé est comparé quand il est disponible dans les deux versions. | Dossier d’équipe |
| Retransmission à l’identique | [78082e25](https://github.com/Crookix/REM/commit/78082e25e3b351bae62ec95ae404a968cdc2be0b) | Choix d’implémentation à confirmer en recette. Accord explicite du manager et inscription dans l’historique. | Transmission |
| Contrôles et destinataire | [78082e25](https://github.com/Crookix/REM/commit/78082e25e3b351bae62ec95ae404a968cdc2be0b) | Les blocages sont vérifiés avant confirmation et à l’envoi. Les avertissements restent informatifs. La dernière étape est identifiée dans le circuit. | Validation |

### Priorité 3 · Tableaux de bord

| Fonctionnalité | Origine | Décision | Règles |
|---|---|---|---|
| Accueil manager | [1b5e8ce2](https://github.com/Crookix/REM/commit/1b5e8ce246b20b2ef9b54665df415e0afe2b3fee) | Tâches et alertes avant la revue. Les jauges regroupent les enveloppes, y compris les NR. Un seul récapitulatif de validation. | Interface |
| Pilotage | [1b5e8ce2](https://github.com/Crookix/REM/commit/1b5e8ce246b20b2ef9b54665df415e0afe2b3fee) | Trois points d’attention visibles puis liste dépliable. Avancement, consommation des enveloppes et analyses détaillées à la demande. | Interface |

### Priorité 5 · Vocabulaire

| Fonctionnalité | Origine | Décision | Règles |
|---|---|---|---|
| Bilans et analyses | [a910f460](https://github.com/Crookix/REM/commit/a910f460a3db53599f3c4a752b13ab50886ce77c) | Le menu et la page partagent le même titre. La recherche reconnaît aussi « Reportings ». | Interface |
| Circuit de validation | [a910f460](https://github.com/Crookix/REM/commit/a910f460a3db53599f3c4a752b13ab50886ce77c) | Le manager transmet ses propositions. Le valideur valide le dossier ou choisit « Demander une correction ». Les filtres indiquent « En validation » et « À corriger ». | Interface |
| Annonces et alertes | [a910f460](https://github.com/Crookix/REM/commit/a910f460a3db53599f3c4a752b13ab50886ce77c) | « Marquer comme annoncée », « Annuler le marquage » et « Voir les alertes concernées » précisent les actions. | Interface |

### Lot 7 · Recette des priorités 1 à 5

**Isolation des données et des droits simulés (18 décembre)** : décision d'Adri de repartir d'une démo cohérente, sans anciens noms RH. Nouveau stockage public dédié, aucun import ou accès d'entreprise, habilitations et journal de simulation intégrés au même état que les salariés. Les imports locaux reconstruisent les droits simulés, la remise à zéro les réinitialise ; les droits réels du serveur restent inchangés. Anciennes clés conservées mais non migrées. [Règle RG-104](../docs/technique/02-regles-metier.md) et [recette](../docs/RECETTE.md).

**Déconnexion (18 décembre)** : commande accessible à tous les profils en bas du menu. La version publique expire le cookie et revient à l'écran de connexion par mot de passe ; les données fictives ou importées conservées localement ne sont pas effacées. Dans la version d’entreprise, la commande termine la session REM et, si possible, la session SSO. Reprise de la garde de démo de `main` sur la branche de recette, sans fusion. [Recette et inventaire](../docs/RECETTE.md).

**Lisibilité transversale (18 décembre) :** séparation complète des classes de navigation et de texte secondaire pour éliminer les petits filets et retraits parasites sur les fiches et les autres écrans. Les filets utiles du menu sont conservés. [Contrôles de non-régression](../docs/RECETTE.md).

Le [compte rendu de recette](../docs/RECETTE.md) porte sur [ad86a8f3](https://github.com/Crookix/REM/commit/ad86a8f3799b14e5bd7b04483a7b5fc991bb99a2). Il répertorie les scénarios, les écarts et les critères de reprise. Les six écarts ont été corrigés le 18 décembre. L’envoi depuis la fiche restitue le focus, les exceptions de la campagne active clôturée sont en lecture seule, les deux commandes de remise à zéro exigent une confirmation, et les contrastes, le libellé du lien d’accueil et la navigation des paramètres ont été corrigés. PV-31 : clôture manuelle réservée au profil RH, date facultative sans déclenchement automatique ; confirmation avec récapitulatif des dossiers non finalisés. Les autres transitions restent à préciser.

## 9. Droits

| Fonctionnalité | Origine | Décisions | Règles |
|---|---|---|---|
| Rôles Direction, CODIR, chef de service, manager, RH, administrateur ; cumul de rôles avec un rôle actif | PR 19 | Adri (15 déc.) : plus de « coordination ». Seul l'administrateur donne des droits | RG-121 à RG-126 |
| Droits sur un périmètre : Vue (lecture) ou Saisie | PR 19 | Adri | RG-121 à RG-126 |
| Écran Droits : un seul champ Salarié, pas de retrait de ses propres droits, matrice en lecture | PR 19, PR 38 | Adri (17 déc.) | RG-121 à RG-126 |
