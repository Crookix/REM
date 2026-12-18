# REMCO

Suivi des campagnes de rémunération : saisie des mesures par les managers, enveloppes NR, primes et reconnaissance, circuit de validation par équipe, bilan de campagne, organigramme et administration.

Cette version reprend la maquette écran par écran, en React et TypeScript, avec un serveur Node.js pour la connexion SSO. Les données des campagnes restent pour l’instant dans le navigateur (localStorage) et l’application démarre sur des salariés fictifs. L’import de l’extraction « Outil Reconnaissance » (.xlsb ou .xlsx) se fait entièrement dans le navigateur : aucun fichier n’est envoyé.

## Développer

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # grille, import, enveloppes, parcours
npm run build      # vérification des types puis build dans dist/
```

Node 22.13 ou plus récent.

## Organisation

- `src/domain` : grille IEG 2027 (NR × échelons, annuel = mensuel × 13), formats, calendrier (`calendar.ts` : année des données et date du jour), données de démo, lecture de l’extraction RH.
- `src/state/model.ts` : règles de gestion (périmètres, délégations, enveloppes, alertes, mesures, examen des salariés, actions en lot, annonces, étapes de campagne) et persistance.
- `src/state/ui.ts` : état d’affichage et navigation par profil (filtres, tiroir, fenêtres, notifications).
- `src/views` : un fichier par écran. `Accueil` (un accueil par profil), `Saisie` (propositions), `Fiche` (revue salarié par salarié), `Validation` (suivi des mesures dans le circuit), `Annonces`, `Aide` ; `src/views/admin` pour les onglets d’administration.
- `src/components` : jauges graduées, frise de campagne (`Ruler`), pas à pas (`Stepper`), recherche (`Search`), piège de focus (`useFocusTrap`).
- `src/styles.css` : jetons et couches CSS ; la règle de couleur est décrite en tête du fichier.
- `server` : serveur Node.js (site, `/health`, connexion SSO, habilitations, base SQLite).
- `docs/AUDIT.md` et `docs/PARCOURS.md` : audit de décembre 2026 et parcours par profil.
- `docs/technique/` : documentation technique (architecture, règles métier, contrats d’API et OpenAPI, diagrammes, authentification, modèle de données et DDL PostgreSQL, réimplémentation du backend en Python, points à valider). Point d’entrée : [docs/technique/README.md](docs/technique/README.md).

L'interface suit la charte graphique EDF (février 2025) : logotype EDF (`src/components/EdfLogo.tsx`), couleurs de la charte (jetons en tête de `src/styles.css`) et police EDF 2020 lorsqu'elle est installée sur le poste, sinon Arial, police de secours de la charte. Aucune police n'est téléchargée depuis un service externe. Le serveur (`server/app.mjs`) applique une politique de sécurité du contenu stricte ; `public/_headers` reprend la même pour un hébergement statique.

## Spec Kit (développement guidé par les spécifications)

Le dépôt est initialisé avec [Spec Kit](https://github.com/github/spec-kit) v1.5.0 pour Claude Code (scripts `sh`). Les commandes sont des skills dans `.claude/skills/`, les modèles et scripts dans `.specify/`.

Dans Claude Code, à la racine du dépôt :

1. `/speckit-constitution` : fixer les principes du projet (`.specify/memory/constitution.md`, encore vierge).
2. `/speckit-specify` : décrire le besoin (le quoi et le pourquoi, sans technique).
3. `/speckit-clarify` (facultatif) : lever les ambiguïtés.
4. `/speckit-plan` : plan technique.
5. `/speckit-tasks` : découpage en tâches, puis `/speckit-analyze` (facultatif).
6. `/speckit-implement` : réalisation.

Chaque fonctionnalité a son dossier dans `specs/`. Le registre de toutes les fonctionnalités, avec leurs PR et les décisions prises, est [specs/FEATURES.md](specs/FEATURES.md). Pour mettre Spec Kit à jour : `uvx --from git+https://github.com/github/spec-kit.git@vX.Y.Z specify init --here --force --integration claude --script sh`.

