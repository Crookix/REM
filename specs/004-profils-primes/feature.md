# Fonctionnalité : profils de primes

**Dossier** : `specs/004-profils-primes`
**Créée le** : 18 décembre 2026
**Statut** : spec et points tranchés le 18 déc. (PR 57), codée le 18 déc. (lot 2, PR à valider). Le 19 déc., Adri demande de pré-créer les profils d'après la codification DATA : voir la [spec 005](../005-codes-data/feature.md)
**Demande de Clara (18 déc. 2026)** : « Enlève prime performance et exceptionnelle, j'ai tous ces dispositifs. Il faut que les RH puissent cocher, ajouter les primes avec les taux (exemple PVPA). » Puis : « Chaque profil de salarié a le droit à des primes. Les RH doivent pouvoir créer un profil, exemple Cadre au forfait jours, et sélectionner à quelle prime il a le droit (ex. RPC et PVPA), un autre profil Cadre 99 (RPEM et PVPA ou JDD). C'est presque une nouvelle fonctionnalité, et on pourrait enlever les exceptions. »

Elle complète la [spec 003](../003-referentiel-parametres/feature.md) : la liste des primes et leurs taux viennent du fichier Paramètre (tableau `Tx_RVI`). Les mentions *[Existant]*, *[Décidé]* et *[À valider]* distinguent ce que fait le code, ce que Clara a tranché et les hypothèses.

## Existant (18 déc. 2026)

