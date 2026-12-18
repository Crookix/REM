# 07. Authentification et autorisations

## 1. Ce qui existe [Existant]

### 1.1 Authentification

Le serveur Node (`server/`) authentifie la personne selon `AUTH_MODE` :

| Mode | Fonctionnement | Usage |
|---|---|---|
| `oidc` | OpenID Connect avec **Gardian**, flux « code d'autorisation » avec PKCE (S256), `state` et `nonce` vérifiés, côté serveur (`openid-client` 6). Le NNI est lu dans l'attribut `OIDC_CLAIM_NNI` (`sub` par défaut), le nom dans `OIDC_CLAIM_NOM` (`name`). Authentification du client : `client_secret_post` (défaut), `client_secret_basic` ou aucune. | Production |
| `entete` | Un proxy SSO placé devant REM pose le NNI (et le nom) dans un en-tête (`AUTH_HEADER_NNI`, `x-remote-user` par défaut). Le serveur ne doit être joignable que par ce proxy (`TRUST_PROXY=1`). | Alternative si l'entreprise a un proxy SSO |
| `dev` | Identité fixe (`DEV_NNI`). **Refusé si `NODE_ENV=production`.** | Poste de développement |

Session (mode `oidc`) :

- jeton aléatoire de 32 octets dans le cookie `rem_session` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` en production) ; la base ne garde que son **empreinte SHA-256**, avec le NNI, le nom, l'`id_token` (pour la déconnexion) et l'expiration (8 h, `SESSION_HOURS`) ;
- transaction de connexion (`state`, vérificateur, `nonce`) en base pendant 10 minutes, utilisable une fois ; cookie `rem_connexion` pour lier le retour au navigateur qui a commencé ;
- déconnexion `POST /auth/deconnexion`, refusée si elle ne porte pas `X-Requested-With: fetch` ou vient d'une autre origine ; elle ferme aussi la session Gardian (`end_session_endpoint`, `id_token_hint`) quand Gardian le permet ;
- chaque connexion est écrite dans le journal SQLite.

Côté frontend (`src/state/session.ts`) : `GET api/moi` au démarrage ; 200 → la personne prend le profil correspondant et le sélecteur de profil disparaît ; 401 → redirection vers Gardian ; 403 → page « Votre accès à REM n'est pas encore ouvert » avec le NNI ; 404 ou réponse non JSON → **mode démonstration** avec sélecteur de profil.

### 1.2 Habilitations

Table `habilitations` (SQLite) : identifiant, NNI, nom, rôle, périmètre (`equipe`), date et auteur de la dernière modification. Une personne peut **cumuler plusieurs rôles** (une ligne par rôle et périmètre, unique sur NNI + rôle + périmètre). L'**administrateur** la gère dans **Paramètres › Droits** (API ci-dessous), pour n'importe quel salarié de l'extraction ou un NNI saisi ; la ligne de commande sert au premier démarrage et en secours :

```bat
npm run habilitations -- ajouter A12345 manager "Mécanique" Karim Benali
npm run habilitations -- ajouter C24680 mdm "CPO" Hélène Marchetti
npm run habilitations -- ajouter D13579 dir "COPM" Camille Laurent
npm run habilitations -- ajouter E97531 dir - Pauline Arnaud
npm run habilitations -- ajouter B67890 rh Inès Gauthier
npm run habilitations -- lister
npm run habilitations -- retirer A12345      # tous ses rôles
npm run habilitations -- retirer A12345 7    # le rôle n° 7 de « lister »
```

Contrôles (`db.mjs`, `habiliter`) : NNI de 1 à 64 caractères `[A-Za-z0-9._-]`, rôle parmi `admin`, `rh`, `dir`, `mdm`, `manager`, `saisie`, `lecteur` (la coordination a été fondue dans les RH : une ancienne habilitation `coord` devient `rh` à l'ouverture de la base) ; un `manager` doit avoir une équipe, un `mdm` une SDUM ou un service, un `saisie` ou un `lecteur` un périmètre (équipe, service, SDUM ou direction).

- `admin` (Administrateur) : tous les droits RH ; lui seul donne et retire des rôles et des droits.
- `saisie` (Saisie sur un périmètre) : droit particulier ; voit et saisit les propositions de toutes les équipes du périmètre, comme un manager (profil `manager` avec `User.perim`).
- `lecteur` (Vue sur un périmètre) : droit particulier ; voit en lecture seule les propositions, fiches, enveloppes et reportings des équipes de son périmètre, par exemple un adjoint. Chaque changement est journalisé avec le compte système qui l'a fait.

Repli : un NNI listé dans `REM_ADMINS` sans habilitation reçoit le rôle `admin` (premier démarrage).

**Rôle actif.** Quand une personne a plusieurs habilitations, `GET /api/moi` renvoie aussi `roles` (identifiant, rôle, périmètre) et `actif`. Par défaut le rôle actif est le plus haut (administrateur, RH, Direction ou CODIR, chef de service, manager, vue). La personne en change dans son profil (`POST /api/moi/role { id }`) : le choix est gardé dans le cookie `rem_role`, revérifié à chaque requête contre ses propres habilitations.

**API des habilitations** (`server/app.mjs`) :

| Méthode | Chemin | Qui | Effet |
|---|---|---|---|
| GET | `/api/habilitations` | admin, RH, Direction | Liste, 50 derniers changements, `modifiable` (admin) |
| POST | `/api/habilitations` | admin | Ajoute un rôle `{ nni, nom, role, equipe }` (201) |
| PUT | `/api/habilitations/:id` | admin | Change rôle, périmètre ou nom ; ferme les sessions si le rôle ou le périmètre change |
| DELETE | `/api/habilitations/:id` | admin | Retire ce rôle ; ferme les sessions de la personne |

Garde-fous : requêtes du même site seulement (`X-Requested-With: fetch`, origine), l'administrateur ne modifie pas ses propres droits (409 `soi_meme`), le dernier administrateur ne peut être ni retiré ni changé (409 `dernier_admin`). Chaque changement est écrit au journal avec le NNI de l'administrateur qui l'a fait.

### 1.3 Du rôle au profil du circuit

Le serveur ne connaît que le rôle et un périmètre texte. Le frontend en déduit la place de la personne (`appliquerMoi`, `profilDe`, `equipeDe`) :

| Habilitation | Profil dans l'application | Rapprochement |
|---|---|---|
| `manager` + équipe | Le manager de cette équipe | Identifiant interne de l'équipe, ou libellé identique (sans casse) |
| `mdm` + SDUM/service | Le chef de service (N+1) des équipes de cette SDUM ou de ce service | Libellé du profil, sinon de la SDUM ou du service, puis `supervisorId` |
| `dir` + DUM | Le membre du CODIR responsable de cette DUM | Libellé du regroupement, puis `dumOwner` |
| `dir` sans périmètre (`-`) | La Direction | `directorId()` |
| `rh` | Profil générique | – |
| `admin` | Profil RH qui gère aussi les droits (`User.admin`) | – |
| `saisie` + périmètre | Profil manager sur toutes les équipes du périmètre (`myTeams`, `dansPerimetre`) | Idem |
| `lecteur` + périmètre | Profil en lecture seule sur les équipes du périmètre (`User.perim`, `dansPerimetre`) | Libellé ou code d'équipe, service, SDUM ou direction |

Si aucun profil ne correspond (libellé mal saisi), la personne reçoit un profil générique `srv` sans équipe : elle ne voit rien à valider. L'écran Droits signale un périmètre inconnu de l'organisation (`perimetreConnu`, `src/state/habilitations.ts`).

Sans serveur (démonstration), l'écran Droits travaille sur la copie simulée `AppState.habLocal`, dans le même stockage que les salariés. Les anciens droits `rem-habilitations-demo` ne sont pas relus ; aucun droit serveur n'est migré. La copie est reconstruite lors d'un import/réimport et réinitialisée avec la démo. Le build public ne contacte pas `/api/moi` ni `/api/habilitations` ; il accepte seulement les identités fictives du jeu courant. Ces droits ne donnent aucun accès d'entreprise.

### 1.4 Autorisations

Toutes les autorisations métier sont **contrôlées dans le navigateur** par `model.ts`. Matrice effective du code :

Dans le frontend, `admin` devient un profil `rh` marqué `admin`, et `saisie` un profil `manager` avec un périmètre (`User.perim`) : ils ont donc les droits de ces profils, plus la gestion des droits pour l'administrateur.

| Action | manager | saisie (périmètre) | lecteur (périmètre) | mdm (N+1) | dir CODIR | Direction | rh | admin | Fonction |
|---|---|---|---|---|---|---|---|---|---|
| Voir les équipes | siennes + délégations | celles du périmètre + délégations | celles du périmètre | circuit | circuit | toutes | toutes | toutes | `allowedTeams`, `dansPerimetre` |
| Proposer, modifier une mesure | ses équipes, dossier non verrouillé ou mesure renvoyée | idem, sur le périmètre | – | – | – | – | – | – | `canEdit`, `myTeams` |
| Ajuster une mesure transmise | – | – | – | si dossier en attente chez lui | idem | idem | – | – | `canEdit` |
| Valider sa saisie | ✓ | ✓ | – | – | – | – | – | – | `submitTeam` |
| Valider / renvoyer un dossier | – | – | – | étape 1 | étape 2 | étape finale | – | – | `reviewTeam` |
| Voir et attribuer les NR stratégiques | – | – | – | – | – | ✓ | ✓ | ✓ | `canRes` |
| Valider un changement de plage, signaler | – | – | – | – | – | – | ✓ | ✓ | `Actions.tsx` |
| Exceptions salariés, attribuer les NR aux directions | – | – | – | – | – | – | ✓ | ✓ | `addExc`, `grantNR` |
| Répartir les NR de sa direction | – | – | – | – | responsable | – | – | – | `allocateNR` |
| Autres enveloppes | – | – | – | – | ✓ | ✓ | ✓ | ✓ | `canEnv` (écran) |
| Paramétrage (campagne, règles, alertes, pré-remplissage, organisation, circuit, délégations, import) | – | – | – | – | – | – | ✓ | ✓ | `canAdm` |
| Écran Paramètres | – | – | – | – | Répartition NR | lecture | ✓ | ✓ | `Admin.tsx` |
| Voir les habilitations | – | – | – | – | – | ✓ | ✓ | ✓ | `GET /api/habilitations` |
| Donner ou retirer des droits | – | – | – | – | – | – | – | ✓ (pas les siens) | `/api/habilitations` |
| Commentaire, examen | ses équipes | périmètre | – | – | – | – | – | – | `setComment`, `setRev` |
| Exports | périmètre | périmètre | périmètre | périmètre | périmètre | tout | tout | tout | `exportTxt` |
| Points anonymes dans le nuage GF/NR | ✓ | ✓ | ✓ | ✓ | – | – | – | – | `anonPts` |

Seuls `/api/moi`, `/api/moi/role` et `/api/habilitations` sont contrôlés par le serveur ; tout le reste l'est dans le navigateur.

## 2. Écarts et risques relevés

| Constat | Risque | Point |
|---|---|---|
| Les contrôles de droits et les données sont dans le navigateur ; le serveur ne vérifie que l'identité | Une personne peut modifier son `localStorage` ou appeler les fonctions du modèle (ex. `setUser`, `setVal`) depuis la console et se donner n'importe quel profil. Aujourd'hui sans conséquence partagée (chacun a sa copie), mais bloquant dès que les données seront centralisées. | PV-06 |
| Plusieurs fonctions de modification ne vérifient pas le rôle dans le modèle : `setCampStatus`, `setCampField`, `setCampLib`, `setEnvMode`/`setEnvValue`/`setEnvParam`, `setPlage`, `setRviTaux`, `addDelegation`, `removeDelegation`, `replaceGrid`, `commitImport`, `setAnn` ; seul l'écran les cache | Une action réservée devient possible dès que l'écran change | PV-06 |
| L'import RH charge l'extraction complète dans le navigateur de la personne qui importe | Données personnelles de toute l'unité sur un poste | PV-16 |
| Profil du circuit retrouvé par libellé | Un libellé différent de l'extraction donne une personne sans équipe ; deux libellés identiques sont confondus | PV-08 |
| Le libellé du N+1 importé est la SDUM ; un rattachement `tm` saisi par les RH le remplace | Cohérence à garder entre habilitation `mdm` et rattachement | PV-08 |
| Les périmètres `saisie` et `lecteur` sont aussi des libellés, comparés à l'identifiant, au nom, au service, à la SDUM ou à la direction de chaque équipe | Un même libellé à deux niveaux (ex. service et équipe homonymes) élargit le périmètre | PV-08 |
| Le rôle actif est un cookie (`rem_role`) non signé | Sans risque : il est revérifié à chaque requête contre les habilitations de la personne | – |
| Un changement de rôle ou de périmètre, ou un retrait, ferme les sessions de la personne ; un ajout de rôle non | Sans risque : les droits sont relus en base à chaque requête, le rôle ajouté apparaît au prochain chargement de la page | – |

## 3. Préparer l'intégration à l'annuaire d'entreprise [Proposé]

Gardian est déjà branché en OIDC. Les adaptations portent sur la configuration, la reprise par le backend Python et la source des rôles.

### 3.1 À obtenir de l'équipe Gardian [À valider PV-01, PV-02]

| Information | Pourquoi |
|---|---|
| Adresse de l'émetteur, identifiant et secret du client | Configuration (`OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET`) |
| **Nom de l'attribut qui porte le NNI** | Aujourd'hui `sub` par défaut, sans confirmation. Si Gardian émet un identifiant technique en `sub`, renseigner `OIDC_CLAIM_NNI` |
| Méthode d'authentification du client | `client_secret_post` ou `client_secret_basic` |
| Prise en charge de la fin de session (`end_session_endpoint`) | Déconnexion complète |
| Autorité de certification | `NODE_EXTRA_CA_CERTS` aujourd'hui, `SSL_CERT_FILE` / `REQUESTS_CA_BUNDLE` en Python |
| Attributs disponibles (unité, DUM, courriel, groupes) | Pour pré-remplir ou contrôler le périmètre, et pour les notifications |
| Durée de vie des sessions Gardian et politique de réauthentification | Aligner `SESSION_HOURS` |

### 3.2 Reprise dans le backend Python

```mermaid
flowchart LR
  B[Navigateur] -->|cookie rem_session| API[FastAPI BFF]
  API -->|code + PKCE| G[Gardian]
  API --> S[(sessions<br/>empreinte SHA-256)]
  API --> H[(habilitations)]
  API --> AUTHZ{Autorisation<br/>rôle + périmètre}
  AUTHZ --> SVC[Services métier]