## Serveur d’entreprise

L’application est servie par un petit serveur Node.js (`server/`), prévu pour un serveur Windows comme pour un conteneur DEVCO :

```bash
npm ci && npm run build
cp .env.example .env     # puis remplir
npm start                # http://localhost:8080, contrôle de santé sur /health
npm run habilitations -- ajouter A12345 manager "Mécanique" Karim Benali
```

- Connexion par le SSO Gardian (OpenID Connect), ou par l’en-tête posé par un proxy SSO, au choix (`AUTH_MODE`).
- Chaque personne a besoin d’une habilitation (rôle et, pour un manager, son équipe). Sans habilitation, elle voit une page qui lui donne son NNI à transmettre aux RH.
- Base SQLite intégrée à Node (`DATA_DIR/rem.sqlite`) : habilitations, sessions et journal des connexions.
- Sans serveur (`npm run dev`, hébergement statique), l’application reste en démonstration avec le sélecteur de profil.

Installation pas à pas, Windows et DEVCO : [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md).

## Démo publique (Cloudflare)

La démonstration est le site statique seul, sans le serveur d’entreprise : salariés fictifs, sélecteur de profil, saisies gardées dans le navigateur de chaque testeur. Elle se redéploie à chaque fusion dans `main` :

- **Cloudflare** : Worker `rem` (`wrangler.jsonc`, `cloudflare/worker.ts`) relié au dépôt par Workers Builds. Commande de build `npm run build:demo`, commande de déploiement `npx wrangler deploy`. Le mot de passe est le secret `DEMO_MOT_DE_PASSE` du Worker, à créer en type « Secret » dans Settings > Variables and Secrets (pas dans les variables de build). `keep_vars` dans `wrangler.jsonc` empêche chaque déploiement d’effacer les variables du tableau de bord.

Fonctionnement :

- La garde d’accès est dans `demo/acces.ts` et la page de mot de passe dans `demo/page.ts`. Sans `DEMO_MOT_DE_PASSE`, le site reste fermé. L’accès dure 7 jours ; changer le mot de passe déconnecte tout le monde. « Se déconnecter » dans le menu expire le cookie du navigateur et revient à la page de connexion, sans effacer les saisies locales.
- `npm run build:demo` pose `VITE_DEMO_PUBLIQUE=1` : bandeau indiquant la source fictive et import RH désactivé, dans l’interface et le modèle. Le build public n'interroge pas les API d’entreprise.
- Le stockage public `rem-public-demo-v1` est indépendant de `rem-demo-v1` (version standard). Les habilitations simulées et leur journal appartiennent à `AppState.habLocal`, dans le même état que les salariés. Les anciennes données de travail et l’ancienne clé `rem-habilitations-demo` ne sont pas reprises ni effacées automatiquement. Au sein du jeu courant, une remise à zéro confirmée restaure aussi les droits fictifs ; un import/réimport dans la version standard les reconstruit.
- Déployer la démo publique sur une **origine web distincte** de l’environnement RH : des noms de clés `localStorage` différents ne sont pas une frontière de sécurité si les deux applications partagent une origine. Ne jamais déposer d’extraction réelle ni saisir de données personnelles dans la démo publique. Les véritables habilitations SQLite ne sont jamais modifiées par la remise à zéro locale.
- Recette d’isolation : `npm test`, puis `npm run build:demo && python3 tests/recette-deconnexion.py` (Playwright et Chromium requis). Voir [le rapport de recette](docs/RECETTE.md).

## Suite prévue

- Données des campagnes sur le serveur, filtrées par périmètre côté serveur : aujourd’hui, l’import RH et les mesures restent dans le navigateur de chacun.
- Choix de la base définitive avec l’hébergeur (SQLite par défaut, PostgreSQL ou SQL Server possibles).
- Ne jamais versionner d’extraction RH réelle : `.gitignore` exclut les fichiers Excel.
