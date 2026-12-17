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
