# Fonctionnalité : codes DATA et profils pré-créés

**Dossier** : `specs/005-codes-data`
**Créée le** : 19 décembre 2026
**Statut** : lot 1 codé le 19 déc. (PR 71) ; lot 2 (B2, B11) codé le 19 déc. (PR 72) ; lot 3 (B5) codé le 19 déc. (PR 73) ; lot 4 (B6) codé le 19 déc. (PR 74) ; lot 5 (B7, B8) codé le 19 déc. ; restent B3, B4, B9, B10
**Demande d'Adri (19 déc. 2026)** : « voici le fichier initial, il faut intégrer (avec les codes DATA) les profils des salariés pour les prépositionner, et pré-créer les profils. Regarde la totalité de ce fichier car c'est celui-ci qu'on veut reproduire, propose-moi un plan si on a oublié des fonctionnalités. »

Le fichier source (« Outil Reconnaissance », classeur Excel avec macros) contient des données réelles : il n'est pas versionné et rien n'en est recopié ici. Plan complet : [Claude Doc](https://claude.ai/artifact/YNHktqAo4wyysuKWJdMP4z). Cette demande remplace la décision du 18 déc. de la [spec 004](../004-profils-primes/feature.md) (« pas la codification DATA » dans les règles de profil, « aucun profil livré en entreprise »).

## Codification DATA (17 positions)

| Pos. | Sens | Utilisé par REM |
|---|---|---|
| 1 | Population de référence des enveloppes (O/N) | signalement (B3 à venir) |
| 2 | Éligible aux mesures salariales (O/N) | blocage NR, GF, AI, RS |
| 3 | Dispositif de RVI : 2 RPEM, 3 RPM, 4 RPC, 5 PAC, 6 PC2A, 8 ICH ; N ou 1 sans | dispositif, profil |
| 4 | Autonomie : 0 aucune, 1 JDD, 2 PVPA | forfait jours, profil |
| 5-6 | Longue maladie (O1 neutralise RVI et PVPA) | blocage, signalement |
| 7 | 1 statutaire, 2 NS harmonisé, 3 NS non harmonisé | lu, non exploité (B4) |
| 8-9 | Sens à confirmer | non lu |
| 10 | NR acquis sur 3 ans | lu, non exploité (B6) |
| 11 | Maternité ou adoption (1) | signalement, avertissement si baisse de taux (RG-155) |
| 12 | Cadre ICH | signalement |
| 13 | Neutralise RVI, JDD et PVPA | blocage |
| 14 | Thésard | signalement |
| 15 | Parti ou blanchi | blocage de toute mesure |
| 16 | Détaché | signalement |
| 17 | Changement de dispositif | signalement |

## Lot 1 (19 déc.)

- *[Décidé]* Lecture de la colonne, profils pré-créés par combinaison dispositif × autonomie, règle de profil « dispositif + autonomie » (RG-152).
- *[Choix de Claude]* Le code fait foi sur la colonne « Dispositif de RVI » ; forfait jours : colonne forfait, puis code, puis collège.
- *[Décidé]* Blocages appliqués dans la même PR (RG-153), confirmé par Adri le 19 déc.

## Lot 2 (19 déc.) : B2 et B11

- *[Décidé]* Adri : « Ok on enchaîne » sur l'ordre du plan.
- *[Choix de Claude]* Maternité : avertissement sans blocage (le fichier initial colore la cellule, il ne bloque pas) ; repère RVI = taux modulé A-1, à défaut le taux réel ; PVPA = taux A-1 (RG-155).
- *[Choix de Claude]* Colonnes lues et montrées (RG-154).
- *[Décidé]* Adri (19 déc.) : la dotation RVI prend le taux individuel de chaque salarié, à défaut le taux du dispositif, comme le fichier (RG-156).
- *[À valider]* Projeter les masses sur les mois de la période DSN plutôt que sur le réglage « mois couverts ».

## Lot 3 (19 déc.) : B5, intercomparaison

- *[Décidé]* Adri : « attaque plutôt les intercomparaisons » (avant les bordereaux).
- *[Existant dans le fichier]* Zoom salarié : clé plage M3E (ou macro-emploi ICH) × tranche d'âge, case pour ignorer l'âge, table « Intercomparaison » EDF SA (onglet Graphiques : Code, Nb, D1, Q1, Med, Q3, D9), rien sous 10 salariés, salaire ETP avant et après attribution.
- *[Choix de Claude]* Bloc repliable « Intercomparaison du salaire fixe » dans la fiche, visible de tous ; sans table importée, échantillon de l'unité ; table fictive dans la démo ; « après » = fixe au 31 décembre de la projection (échelon et SNB compris, comme l'augmentation cumulée du fichier) (RG-157).

