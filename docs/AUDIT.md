# Audit de REM, décembre 2026

Audit de la version React portée depuis la maquette (PR 1), puis refonte. Données de démonstration uniquement.

## Suivi du 18 décembre 2026

**Intégration dans main :** les lots UX cumulés et les correctifs de recette sont réunis avec les changements parallèles de REMCO (PR 47 à 50). Les 197 tests automatisés, les 14 contrôles navigateur et les trois builds passent. Voir [RECETTE.md](RECETTE.md) pour le périmètre et les limites de vérification.

**Isolation démo/RH :** l'ancien stockage des droits simulés, indépendant des salariés, pouvait réafficher des noms d'un ancien import. Les habilitations simulées sont désormais incluses dans l'état métier et reconstruites lors d'un import ou d'une remise à zéro confirmée. La démo publique a un espace de stockage distinct et n'ouvre ni import ni session d'entreprise. Les anciennes clés ne sont pas effacées et les droits réels du serveur ne changent pas. Voir [RECETTE.md](RECETTE.md).

**Filets parasites :** les classes des sous-menus et des textes secondaires sont désormais distinctes (`menu-subnav` et `text-note`) dans toute l’application. Les filets du menu restent intentionnels ; les libellés de fiche, notamment le JDD et le temps de travail, n'héritent plus de leur bordure ni de leur retrait. Le sélecteur global historique `.sub` est encore présent sur `main` au moment de ce correctif ; la branche de recette avait déjà limité sa portée. Voir [RECETTE.md](RECETTE.md).

Les six écarts A1 à A6 du lot 7 sont corrigés et vérifiés sur `ux/lot-7-recette`. Voir la [contre-recette](RECETTE.md). Les résultats de la recette initiale sont conservés ci-dessous. La règle de clôture PV-31 a été précisée le 18 décembre : date indicative facultative, clôture manuelle réservée aux RH, confirmation avec état des dossiers, sans validation implicite.

## Suivi du 17 décembre 2026

