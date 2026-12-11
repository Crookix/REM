# REM

Suivi des campagnes de rémunération : saisie des mesures par les managers, enveloppes NR, primes et reconnaissance, contrôle et arbitrage, bilan de campagne, organigramme et administration.

Cette première version reprend la maquette écran par écran, en React et TypeScript. Les données restent dans le navigateur (localStorage) et l’application démarre sur des salariés fictifs. L’import de l’extraction « Outil Reconnaissance » (.xlsb ou .xlsx) se fait entièrement dans le navigateur : aucun fichier n’est envoyé.

## Développer

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # grille, import, enveloppes, parcours
npm run build      # vérification des types puis build dans dist/
```

Node 22 ou plus récent.

## Organisation

- `src/domain` : grille IEG 2027 (NR × échelons, annuel = mensuel × 13), formats, calendrier (`calendar.ts` : année des données et date du jour), données de démo, lecture de l’extraction RH.
- `src/state/model.ts` : règles de gestion (périmètres, délégations, enveloppes, alertes, mesures, examen des salariés, actions en lot, annonces, étapes de campagne) et persistance.
- `src/state/ui.ts` : état d’affichage et navigation par profil (filtres, tiroir, fenêtres, notifications).
- `src/views` : un fichier par écran. `Accueil` (un accueil par profil), `Saisie` (propositions), `Fiche` (revue salarié par salarié), `Arbitrage` (décisions et contrôles), `Annonces`, `Aide` ; `src/views/admin` pour les onglets d’administration.
- `src/components` : jauges graduées, frise de campagne (`Ruler`), pas à pas (`Stepper`), recherche (`Search`), piège de focus (`useFocusTrap`).
- `src/styles.css` : jetons et couches CSS ; la règle de couleur est décrite en tête du fichier.
- `docs/AUDIT.md` et `docs/PARCOURS.md` : audit de décembre 2026 et parcours par profil.

La police Geist est empaquetée (`@fontsource-variable/geist`) : aucun appel à un service externe. `public/_headers` fixe une politique de sécurité du contenu stricte pour Cloudflare Pages.

## Déployer sur Cloudflare Pages

Dans Cloudflare, Workers et Pages, Créer, Pages, Connecter à Git, puis choisir ce dépôt :

- Framework : aucun (ou Vite)
- Commande de build : `npm run build`
- Répertoire de sortie : `dist`
- Variable d’environnement : `NODE_VERSION=22`

Chaque branche obtient une URL de prévisualisation ; `main` est publiée en production. Les en-têtes de sécurité sont dans `public/_headers`.

## Suite prévue

- Base Cloudflare D1 et authentification à la place du localStorage.
- Ne jamais versionner d’extraction RH réelle : `.gitignore` exclut les fichiers Excel.
