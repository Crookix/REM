# Déployer REM sur un serveur d’entreprise

REM est un site (React, construit dans `dist/`) servi par un petit serveur Node.js (`server/`). Le serveur gère la connexion SSO, les habilitations et une base SQLite. Il ne fait pas de HTTPS lui-même : il se place derrière le frontal de l’entreprise (IIS, reverse proxy, route OpenShift).

## Ce qu’il faut

- Node.js 22 LTS, version 22.13 ou plus récente (pour `node:sqlite`, intégré). Rien d’autre à installer : pas de base externe, pas de module à compiler.
- Un dossier de données sauvegardé (variable `DATA_DIR`), qui contiendra `rem.sqlite`.
- Une inscription de l’application dans Gardian, ou un proxy SSO devant le serveur.

## Ce qu’il faut demander pour Gardian

À l’équipe qui gère Gardian, pour une application OpenID Connect avec le flux « code d’autorisation » et PKCE :

| Information | Valeur pour REM |
|---|---|
| Adresse de retour (redirect URI) | `https://<adresse de REM>/auth/retour` |
| Adresse après déconnexion | `https://<adresse de REM>/` |
| Portées (scopes) | `openid profile` |
| Attribut qui porte le NNI | à demander, il va dans `OIDC_CLAIM_NNI` (par défaut `sub`) |
| Authentification du client | `client_secret_post` par défaut (`OIDC_CLIENT_AUTH=basic` si Gardian veut `client_secret_basic`) |

En retour, Gardian fournit l’adresse de l’émetteur (`OIDC_ISSUER`), l’identifiant (`OIDC_CLIENT_ID`) et le secret (`OIDC_CLIENT_SECRET`). Le secret va dans `.env` sur le serveur, jamais dans le dépôt.

Si le serveur ne reconnaît pas le certificat de Gardian (autorité de certification interne), indiquez le fichier de l’autorité dans `NODE_EXTRA_CA_CERTS`.

**Autre possibilité** : si l’entreprise place un proxy SSO devant les applications et transmet le NNI dans un en-tête, utilisez `AUTH_MODE=entete`, `TRUST_PROXY=1` et `AUTH_HEADER_NNI` (nom de l’en-tête). Le serveur REM ne doit alors être joignable que par ce proxy.

## Installation sous Windows

1. Installer Node.js 22 LTS (installateur `.msi`).
2. Copier le dépôt dans `C:\REM\app`, puis dans une invite de commandes :
   ```bat
   cd C:\REM\app
   npm ci
   npm run build
   copy .env.example .env
   ```
3. Remplir `.env` : `AUTH_MODE`, les valeurs Gardian, `DATA_DIR=C:\REM\donnees` et, pour le premier démarrage, votre NNI dans `REM_ADMINS` (vous aurez le rôle RH).
4. Tester : `npm start`, puis ouvrir `http://localhost:8080/health` : la page doit afficher `{"statut":"ok"}`. Un message « Configuration incomplète » liste ce qui manque dans `.env`.
5. Installer le service Windows avec l’outil habituel de l’exploitation (NSSM, WinSW…). Avec NSSM :
   ```bat
   nssm install REM "C:\Program Files\nodejs\node.exe" "--env-file=C:\REM\app\.env --disable-warning=ExperimentalWarning server\index.mjs"
   nssm set REM AppDirectory C:\REM\app
   nssm set REM AppStdout C:\REM\journaux\rem.log
   nssm set REM AppStderr C:\REM\journaux\rem.log
   nssm start REM
   ```
6. Publier en HTTPS par IIS (modules URL Rewrite et Application Request Routing) : une règle de proxy inverse vers `http://localhost:8080`, en conservant l’en-tête `Host`. Le site marche à la racine comme dans un sous-chemin (`/rem/`) si IIS retire ce préfixe.

Pour une mise à jour : arrêter le service, récupérer la nouvelle version, `npm ci`, `npm run build`, redémarrer le service. La base n’est pas touchée.

## Installation en conteneur (DEVCO / OpenShift)