- *[Existant]* Deux natures de prime : `pp` et `pe`. Dans la démo, elles s'appellent « Prime de performance » et « Prime exceptionnelle ». Après un import RH, les enveloppes et les mesures deviennent « RVI » et « PVPA ». La fiche de Paramètres › Mesures salariales garde pourtant les anciens titres (`REGLE_KEYS`).
- *[Existant]* La RVI prend le taux du dispositif du salarié (« Dispositif de RVI » de l'extraction, `RVI_TAUX`). La PVPA a un seul taux de pré-remplissage.
- *[Existant]* Les JDD sont comptés dans l'enveloppe PVPA. L'éligibilité suit le forfait jours ou une exception RH (RG-50, RG-51).
- *[Existant]* Paramètres › Exceptions salariés et le bloc « Exceptions » de la fiche. Les RH y posent deux genres : l'éligibilité aux JDD et l'exclusion de la campagne (RG-50 à RG-57).

## Décisions de Clara (18 déc. 2026)

| Sujet | Décision |
|---|---|
| « Prime de performance » et « Prime exceptionnelle » | Supprimées partout, démo comprise. On parle des dispositifs eux-mêmes |
| Liste des primes | Celle du fichier (RPC, RPM, RPEM, PAC, PC2A, ICH, PVPA), avec taux et taux maximum ; les RH peuvent **créer** une prime absente du fichier |
| Profils | Créés par les RH ; chaque profil coche les primes auxquelles il donne droit |
| Accès du manager | Toute prime cochée dans le profil du salarié est proposable par le manager. Si la PVPA et les JDD sont cochés, les deux sont possibles |
| Rattachement d'un salarié | Règle sur l'extraction, appliquée à l'import, et correction par les RH salarié par salarié |
| Enveloppes | Deux, comme aujourd'hui : RVI (tous les dispositifs) et PVPA ; suivi détaillé par dispositif dans les tableaux de bord |
| Exceptions | Écran et bloc supprimés |
| Exclusion de la campagne | Supprimée : un salarié sans prime reste ouvert aux NR et augmentations |

## Ce qui sera fait

1. **Catalogue des primes** *[Décidé]* dans Paramètres › Mesures salariales : une ligne par prime (nom, enveloppe RVI ou PVPA, taux, taux maximum, code d'export). Il est rempli par l'import du fichier Paramètre (spec 003). Les RH et l'administrateur peuvent ajouter une prime. Les JDD figurent dans le catalogue, avec l'enveloppe PVPA.
2. **Profils** *[Décidé]* dans Paramètres : nom, règle de rattachement, primes cochées. Créer, renommer, modifier, supprimer, avec trace dans l'historique.
3. **Rattachement** *[Décidé]* : à l'import, chaque salarié reçoit le premier profil dont la règle lui correspond. Les RH peuvent ensuite changer le profil d'un salarié, depuis la fiche ou en lot depuis la liste des salariés. Une correction RH est conservée au réimport.
4. **Saisie du manager** *[Décidé]* : seules les primes du profil du salarié apparaissent. Le taux proposé par défaut est celui de la prime, et le taux maximum s'applique (RG-135 de la spec 003).
5. **Libellés** *[Décidé]* : « RVI » et « PVPA » pour les enveloppes, le nom du dispositif pour chaque prime. Plus de « Prime de performance » ni de « Prime exceptionnelle ».
6. **Suppression des exceptions** *[Décidé]* : l'écran Paramètres › Exceptions salariés, le bloc « Exceptions » de la fiche et l'exclusion de la campagne disparaissent.

## Règles proposées (à reporter dans `02-regles-metier.md`)

| Règle | Énoncé |
|---|---|
| RG-140 | Une prime a un nom, une enveloppe (RVI ou PVPA), un taux, un taux maximum et un code d'export. Les primes du fichier Paramètre sont créées ou mises à jour à l'import ; les RH et l'administrateur peuvent en ajouter. |
| RG-141 | Un profil a un nom, une règle de rattachement et une liste de primes. Seuls l'administrateur et les RH le gèrent, campagne non clôturée. |
| RG-142 | Profil d'un salarié : la correction RH si elle existe, sinon le premier profil, dans l'ordre de la liste, dont la règle correspond à l'extraction ; sinon aucun profil. |
| RG-143 | Le manager ne peut proposer à un salarié que les primes de son profil. Un salarié sans profil n'a droit à aucune prime ; il est signalé aux RH. Les NR, changements de GF et augmentations ne dépendent pas du profil. |
| RG-144 | Le montant d'une prime RVI ou PVPA s'impute sur l'enveloppe de la prime. Les JDD restent comptés en euros dans l'enveloppe PVPA (RG-52). |

RG-50, RG-51 (part « exception »), RG-53 à RG-57 et RG-74 seront retirées ou réécrites.

## Points tranchés par Clara (18 déc. 2026)

| Point | Décision |
|---|---|
| Critères de la règle d'un profil | Collège, forfait jours, dispositif de RVI, statutaire ou non statutaire, combinables (pas la codification DATA) |
| Profils livrés au départ | Aucun en version d'entreprise ; en démo, quelques profils fictifs (« Cadre au forfait jours » : RPC et PVPA ; « Cadre 99 » : RPEM, PVPA et JDD) |
| Dispositif de RVI de l'extraction absent du profil | Le profil fait foi ; l'écart est signalé aux RH |
| Primes déjà saisies qui sortent du profil | Conservées et signalées aux RH ; plus de nouvelle saisie sur cette prime |
| Exceptions déjà posées dans les campagnes enregistrées | **Effacées** des données à la mise à jour ; le forfait jours de l'extraction reste lu |
| « RPCC » de l'exemple | RPC |

## Démo publique

Le catalogue et des profils fictifs. Aucune donnée interne.

## Documents à mettre à jour avec le code

`specs/FEATURES.md` (lignes primes, JDD, exceptions), `specs/QUI-FAIT-QUOI.md` (§ 3.4 exceptions, nouveaux profils), `docs/technique/02-regles-metier.md`, `docs/PARCOURS.md`, `docs/AUDIT.md` si un écran disparaît, `docs/RECETTE.md`.

## Réalisé (lot 2, 18 déc.)

- Profils dans les données de l'application (`S.profils`, `S.profEmp`), communs à toutes les campagnes ; catalogue des primes = référentiel de la campagne (spec 003) avec une enveloppe par prime.
- Paramètres › Primes et profils remplace Exceptions salariés : catalogue (taux, taux maximum, rubrique, création d'une prime) et profils (règle, primes cochées, ordre). Référentiels et Mesures salariales renvoient vers cet écran.
- Fiche : bloc « Profil de primes » (choix du profil par les RH) ; seules les primes du profil sont affichées, avec le nom du dispositif. Tableau Primes : « Hors profil ». Accueil RH : nombre de salariés sans profil.
- Mesures internes inchangées : `pp` = enveloppe RVI, `pe` = enveloppe PVPA, `jd` = JDD. Une seule prime RVI et une seule prime PVPA par salarié : la première cochée dans son profil.
- Exceptions, exclusion, corrections de forfait jours et réglage « JDD ouverts à tous » supprimés ; anciennes données effacées au chargement.
- Démo : trois profils fictifs (« Cadre au forfait jours » RPC + PVPA ; « Cadre 99 » et « Exécution-maîtrise » RPEM + PVPA + JDD). Les non statutaires de la démo n'ont pas de profil.

## Tests prévus

- Rattachement : règle, ordre des profils, correction RH conservée au réimport, salarié sans profil.
- Saisie : prime hors profil refusée dans le modèle, pas seulement masquée ; PVPA et JDD tous deux possibles quand ils sont cochés.
- Création d'une prime par les RH, refus pour un manager, un lecteur ou un CODIR.
- Plus aucun libellé « Prime de performance » ni « Prime exceptionnelle ».
- Recette navigateur RH et manager, ordinateur et mobile, puis `python3 tests/recette-lot7.py`.