## Lot 4 (19 déc.) : B6, analyses

- *[Décidé]* Adri (« Ok ensuite ? ») : lot suivant du plan, les analyses qui vont avec l'intercomparaison.
- *[Existant dans le fichier]* Onglets Analyses et Graphiques : fréquence d'attribution des NR sur 3 ans (position 10 + NR de la campagne, population « O »), taux de promotion des attributions (NR des GF ÷ 2 ÷ effectif de référence), bénéficiaires par nombre de NR, différenciation des taux de RVI par tranche de 1 % et par plage, dispersion des montants (boîtes de Tukey), taux de RVI et JDD par plage × sexe. Priorités vide et P1 seulement.
- *[Choix de Claude]* Sections ajoutées en bas de « Bilans et analyses », sur le périmètre affiché, visibles de tous les profils qui ont l'écran ; un sélecteur de dispositif pour la RVI ; NR stratégiques non comptés ; collège déduit du GF sans colonne Collège (12 et plus cadre, 8 à 11 maîtrise) ; le suivi du consommé par collège (haut de l'onglet Analyses) reste dans le suivi des enveloppes, il dépend de B4 (RG-158).

## Lot 5 (19 déc.) : B7 et B8, bordereaux et faits générateurs

- *[Décidé]* Adri (« Ok quelle est la suite ? ») : lot suivant du plan.
- *[Existant dans le fichier]* Macros « Bordereaux CS » et « FG EVIC JDD » : pour chaque date de CSP choisie, BRD AC, RD AC, BRD REC, RD REC, BRD LM (et RD LM vide) par population (Exé-Maîtrise, Cadres, Cadres ICH ; ICH = position 12, cadre = GF > 11) ; ACR (N03 au choix au 1er janvier, G22 GF ADP) et ACRNS (G45, G46) numérotés par un compteur ; EVIC (période DSN) et JDD (9Z14, jours × 7, 15 jours au plus) numérotés par un second compteur ; parti, blanchi, primes neutralisées et longue maladie O1 exclus ; NR et GF de mobilité ignorés. Les managers n'éditent pas les faits générateurs.
- *[Choix de Claude]* Écran « Bordereaux et faits générateurs » dans Paramètres › Campagne, RH seulement (Direction en lecture) ; mesures validées seulement ; un classeur .xlsx par session, un onglet par bordereau non vide ; date d'effet des NR au choix = date de la mesure (règle des mesures), 1er janvier à défaut ; RD LM non repris (vide dans le fichier) ; numéro qui avance après chaque téléchargement ; codes motif par défaut repris du fichier (RG-159, RG-160).
- *[À valider]* G46 pour l'AI professionnalisation ; motifs des mobilités ; date « 04/01 » des JDD (jour et mois lus comme 4 janvier).

## Fonctionnalités du fichier absentes de REM (à arbitrer)

- **B1** Blocages complets du code (au-delà du lot 1 : population de référence, détachement).
- **B2** Maternité : avertissement si le taux baisse par rapport à l'an dernier (lot 2).
- **B3** Population de référence : seuls les salariés « O » comptent dans la masse des enveloppes.
- **B4** Enveloppes par collège, taux notifié, NS harmonisés, bas salaires.
- **B5** Intercomparaison : clé plage M3E × tranche d'âge de 5 ans, déciles (lot 3).
- **B6** Analyses : NR sur 3 ans, promotions par collège, RVI par tranche de 1 % et par plage, boîtes à moustaches, plage × sexe (lot 4 ; consommé par collège avec B4).
- **B7** Bordereaux par CSP (exécution-maîtrise, cadres, cadres ICH) (lot 5).
- **B8** Faits générateurs numérotés (ACR, ACRNS, EVIC, JDD). (lot 5)
- **B9** Seconde ligne d'un salarié et ajout manuel d'un salarié.
- **B10** Purge des données le 15 avril de l'année suivante (RGPD).
- **B11** Colonnes non lues : commentaire 2, taux modulé RVI N-1, taux individuel, dates DSN, date de CSP (lot 2).