Le `Dockerfile` construit une image Node qui écoute sur le port 8080 et répond sur `/health`, comme Explo Prix spot. `DATA_DIR=/data` doit être un volume persistant. Les variables de `.env.example` passent en variables d’environnement, le secret Gardian dans un secret OpenShift. Le pipeline `.gitlab-ci.yml` et les gabarits de déploiement sont à mettre en place avec DEVCO (Ange ETTY).

## Habilitations

Chaque personne connectée a besoin d’une habilitation : son NNI, son rôle et son périmètre. Rôles : `admin` (administrateur, tous les droits RH et la gestion des droits), `rh`, `dir` (CODIR avec une DUM, Direction sans périmètre), `mdm` (chef de service, N+1 des managers), `manager`, et deux droits particuliers sur un périmètre : `saisie` (vue et saisie, comme un manager) et `lecteur` (vue en lecture seule). Une personne peut cumuler plusieurs rôles et choisit son rôle actif dans son profil. L'administrateur gère les droits dans Paramètres › Droits ; au premier démarrage, les NNI de `REM_ADMINS` sont administrateurs (ou `npm run habilitations -- ajouter <NNI> admin`).

Le périmètre place la personne dans le circuit de validation :

- `manager` : son équipe, avec le libellé FSDUM de l’extraction RH (ou de la SDUM, si l’équipe n’a pas de FSDUM) ;
- `mdm` : la SDUM ou le service dont il valide les dossiers ;
- `dir` : la DUM dont il est responsable au CODIR, ou `-` pour la Direction, qui fait la validation finale.

```bat
npm run habilitations -- lister
npm run habilitations -- ajouter A12345 manager "Mécanique" Karim Benali
npm run habilitations -- ajouter C24680 mdm "CPO" Hélène Marchetti
npm run habilitations -- ajouter D13579 dir "COPM" Camille Laurent
npm run habilitations -- ajouter E97531 dir - Pauline Arnaud
npm run habilitations -- ajouter B67890 rh Inès Gauthier
npm run habilitations -- retirer A12345
```

Un `dir` ou un `mdm` dont le périmètre ne correspond à aucune DUM, SDUM ou service de l’extraction ne voit aucune équipe : vérifiez le libellé. Chaque changement est écrit dans le journal de la base, avec le compte Windows qui l’a fait.

Une personne sans habilitation voit une page « Votre accès à REM n’est pas encore ouvert » qui lui donne son NNI à transmettre aux RH.

## Sécurité

- Connexion OpenID Connect avec PKCE, état et nonce vérifiés, retour utilisable une seule fois et pendant 10 minutes.
- Session : jeton aléatoire dans un cookie `HttpOnly`, `SameSite=Lax`, `Secure` en production ; la base ne garde que son empreinte. Durée : 8 heures (`SESSION_HOURS`).
- Déconnexion : refusée si elle vient d’un autre site ; elle ferme aussi la session Gardian quand Gardian le permet.
- En-têtes : politique de sécurité du contenu stricte (scripts et styles du site uniquement), `nosniff`, pas d’intégration dans un cadre, `Strict-Transport-Security` en HTTPS.
- Le serveur ne sert que les fichiers de `dist/`, jamais en dehors.
- Le détail d’une erreur reste dans le journal du serveur, jamais dans la page.

## Limite actuelle

Les données des campagnes (import RH, mesures, décisions) restent dans le navigateur de chaque personne, comme dans la démo. L’étape suivante les met dans la base du serveur, filtrées par périmètre côté serveur, pour que chacun ne reçoive que ce qu’il a le droit de voir.


### Séparer la démonstration publique et l'environnement RH

Déployer `npm run build:demo` uniquement sur une origine web dédiée à la démonstration publique. Celle-ci ouvre exclusivement `rem-public-demo-v1`, sans migration depuis `rem-demo-v1` ou `rem-habilitations-demo`, et refuse les imports RH. Le build standard est réservé à l'environnement de travail/entreprise séparé. Les anciennes données locales ne sont pas supprimées automatiquement. Un espace `localStorage` distinct par nom de clé n'est pas une barrière contre un autre script de la même origine ; ne jamais déployer la version publique sur l'origine de travail RH. La remise à zéro ne modifie aucun droit SQLite.