```

- Garder le **modèle BFF** actuel : le jeton OIDC reste côté serveur ; seul un cookie opaque va au navigateur.
- Bibliothèque : **Authlib** (client OIDC : découverte, PKCE, `nonce`, fin de session). Mêmes routes `/auth/connexion`, `/auth/retour`, `/auth/deconnexion`, même cookie, même table de sessions : le frontend ne change pas.
- Garder les trois modes (`oidc`, `entete`, `dev`) et le refus du mode `dev` en production.
- Garder la protection CSRF actuelle (en-tête `X-Requested-With: fetch` et contrôle d'origine) pour **toutes** les requêtes qui modifient.
- Purger les sessions et transactions expirées (tâche périodique).
- Ajouter une **durée d'inactivité** (ex. 1 h) en plus de la durée absolue de 8 h **[À valider]**.

### 3.3 Source des rôles et des périmètres [À valider PV-05]

| Option | Description | Avantages | Limites |
|---|---|---|---|
| **A. Habilitations dans REM (recommandé, en place)** | Comme aujourd'hui : table tenue par l'administrateur dans Paramètres › Droits | Déjà en place ; périmètres fins (équipe, SDUM, DUM, droits sur un périmètre) que l'annuaire ne connaît pas ; RH autonomes | Saisie manuelle |
| B. Groupes de l'annuaire | Rôle porté par un groupe Gardian (`REM_RH`, `REM_DIR`…), périmètre déduit de l'unité | Gestion centralisée | Groupes à créer et maintenir ; périmètre du circuit difficile à exprimer |
| C. Mixte | Rôles RH par groupes ; managers et circuit déduits de l'extraction RH (Manager-NNI, N+1) et confirmés par les RH | Moins de saisie | Dépend de la qualité de l'extraction |

Dans tous les cas, le périmètre doit être stocké par **code** (FSDUM, SDUM, DUM de l'extraction) et non par libellé. Le cumul de rôles et le choix du rôle actif, déjà en place, sont à garder.

### 3.4 Autorisations côté serveur [Proposé]

Chaque route de l'API applique trois contrôles, dans cet ordre :

1. **Rôle** : l'action est-elle permise au rôle (matrice §1.4) ?
2. **Périmètre** : l'équipe ou le salarié est-il dans les équipes visibles (`allowedTeams` recalculé côté serveur à partir des habilitations, des délégations actives et des circuits) ? Sinon `404` (ne pas révéler l'existence).
3. **État** : campagne ouverte, dossier non verrouillé, étape du circuit attendue, mesure non validée (règles RG-30 à RG-33, RG-93, RG-94).

Les données renvoyées sont **filtrées** : NR stratégiques réservés aux RH et à la Direction ; âge, sexe, absences et commentaires RH limités selon l'analyse RGPD (PV-16) ; points anonymes pour manager, saisie, lecteur et N+1 (RG-19).

### 3.5 Exploitation

- Journal d'audit : connexions, refus d'accès (403), changements d'habilitation, exports SI RH, toutes les modifications métier.
- Retirer une habilitation ferme les sessions ouvertes de la personne.
- Les secrets (`OIDC_CLIENT_SECRET`, chaîne de connexion à la base) viennent de l'environnement ou d'un coffre (secret OpenShift), jamais du dépôt.


## Déconnexion dans la démonstration publique

La garde `demo/acces.ts` utilisée par Cloudflare et Vercel protège le site statique par mot de passe commun. Le cookie `rem_demo` est signé, HttpOnly et expire après sept jours. Le bouton « Se déconnecter » du menu effectue un POST de même origine à `/__demo/deconnexion`, expire le cookie du navigateur et revient à `/__demo`. Il ne supprime pas les données locales et n'invalide pas les cookies d'autres navigateurs. La démo locale sans garde n'a pas de session à fermer. Pour le serveur d'entreprise, le même bouton appelle `/auth/deconnexion` ; en l'absence d'URL de fin de session Gardian, la page `/auth/deconnecte` ne relance pas automatiquement le SSO. En mode proxy ou dev, l'identité externe n'est pas révoquée par REM.