Le [registre des fonctionnalités](../specs/FEATURES.md) relie les changements à leurs commits. La branche `ux/priorite-2-validation` reprend la priorité 1 et ajoute la sécurisation du circuit ([78082e25](https://github.com/Crookix/REM/commit/78082e25e3b351bae62ec95ae404a968cdc2be0b)). La branche `ux/priorite-3-tableaux-de-bord` ajoute la refonte des accueils ([1b5e8ce2](https://github.com/Crookix/REM/commit/1b5e8ce246b20b2ef9b54665df415e0afe2b3fee)). Les constats de l’audit initial sont conservés plus bas.

| Priorité | État sur cette branche | Périmètre |
|---|---|---|
| 1 · Simplifier les parcours métier | Réalisée, lots 1 et 2 | Actions par profil, fiche salarié, suppression des doublons et distinction entre suivi et configuration. |
| 2 · Sécuriser la validation | Réalisée, lot 3 | Comparaison avant/après, retransmission sans changement, identification des corrections, alertes et prochain destinataire. |
| 3 · Alléger les tableaux de bord | Réalisée, lot 4 | Présenter les tâches et anomalies avant l’avancement, les enveloppes et les analyses. |
| 4 · Réorganiser l’administration | Réalisée, périmètre du lot 5 | Quatre catégories, douze rubriques, accès adapté à la taille de l’écran et titres distincts. |
| 5 · Harmoniser le vocabulaire | Réalisée, lot 6 | Bilans et analyses, demandes de correction, annonces, alertes et statuts de validation. |

### Vérifications réalisées

- P5 · La branche `ux/priorite-5-vocabulaire` reprend la priorité 3 et harmonise les libellés ([a910f460](https://github.com/Crookix/REM/commit/a910f460a3db53599f3c4a752b13ab50886ce77c)). Les 145 tests, le contrôle TypeScript et la compilation Vite passent. Sur données de démonstration à 390 et 1 366 px, Chromium a vérifié la recherche des bilans avec les deux intitulés, le filtre des alertes RH, la demande de correction, le marquage d’une annonce et son annulation.

- P3 · 145 tests réussis, contrôle TypeScript et compilation Vite. Dans Chromium, 15 profils de démonstration vérifiés à 390, 768 et 1 366 px. Contrôles de l’ordre des sections, du dépliage des analyses et des débordements horizontaux. Navigation vers les enveloppes vérifiée sur ordinateur pour un manager et un profil RH.

- P2 · 145 tests réussis, contrôle TypeScript et build Vite. Les tests de parcours vérifient le refus sans accord, la retransmission confirmée, les changements et retraits de prime et la priorité manquante. Sur données de démonstration à 390 et 1 366 px, Chromium a vérifié la case obligatoire, l’annulation, la comparaison et la transmission après correction. Les décisions des valideurs ont été simulées dans le modèle.

- Les [tests d’accueil](../tests/actions-accueil.test.ts) couvrent les six états du manager et les actions des profils de pilotage. La suite compte 141 tests réussis après la retouche des catégories.
- Lors de la finalisation de P1, Chromium a contrôlé 103 vues par largeur sur 12 profils de démonstration à 1 366 et 390 px. Aucune vue contrôlée ne présentait plusieurs boutons principaux. Les six états du manager ont également été vérifiés aux deux largeurs.
- Après la retouche des paramètres, les titres ont été contrôlés en thème clair et sombre sur ordinateur et mobile.

**Lot 7 · [Recette complète](RECETTE.md) exécutée sur ad86a8f3. Fusion déconseillée en l’état.** Les 177 tests existants et les 375 contrôles de vue passent. Les deux cycles de campagne se terminent après actualisation. L’envoi depuis la fiche bloque l’écran. Les exceptions peuvent encore modifier l’effectif après clôture et l’effacement d’un import ne demande aucune confirmation. Trois écarts de lisibilité et d’accès sont également documentés. À cette date, les correctifs restaient à réaliser et à vérifier (voir le suivi du 18 décembre).

## En bref — audit initial

L’outil faisait tout, mais il le montrait à tout le monde de la même façon : huit écrans identiques pour cinq profils, un tableau de saisie très dense, un « assistant » en forme de chat, et peu de repères sur ce qu’il restait à faire. La refonte garde toutes les fonctions et réorganise le travail autour de ce que chaque profil doit faire maintenant.

Ce qui change le plus :

1. **Un accueil par profil.** Le manager voit son avancement, ses tâches et ses enveloppes ; la direction voit ce qui l’attend à l’arbitrage ; les RH voient leurs contrôles et la préparation de campagne.
2. **La revue salarié par salarié.** On propose dans la fiche, on passe au suivant, on peut noter « pas de mesure cette année ». Un salarié est « examiné » quand il a une proposition ou cette mention : rien n’est oublié.
3. **L’arbitrage par salarié, en lot.** La direction valide d’un coup les mesures sans alerte RH, et une par une celles qui demandent une justification. Les RH marquent conformes en lot.
4. **Les annonces suivies.** Un écran dédié prépare le texte d’annonce et note les entretiens faits, y compris pour les salariés sans mesure.
5. **Moins « IA ».** Le chat est remplacé par une recherche (Ctrl K ou /), une aide fixe et des boutons qui préparent les textes (point d’arbitrage, relance, annonce) à relire avant de copier.

## Constats et corrections

Gravité : 4 bloquant, 3 majeur, 2 mineur, 1 cosmétique.

### Parcours et ergonomie

| Constat | Gravité | Correction |
|---|---|---|
| Même navigation pour tous ; le manager voyait Enveloppes, Admin, Bilan sans en avoir l’usage. | 3 | Navigation par profil, libellés propres (« Mes propositions », « Décisions », « Arbitrage »). |
| Aucun point d’entrée : on arrivait sur un tableau de 9 colonnes. | 3 | Accueil par profil avec une action principale et une liste « À faire ». |
| Impossible de savoir qui n’a pas été examiné : un salarié sans mesure ressemblait à un oubli. | 3 | Notion d’examen, mention « Pas de mesure cette année », filtre « Où en est le salarié ». |
| Décisions présentées mesure par mesure, sans regrouper le salarié. | 2 | Arbitrage groupé par salarié avec sa situation, son commentaire et l’impact. |
| Valider 20 mesures = 20 clics et 20 confirmations. | 3 | Sélection en lot limitée aux mesures sans alerte ; total NR et € affiché avant de valider. |
| Rien après la décision : les annonces n’étaient pas suivies. | 2 | Écran Annonces : texte prêt à relire, entretien noté fait, rappel des salariés sans mesure. |
| Calendrier de campagne peu visible. | 2 | Frise graduée (un cran par semaine) en haut de chaque écran et sur l’accueil. |
| Assistant conversationnel : réponses non vérifiables, ton « IA ». | 2 | Recherche, aide toujours au même endroit, textes préparés à partir des données. |
| Colonnes et badges redondants (statut répété dans chaque onglet). | 1 | Colonnes retirées quand l’onglet dit déjà le statut. |

### Accessibilité (WCAG 2.2 AA)

| Constat | Gravité | Correction |
|---|---|---|
| Contour des champs à 1,37:1 sur blanc (1.4.11). | 3 | Contour `--edge` à 3,3:1. |
| Bleu « proposé » des jauges à 1,47:1 sur la piste (1.4.11). | 3 | Bleu moyen `#6886d9` à 3,2:1 ; 3,6:1 en sombre. |
| Texte blanc sur bleu en mode sombre à 3,5:1 (1.4.3). | 3 | Bleu d’action sombre `#3d63d6` à 5,3:1. |
| Tiroir et fenêtres sans piège de focus ni retour du focus (2.4.3). | 3 | Piège de focus, `inert` sur le reste de la page, retour au déclencheur, Échap. |
| Changement de salarié dans la fiche sans annonce ni focus (4.1.3). | 2 | Focus sur la première commande de la proposition, titre lu. |
| En-têtes de tableau en `div` (Enveloppes) (1.3.1). | 2 | Vrais tableaux avec légende et en-têtes. |
| Ordre des titres et repères en double (1.3.1). | 1 | Corrigés ; axe-core ne relève plus rien sur 5 profils × 8 écrans. |
| Information donnée par la couleur seule (dépassement, statut). | 2 | Texte explicite (« Dépassement de 1 NR »), formes distinctes dans les pastilles. |

### Design

- **Règle de couleur tenue partout** : bleu plein = validé, bleu moyen = proposé en attente, orange = dépassement de dotation et rien d’autre, ocre = alerte RH. L’orange qui marquait « modifié après envoi » est devenu neutre ; la pastille « Validé » passe du vert au bleu plein ; le bilan utilise des gris pour ne pas laisser croire à une validation.
- **Jetons** en `light-dark()` dans des couches CSS (`tokens`, `base`, `layout`, `components`, `views`, `utilities`) ; plus de couleurs ou d’espacements écrits en dur dans les écrans neufs.
- **Tableau des propositions** tenu dans un écran de portable (1440 px) sans défilement horizontal.
- **Geist** auto-hébergée (plus d’appel à Google Fonts).

### Code et sécurité

| Constat | Gravité | Correction |
|---|---|---|
| Années 2026 et 2027 écrites en dur dans plusieurs fichiers. | 3 | `src/domain/calendar.ts` : année des données et date du jour en un seul endroit. |
| Police chargée depuis Google (fuite d’adresse IP, dépendance réseau). | 2 | `@fontsource-variable/geist` empaquetée. |
| Pas de politique de sécurité du contenu. | 2 | En-tête CSP stricte dans `public/_headers` (aucun script externe, pas d’`eval`). |
| Jetons de couleur supprimés encore utilisés par les graphiques. | 3 | Corrigé pendant la refonte et vérifié par script. |
| Fonctions nouvelles sans tests. | 2 | `tests/parcours.test.ts` : examen, avancement, lots, annonces, repères, étapes. |

## À faire ensuite

- **Stockage** : tout est dans `localStorage`. Avant des données réelles, prévoir un serveur avec authentification et droits par périmètre ; ne jamais y mettre l’extraction RH en clair.
- **NNI dans l’adresse** (`#fiche-NNI`) : acceptable en démo, à remplacer par un identifiant opaque en production.
- **Poids** : le lecteur Excel (420 ko) est déjà chargé à la demande ; le reste tient en 125 ko compressés.
- **Tests utilisateurs** : faire passer la revue complète à deux managers et un membre de la direction, chronométrer, noter les hésitations.
