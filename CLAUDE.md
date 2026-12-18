# REM : consignes pour Claude Code

Le README décrit le projet, son organisation et les commandes (`npm run dev`, `npm test`, `npm run build`).

## gstack

Le projet utilise les skills de [gstack](https://github.com/garrytan/gstack) (pack par défaut « Core-10 ») : `/office-hours`, `/autoplan`, `/plan-ceo-review`, `/plan-eng-review`, `/review`, `/qa`, `/gstack-ship`, `/careful`, `/freeze` et `/unfreeze`.

- **Sessions cloud (claude.ai/code)** : le hook `.claude/hooks/install-gstack.sh` installe gstack au démarrage dans `~/.claude/skills/gstack`, dans la version fixée en tête du script. Si l'installation échoue, la session démarre quand même ; le journal est dans `/tmp/gstack-install.log`.
- **En local** : installer gstack une fois sur la machine (Git et [Bun](https://bun.sh/) requis), puis relancer Claude Code :

  ```bash
  git clone --single-branch --depth 1 https://github.com/garrytan/gstack.git ~/.claude/skills/gstack
  cd ~/.claude/skills/gstack && ./setup
  ```

Répartition avec Spec Kit (commandes `/speckit-*`, voir le README) : Spec Kit sert à écrire la spec, le plan et les tâches ; gstack sert à relire le code (`/review`), à le tester dans un navigateur (`/qa`) et à préparer la PR (`/gstack-ship`). Ne pas utiliser `/office-hours` ou `/autoplan` pour remplacer une spec Spec Kit.

Dans les sessions cloud, le navigateur de `/qa` est le Chromium déjà présent dans le conteneur (`GSTACK_CHROMIUM_PATH`). Il n'atteint que les sites autorisés par les réglages réseau de l'environnement ; l'application lancée en local (`npm run dev`) reste accessible.

## Registre des fonctionnalités

`specs/FEATURES.md` liste toutes les fonctionnalités, avec leur PR, les décisions d'Adri et les règles RG. À chaque nouvelle fonctionnalité ou décision, mettre à jour ce registre dans la même PR.

## Ergonomie et parcours utilisateurs

- Préserver les améliorations de l'[audit UX](docs/AUDIT.md) et les [parcours de référence](docs/PARCOURS.md). Avant d'ajouter un écran, une action ou un accès, vérifier si la fonctionnalité existe déjà.
- Un seul CTA principal par écran, lorsque le parcours le nécessite, adapté au rôle, au statut du dossier et à l'étape de la campagne. Les actions secondaires restent accessibles sans concurrencer l'action principale.
- Éviter les doublons, les onglets et les étapes sans valeur ajoutée. Conserver des libellés métier explicites et cohérents, des alignements réguliers et une hiérarchie visuelle lisible, en particulier sur les fiches et les tableaux de bord.
- Respecter les composants, styles et conventions existants de REM. Garder les classes de navigation (`menu-subnav`) distinctes des textes secondaires (`text-note`) : aucun filet ni retrait du menu sur les textes. Vérifier la lisibilité, le contraste (thèmes clair et sombre), la navigation clavier, le focus et le comportement sur ordinateur et mobile.

## Règles métier et habilitations

- La démo publique (`VITE_DEMO_PUBLIQUE=1`) utilise uniquement `rem-public-demo-v1`. Ne jamais migrer ni lire les données RH de `rem-demo-v1` ou les anciens droits `rem-habilitations-demo` dans ce build ; garder les imports RH et l’API d’entreprise hors de la démo publique. Les habilitations de simulation appartiennent à `AppState.habLocal` et suivent le jeu lors des imports, annulations et remises à zéro confirmées. Ne jamais modifier les droits réels du serveur lors de ces opérations. Déployer l’entreprise et le public sur des origines distinctes.

- Avant toute modification métier, consulter [les règles RG](docs/technique/02-regles-metier.md), [la matrice des droits](specs/QUI-FAIT-QUOI.md) et [les points à valider](docs/technique/10-points-a-valider.md). Ne pas arbitrer seul une règle métier encore ouverte.
- Contrôler les droits dans la logique métier, pas uniquement en masquant les boutons. Respecter les périmètres, les statuts, le circuit de validation et la lecture seule.
- Règle de clôture : date indicative facultative, aucun déclenchement automatique ; seul le profil RH clôture manuellement une campagne ouverte, après confirmation et récapitulatif des dossiers non finalisés. Aucune validation implicite. Ne pas confondre clôture de campagne et fermeture de la saisie.

## Recette et non-régression

- Pour chaque évolution fonctionnelle, ajouter ou adapter les tests concernés. Exécuter `npm test` et `npm run build` avant de déclarer le travail terminé.
- Pour toute évolution d'interface ou de parcours, réaliser une recette dans le navigateur, avec les profils concernés et les tailles d'écran ordinateur et mobile. Vérifier les CTA, les enchaînements d'écrans, les droits, les états vides, les confirmations, les erreurs, la persistance après actualisation et les parcours modifiés ou indirectement touchés.
- Rejouer les scénarios de [recette](docs/RECETTE.md), notamment `python3 tests/recette-lot7.py` après compilation (Playwright et Chromium requis). Utiliser exclusivement des données fictives ou anonymisées en test. Documenter les anomalies, corrections, résultats et contrôles non réalisés ; ne pas déclarer un test réussi sans l'avoir exécuté.

## Documentation des évolutions

- Dans la même branche et la même PR, mettre à jour les documents concernés : [FEATURES.md](specs/FEATURES.md) pour les fonctionnalités et décisions, [QUI-FAIT-QUOI.md](specs/QUI-FAIT-QUOI.md) pour les droits, [règles métier](docs/technique/02-regles-metier.md) pour les règles RG, [PARCOURS.md](docs/PARCOURS.md) pour les parcours et [AUDIT.md](docs/AUDIT.md) / [RECETTE.md](docs/RECETTE.md) pour les écarts et vérifications.
- Consigner les décisions d'Adri, distinguer les règles validées des hypothèses et des points restant à arbitrer. Conserver l'historique des recettes. Ne pas dupliquer inutilement ces documents dans CLAUDE.md.

## Branches et fusion

- Travailler sur une branche dédiée, à partir de la branche demandée ou de la base validée. Vérifier la branche et son historique avant toute modification ; respecter les changements existants.
- Ne pas fusionner automatiquement, y compris via `/gstack-ship`. Préparer une PR si demandé ; fusionner uniquement sur instruction explicite d'Adri après vérification de la compatibilité avec la branche cible.
- En fin de tâche, indiquer la branche, les modifications, les tests réellement exécutés, les éventuelles limites et l'état de la fusion.
