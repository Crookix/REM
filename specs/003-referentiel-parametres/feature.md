# Fonctionnalité : référentiel issu de l'onglet Data de l'outil Reconnaissance

**Dossier** : `specs/003-referentiel-parametres`
**Créée le** : 18 décembre 2026
**Statut** : spec validée (PR 55), points tranchés (PR 57), codée le 18 déc. (lot 1, PR à valider)
**Demande de Clara (18 déc. 2026)** : « J'ai besoin d'intégrer tout un onglet data dans l'outil, comment peut-on faire ? » Fichier fourni : `Paramètre.xlsx`, copie de l'onglet « Data » de l'outil Excel Reconnaissance.

Ce fichier garde tout ce qui est décidé et fait pour cette fonctionnalité. Il est mis à jour à chaque étape. Les mentions *[Existant]*, *[Décidé]* et *[À valider]* distinguent ce que fait le code, ce que Clara a tranché et les hypothèses.

## Contenu du fichier

Une feuille, une vingtaine de tableaux de référence, aucune donnée personnelle. Dix sont des tableaux Excel nommés : `Tab_NR`, `Tab_Ech`, `Tab_GF`, `Tx_RVI`, `Tab_M3E`, `Tab_butée`, `Tab_Age`, `Code_ICH`, `CSP_EM`, `CSP_Cadre`. Les autres sont des blocs de cellules (année, SNB, plages M3E, pas NR moyen, plafond bas salaire, motifs d'anomalie, compteurs, liens).

## Existant (18 déc. 2026)

- *[Existant]* Plages M3E A à I (`PLAGES0`) : identiques au fichier (RG-70).
- *[Existant]* Taux de RVI par dispositif (`RVI_TAUX`, RG-74) : RPEM à 3,5 %, pas de PvPA.
- *[Existant]* Rubriques de paie écrites dans l'export (`RUB`) : 312, 92, 460, 583, sans la PvPA.
- *[Existant]* Salaire d'un statutaire lu dans la grille IEG 2027 (RG-60). Vérifié le 18 déc. : chaque montant de la grille vaut exactement `SNB 550,24 × Coeff_NR ÷ 100 × Coeff_Ech × 1,25` avec les coefficients du fichier. Seul le SNB diffère (fichier : 543,18 € pour 2026).
- *[Existant]* Seuils des primes (`SEUILS0`) : à vérifier au-delà de 15 %, refusé au-delà de 50 %, quel que soit le dispositif.
- *[Existant]* Anomalies RH en texte libre (RG-73), sans motif.

## Décisions de Clara (18 déc. 2026)

| Sujet | Décision |
|---|---|
| Valeurs qui font foi | Celles du fichier de paramétrage (ex. RPEM 2,5 %) |
| Mise à jour | Import du fichier chaque année, et saisie à l'écran toujours possible |
| Qui | Administrateur et RH |
| Managers | Ne voient pas les repères |
| NR mini et maxi par GF | **Bloque la saisie**, avec un message au manager |
| Taux maximum de RVI par dispositif | **Bloque la saisie** |
| Calcul du salaire | SNB × coefficients du fichier ; la grille IEG n'est plus la source |
| SNB | Celui du fichier (2026, 543,18 €) ; la revalorisation est fixée chaque année par les RH, ou par le fichier |
| Pas NR moyen (2,3 %) | Affichage RH seulement |
| Plafond bas salaire | Saisi par les RH ; salariés en dessous repérés côté RH avec leur nombre ; pas d'enveloppe dédiée |
| Tranches d'âge | Reportings, bilan et filtre RH |
| Macro-emplois ICH | Non repris (19 déc. : lus pour la clé d'intercomparaison seulement, spec 005, RG-157) |
| Unité → CSP | Exports de paie découpés par CSP ; CSP affiché côté RH |
| Motifs d'anomalie | Liste de motifs pour les RH et repérage automatique à l'import |
| Compteurs FG Ariel et JDD | Non repris |
| Rubriques de paie | Restent dans le code ; ajout de 34F pour la PvPA |
| Démo publique | Barèmes seulement : ni table unités → CSP, ni lien externe |

## Ce qui sera fait

1. **Référentiel de la campagne** *[Décidé]* : les valeurs du fichier sont rangées dans la campagne, avec les valeurs actuelles du fichier comme valeurs par défaut (comme `PLAGES0` aujourd'hui). Une nouvelle campagne créée « en reprenant le paramétrage » reprend le référentiel.
2. **Import du fichier** *[Décidé]* dans Paramètres › Référentiels, pour l'administrateur et les RH :
   - lecture dans le navigateur, sans envoi, comme l'import RH (`.xlsx` et `.xlsb`) ;
   - les tableaux nommés sont lus par leur nom et les blocs par leur titre (« Plage M3E », « Pas_NR_moyen », « Plafond Bas Salaire »…), pas par leur position ;
   - un bilan des changements (valeur avant, valeur après) est affiché, et rien n'est remplacé avant confirmation ;
   - un tableau absent ou illisible laisse la valeur en place et est signalé dans le bilan ;
   - l'import est noté dans l'historique de la campagne et peut être annulé (RG-120).
3. **Saisie à l'écran** *[Décidé]* : chaque valeur reste modifiable dans Paramètres, campagne non clôturée, avec trace dans l'historique.
4. **Barème des salaires** *[Décidé]* : `mensuel = SNB × Coeff_NR ÷ 100 × Coeff_Ech × (1 + majoration résidentielle)`, annuel × 13. L'écran « Grille des rémunérations » affiche la grille ainsi calculée. Le collage manuel d'une grille complète disparaît au profit des coefficients et du SNB.
5. **NR mini et maxi par GF** *[Décidé]* : une mesure qui ferait sortir le NR des bornes du GF visé est refusée, avec un message au manager.
6. **Taux maximum par dispositif** *[Décidé]* : RPC, RPM, PAC, PC2A et ICH 15 %, RPEM 6 %, PvPA 2,5 %. Une prime au-delà est refusée, avec un message.
7. **Taux de RVI** *[Décidé]* : valeurs du fichier (RPEM 2,5 %) et ajout de la PvPA (1 %). Le catalogue des primes et le droit de chaque salarié passent par les profils de la [spec 004](../004-profils-primes/feature.md).
8. **Pas NR moyen, plafond bas salaire** *[Décidé]* : affichés et modifiables dans Paramètres. Les salariés sous le plafond portent le motif « Bas salaire » côté RH, avec leur nombre dans les alertes.
9. **Tranches d'âge** *[Décidé]* : répartition des mesures par tranche dans les reportings et le bilan, filtre par tranche dans les listes RH.
10. **CSP** *[Décidé]* : chaque salarié reçoit son CSP d'après son unité et son collège ; les exports de paie sont produits par CSP ; le CSP s'affiche côté RH.
11. **Motifs d'anomalie** *[Décidé]* : liste de motifs dans « Signaler une anomalie », et repérage à l'import des motifs détectables.
12. **Rubrique 34F** *[Décidé]* ajoutée pour la PvPA dans l'export.

## Règles proposées (à reporter dans `02-regles-metier.md`)

| Règle | Énoncé |
|---|---|
| RG-130 | Le référentiel d'une campagne contient : SNB de base et son année, coefficients par NR (NR 30 à 370), coefficients par échelon (1 à 12), NR mini et maxi par GF (2 à 19), plages M3E, taux de RVI réglementaire et maximum par dispositif, pas NR moyen, plafond bas salaire, tranches d'âge, unités → CSP, motifs d'anomalie. |
| RG-131 | Seuls l'administrateur et les RH importent ou modifient le référentiel, campagne non clôturée. Le contrôle est fait dans le modèle, pas seulement en masquant l'écran. |
| RG-132 | L'import remplace seulement les tableaux reconnus, après confirmation d'un bilan. Il ne touche ni aux salariés ni aux mesures, mais recalcule les montants. |
| RG-133 | Salaire mensuel d'un statutaire = SNB × Coeff_NR ÷ 100 × Coeff_Ech × (1 + majoration résidentielle). La revalorisation annuelle du SNB (taux et date d'effet, RG-65) s'applique ensuite. |
| RG-134 | Une mesure dont le NR obtenu sort de [NR mini ; NR maxi] du GF obtenu est refusée. |
| RG-135 | Une prime RVI ou PVPA dont le taux dépasse le taux maximum du dispositif est refusée. Le plafond général (`SEUILS0.plafond`) reste appliqué : la limite la plus basse l'emporte. |
| RG-136 | Bas salaire : statutaire dont le salaire annuel est sous le plafond fixé par les RH. Repéré côté RH, aucune enveloppe. |
| RG-137 | Tranche d'âge d'un salarié : d'après son âge et `Tab_Age`. |
| RG-138 | CSP d'un salarié : `CSP_Cadre` pour un cadre, `CSP_EM` sinon, d'après le code de son unité. Les exports de paie sont produits par CSP ; un salarié sans CSP connu est signalé. |
| RG-139 | Motifs repérés à l'import : champ manquant, non statutaire, butée de plage (GF au maximum de sa plage), bas salaire, longue maladie. Les autres motifs sont posés par les RH. |

## Points tranchés par Clara (18 déc. 2026)

| Point | Décision |
|---|---|
| Majoration résidentielle | La colonne « Majoration résidentielle » de l'extraction ; 25 % si elle est vide |
| SNB lu dans le fichier | Le SNB de l'année du fichier (SNB A) devient le SNB de base. Le taux de revalorisation de l'année reste saisi par les RH : l'évolution donnée par le fichier est déjà comprise dans le SNB A |
| Salarié déjà hors des bornes NR de son GF à l'import | Ignoré : pas de signalement ; seules les nouvelles mesures sont bloquées (RG-134) |
| Base du bas salaire | Le salaire annuel calculé (mensuel × 13) |
| Colonnes ajoutées à l'import RH | « Unité (Code) » (pour le CSP) et « Date de début de longue maladie » (motif Long malade) |
| Liens des tutoriels (FRH et managers) | Affichés dans l'Aide de la version d'entreprise, modifiables par les RH ; aucun lien dans la démo publique |
| Table unités → CSP | Livrée par l'import du fichier seulement, jamais dans le code ; corrigeable à l'écran |

## Non repris

Macro-emplois ICH, compteurs FG Ariel et JDD, formules de l'outil Excel calculées sur « Mon équipe » (nombre d'éligibles, taux de structure, structure du manager), listes des mois et des pourcentages, liste des colonnes (déjà lue par l'import RH), « Mode d'outillage ».

## Démo publique

Barèmes seulement : SNB, coefficients, NR par GF, plages, taux de RVI, tranches d'âge, motifs. Pas de table unités → CSP, aucun lien externe (ni tutoriel), import du fichier désactivé comme l'import RH.

## Documents à mettre à jour avec le code

`specs/FEATURES.md`, `specs/QUI-FAIT-QUOI.md`, `docs/technique/02-regles-metier.md` (RG-60, RG-74 et RG-130 à RG-139), `docs/technique/10-points-a-valider.md`, `docs/PARCOURS.md`, `docs/RECETTE.md`.

## Réalisé (lot 1, 18 déc.)

- Référentiel par campagne (`src/domain/referentiel.ts`, `refC`) avec les valeurs du fichier 2026 par défaut ; barème calculé (`gridFromRef`), la grille IEG 2027 n'est plus utilisée que dans les tests.
- Paramètres › Référentiels : import du fichier Paramètre avec bilan, SNB et coefficients, barème, taux des primes (PVPA comprise), NR par GF, plages, repères RH, tranches d'âge, motifs, unités → CSP et liens d'aide (ces deux derniers hors démo publique). L'ancien collage de grille est retiré.
- Refus à la saisie : NR hors bornes, prime au-delà du taux maximum. Les taux de RVI de « Mesures salariales » renvoient vers Référentiels.
- RH : alerte « bas salaire » à l'accueil, filtre « Tranche d'âge » et « Signalement RH » dans Propositions, tableau par tranche d'âge dans le bilan, repères RH dans la fiche, motif à choisir en signalant une anomalie.
- Export SI RH découpé par CSP quand la table existe ; rubriques lues dans le référentiel (PVPA : 34F).
- Lecture vérifiée sur `Paramètre.xlsx` : les 12 parties sont reconnues (263 unités, 12 motifs, 2 liens).
- Démo : montant PVPA de Nadia Kerbrat ramené à 1 000 € (2,4 %), l'ancien montant dépassait le maximum de 2,5 %.

## Tests prévus

- Lecture du fichier : chaque tableau reconnu, tableau absent, fichier d'un autre type.
- Barème : la grille calculée avec SNB 550,24 retrouve la grille IEG 2027 au centime.
- Refus d'un NR hors bornes et d'un taux au-dessus du maximum, avec le message.
- Droits : un manager, un lecteur ou un CODIR ne peut ni importer ni modifier.
- Démo publique : pas de CSP, pas de lien, import refusé.
- Recette navigateur RH et manager, ordinateur et mobile, puis `python3 tests/recette-lot7.py`.
