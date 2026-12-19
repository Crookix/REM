# REM · Recette du lot 7

## Responsables choisis parmi tous les salariés et onglet « Organisation » — 18 décembre 2026

**Constat d'Adri :** après l'import de son fichier, impossible de nommer les membres de la direction ; la liste des profils montrait des noms d'équipes. Causes : le responsable d'une direction n'était choisi que parmi les managers d'équipes de cette direction, la Direction et les chefs de service seulement parmi des profils provisoires nommés d'après l'unité.

- `npm test` : 224 tests réussis, dont 9 nouveaux (`tests/responsables-direction.test.ts`, données fictives). `npm run build` réussi.
- Recette Playwright (build d'entreprise, 1 440 et 390 px, fichier XLSX fictif de 7 salariés) : après import, profils provisoires marqués « à affecter » ; dans l'Organigramme (Administrateur), Direction, responsable de DIR NORD et chef de service de SDUM NORD choisis par la recherche parmi des salariés non managers ; persistance après actualisation ; libellés « Manager · DIR NORD », « Direction » dans la liste des profils ; champ de recherche dans Paramètres › CODIR. Import avec onglet « Organisation » : bilan « 4 responsables à nommer », Direction, responsable de DIR SUD (par code DUM) et chef de service de SDUM SUD (NNI hors fichier avec Nom) nommés, ligne au périmètre inconnu signalée. Aucune erreur JavaScript.
- `python3 tests/recette-lot7.py` : 10 sur 12 ; les deux échecs (A6, textes secondaires) sont ceux de `main`.
- Onglet des managers (ajouté après le retour d'Adri) : 3 tests de plus (227 au total). Recette Playwright à 1 440 et 390 px avec un classeur fictif « Feuil1 » + « manager » : bilan « 6 cadres », Direction, responsable de CENTRE TEST, chefs de service (dont un rattachement « U-… »), manager d'équipe nommés ; adjoint ignoré ; aucun point à compléter ; liste des profils avec périmètre ; aucune erreur JavaScript.
- Non vérifié : thème sombre du champ de recherche ; synchronisation avec le serveur d'entreprise (les habilitations réelles ne modifient pas l'organigramme, comme avant) ; navigation au clavier dans la liste de suggestions du navigateur.

## Profils de primes (spec 004, lot 2) — 18 décembre 2026

- `npm test` : 210 tests réussis. Les tests des exceptions sont remplacés par ceux des profils (`admin-refonte`, `regles-profils`, `reimport`) ; tests de montants adaptés (profil donné par les RH à Marc Olivier, non statutaire sans profil dans la démo).
- `npm run build` et `npm run build:demo` réussis.
- Recette Playwright (1 440 et 390 px, build entreprise et démo publique) : écran Primes et profils pour les RH, création d'un profil, plus aucun libellé « Prime de performance » ni « Prime exceptionnelle », ancienne adresse `#admin/exceptions` sans écran, alerte « sans profil » à l'accueil RH, « Hors profil » dans le tableau du manager, bloc « Profil de primes » dans la fiche sans sélecteur pour le manager, aucun bloc « Exceptions ». Aucune erreur JavaScript.
- `python3 tests/recette-lot7.py` : A2 réécrit (la clôture fige les profils au lieu des exceptions), A3 crée un profil avant la saisie d'une RVI après import. 10 sur 12 ; les deux échecs (A6 et textes secondaires, menu Historique) sont ceux de `main`.
- Non vérifié : thème sombre de l'écran Primes et profils.

## Référentiel du fichier Paramètre (spec 003, lot 1) — 18 décembre 2026

- `npm test` : 214 tests réussis (dont 12 nouveaux dans `tests/referentiel.test.ts`). `npm run build` et `npm run build:demo` réussis.
- Lecture de `Paramètre.xlsx` (fichier de Clara, sans donnée personnelle) : 12 parties reconnues, aucune manquante.
- Recette Playwright (build d'entreprise, 1 440 px et 390 px) : RH voit Référentiels, importe le fichier avec bilan, source « Dernier import » affichée, 263 unités ; plafond bas salaire → alerte à l'accueil RH ; filtres « Tranche d'âge » et « Signalement RH » ; tableau par tranche d'âge du bilan. Manager : ni filtre d'âge ni Référentiels. Aucune erreur JavaScript.
- Démo publique (1 440 px et 390 px) : pas d'import du fichier, ni CSP ni liens d'aide.
- `python3 tests/recette-lot7.py` : 10 sur 12 ; les deux échecs (A6, menu Historique) existent à l'identique sur `main` avant cette évolution.
- Non vérifié : thème sombre de l'écran Référentiels, export SI RH ouvert dans un tableur.

## Retrait de la démo Vercel — 18 décembre 2026

Décision d'Adri : la démo Vercel ne sert plus. Retirés : `vercel.json`, `middleware.ts` et la dépendance `@vercel/functions` ; mentions mises à jour dans le README, `demo/`, la documentation d'authentification et le registre. Cloudflare (`wrangler.jsonc`, `cloudflare/worker.ts`) et la garde commune `demo/acces.ts` sont inchangés, sauf `keep_vars: true` ajouté à `wrangler.jsonc` : Adri voyait la variable du mot de passe créée dans le tableau de bord Cloudflare disparaître à chaque déploiement.

- `npm test` : 200 tests réussis ; `npm run build`, `npm run build:demo` et `wrangler deploy --dry-run` réussis ; `tests/recette-deconnexion.py` : 3 contrôles réussis.
- Le projet Vercel `rem-demo` lui-même se supprime dans le tableau de bord Vercel.
- Cloudflare : la commande de build du Worker `rem` doit être `npm run build:demo`. Avec `npm run build`, la démo publique n'a ni le bouton « Se déconnecter » ni ses données fictives séparées (constaté par Adri le 18 décembre, réglage corrigé).

## Session de la démo mémorisée sur la page de mot de passe — 18 décembre 2026

**Constat d'Adri :** sur Cloudflare (`rem.….workers.dev/__demo?retour=%2F`), le mot de passe était redemandé à chaque visite. Cause : l'adresse `/__demo` mémorisée par le navigateur affichait toujours le formulaire, même avec un cookie de session valide (7 jours). Correctif : un visiteur déjà connecté qui ouvre `/__demo` est renvoyé directement vers la page demandée.

- `npm test` : 200 tests réussis, dont le nouveau cas (cookie valide, absent, périmé).
- `npm run build` et `npm run build:demo` réussis ; `tests/recette-deconnexion.py` : 3 contrôles réussis.
- `tests/recette-lot7.py` : 2 échecs (`test_A6_historique_accessible`, `test_textes_secondaires_sans_filet`), identiques sur `main` sans ce correctif : antérieurs à cette PR, non traités ici.

## Charte graphique EDF — 18 décembre 2026

Logo, couleurs et typographie de la charte EDF (février 2025), sans changement de mise en page ni de fonctionnalité.

- `npm test` (après intégration de la PR 51) : 199 tests réussis, 25 fichiers. `npm run build`, `npm run build:demo`, `npm run build:recette` : réussis.
- `tests/recette-lot7.py` : 10 contrôles réussis sur 12. Les deux échecs (`test_A6_historique_accessible`, `test_textes_secondaires_sans_filet`) existent à l'identique sur `main` (commit 0190a1e, rubriques de Paramètres repliables) et ne viennent pas de la charte.
- Contrôle visuel dans Chromium, profil manager : menu déplié à 1600 et 1366 px, rail replié (Turbine seule), téléphone 390 px, thème sombre (logo blanc). Le nom « Suivi de la reconnaissance » tient sans être coupé à côté du logo.
- Non vérifié : rendu avec la police EDF 2020 réelle (absente de l'environnement de test, Arial affichée à la place) ; autres profils que manager écran par écran.

## Vidéo et effets 3D de la page de connexion (PR 51) — 18 décembre 2026

La page de mot de passe de la démo affiche une vidéo de cyclistes en boucle (`public/connexion/`, servie sans mot de passe en GET/HEAD seulement), un voile marine, une carte qui s'incline vers la souris et une parallaxe. Si la vidéo ne charge pas, le peloton dessiné de la PR 50 s'affiche ; si « réduire les animations » est activé, la vidéo reste en pause sur son image fixe.

- `npm test` : 199 tests réussis, dont l'accès aux médias et la balise vidéo.
- `npm run build` et `npm run build:demo` : réussis, vidéo copiée dans `dist/connexion/`.
- `tests/recette-lot7.py` : 12 contrôles navigateur réussis ; `tests/recette-deconnexion.py` : 3 contrôles réussis, après mise à jour avec `main` (PR 53).
- Rendu vérifié dans Chromium (1440×900 et 390×844) : vidéo lue, pause en mode animations réduites, repli sur le peloton dessiné sans vidéo.

Contrôle non réalisé : le build Cloudflare « Workers Builds » échoue aussi sur `main`, et son journal n'est visible que dans le tableau de bord Cloudflare.

## Avatar et navigation — 18 décembre 2026

Le compte se trouve en haut à droite sur ordinateur et mobile. Son avatar présente le profil actif, l’aide et la déconnexion des sessions authentifiées. Le sélecteur de profil de démonstration reste accessible dans le bandeau. Accueil et Propositions se parcourent par défilement, sans sommaire de sections dans le menu latéral. La recette vérifie la position de l’avatar, l’aide, le clavier, la déconnexion et le défilement aux deux largeurs.

## Vérification d’intégration dans main — 18 décembre 2026

Le lot 7 cumule les lots précédents. L’intégration conserve le nom REMCO, la page de connexion animée et la garde d’accès Vercel/Cloudflare des PR 47 à 50. La PR 51 (vidéo), encore ouverte, est indépendante de cette fusion.

- `npm test` : 197 tests réussis, 25 fichiers.
- `npm run build`, `npm run build:demo`, `npm run build:recette` : réussis.
- `tests/recette-lot7.py` : 11 contrôles navigateur réussis.
- `tests/recette-deconnexion.py` : 3 contrôles navigateur réussis.

Ces vérifications sont locales, avec Chromium et l’environnement de démonstration ; elles ne certifient pas le SSO Gardian réel ni le déploiement distant. Aucune base de données de production n’a été modifiée.

## Isolation de la démonstration et cohérence des habilitations — 18 décembre 2026

**Constat d'Adri :** après retour aux salariés fictifs, des noms DOAAT restaient visibles dans Paramètres › Droits. Les anciennes habilitations simulées étaient conservées dans une clé indépendante, `rem-habilitations-demo`.

| Environnement | Données métier du navigateur | Habilitations |
|---|---|---|
| Démo publique (`npm run build:demo`) | `rem-public-demo-v1`, scénario fictif uniquement | `AppState.habLocal` dans cette même clé ; aucun appel à l'API d'entreprise |
| Version de travail / import local | `rem-demo-v1`, import éventuel | `AppState.habLocal` dans cette même clé si simulation |
| Serveur d'entreprise | Données métier encore locales (version standard) | API `/api/habilitations` et SQLite `rem.sqlite`, indépendantes et inchangées |

- Pas de migration automatique des données ni des anciens droits vers la démo publique. La clé historique `rem-habilitations-demo` n'est plus lue, mais reste intacte ; aucun effacement de données historiques n'est réalisé au déploiement.
- À la première ouverture du nouveau build public, la démo repart du jeu fictif de référence. Tout import RH est refusé dans le modèle et l'interface, même en cas d'appel direct à la fonction ; la présence d'un import dans l'état public invalide cet état au chargement. Les droits publics ne peuvent nommer que les salariés/profils fictifs déjà connus.
- Les droits et leur journal simulés appartiennent à l'état du jeu courant. Un import ou réimport confirmé les reconstruit avec l'organisation importée (profils RH et administrateur de simulation neutres, aucun ancien périmètre fictif). Les mesures et enveloppes suivent toujours les règles existantes de réimport ; l'annulation de l'import restaure aussi la copie des droits du jeu précédent, tant que l'annulation est disponible.
- Réinitialisation confirmée : salariés, propositions, commentaires, réglages, droits simulés et leur journal reviennent au scénario de référence ; annulation de la confirmation = aucun changement. Déconnexion = aucune réinitialisation. Aucun appel de suppression à l'API d'entreprise.
- **Limite de sécurité :** les clés séparées assurent l'isolation applicative, pas une frontière de sécurité entre deux scripts d'une même origine web. Déployer la version publique et la version RH sur des origines distinctes ; ne jamais placer d'extraction réelle sur le domaine public ni saisir de données personnelles en texte libre. Les anciens stockages présents dans un navigateur restent à assainir à part, après validation.

**Résultats** — 197 tests automatiques, 11 parcours de non-régression du lot 7, 3 parcours sur le Worker public local réussis. Vérification avec injection de deux anciennes clés fictives, absence de leurs données affichées, tentative d'habilitation d'une personne externe refusée, ajout d'un droit et persistance, annulation puis confirmation de la réinitialisation (15 profils retrouvés), stockage historique intact. Vérification du réimport, de son annulation et du refus d'import public au niveau modèle. Builds standard, public et autonome réussis. Rejouer : `npm test` ; `npm run build && python3 tests/recette-lot7.py` ; `npm run build:demo && python3 tests/recette-deconnexion.py` (Playwright et Chromium requis). Aucun déploiement ni test sur les données réelles.

## Déconnexion et inventaire des données — 18 décembre 2026 (avant isolation)

La branche de recette reprend la garde par mot de passe, la page de connexion et les adaptateurs de déploiement Cloudflare/Vercel déjà présents sur `main`, sans fusionner les branches. Le menu latéral affiche « Se déconnecter » pour une session SSO ou une démo publique protégée ; la démo locale sans authentification n'a pas de session à fermer. Déconnexion publique : POST de même origine, expiration du cookie HttpOnly, retour à la page de mot de passe. Les données locales restent intactes. L'interface signale si les données sont fictives ou importées et désactive les nouveaux imports RH en démo publique. En SSO, si aucune URL Gardian n'est disponible, une page de sortie permet la reconnexion explicite.

**Inventaire de référence** — Une démo neuve contient 29 salariés fictifs (26 statutaires, 3 non statutaires), 4 équipes, 15 profils de test, une campagne 2027 ouverte, 44 mesures (32 brouillons, 10 transmises, 2 validées), 3 commentaires et une délégation. Les modifications et imports sont propres au navigateur (clé `rem-demo-v1`), les habilitations de démo à une autre clé (`rem-habilitations-demo`). Pas de base métier centrale dans cette version : le serveur SQLite stocke uniquement habilitations, sessions, connexions OIDC en cours et journal. Ni le navigateur d'Adri, ni la base d'entreprise réelle n'ont été inspectés ; aucune remise à zéro ni suppression effectuée.

**Recette** — 194 tests automatisés réussis, 11 parcours de non-régression du lot 7 réussis en build standard, 2 scénarios avec le véritable Worker de démo adapté à un serveur HTTP local (ordinateur et mobile) : connexion, import désactivé, déconnexion, disparition du cookie, refus d'accès direct, reconnexion avec données locales inchangées. Builds standard et public réussis. Rejouer : `npm run build:demo`, puis `python3 tests/recette-deconnexion.py` (Playwright et Chromium requis). Gardian réel et hébergeurs de production non testés.

## Retouche UX du 18 décembre 2026 — filets parasites

Adri signale de petits traits à gauche du montant journalier des JDD et de l'indication de temps de travail. Le sélecteur historique `.sub` sur `main` applique une bordure et un retrait de navigation à ces textes. Le lot 7 limitait déjà ce sélecteur au menu ; la séparation est renforcée sur toute l'application : `menu-subnav` / `menu-subnav-heading` pour la navigation, `text-note` pour les informations secondaires. Le filet du sous-menu reste volontairement visible.

**Contrôles** — 181 tests du dépôt, 11 scénarios de navigateur, builds standard et autonome réussis. Vérification du tarif JDD et du temps de travail en thème clair et sombre, à 390 et 1 366 px, y compris avec simulation de l'ancienne règle globale. Contrôle du filet et du lien Historique du sous-menu. Sur 375 combinaisons profil-écran-largeur, 1 086 occurrences visibles de textes secondaires vérifiées sans bordure, marge ni retrait à gauche ; aucun ancien élément `.sub`. Cette retouche est isolée sur la branche de recette, pas fusionnée dans `main`.

## Décision métier du 18 décembre 2026 — clôture de campagne (PV-31)

La date de clôture est facultative et indicative. Son échéance ne clôture pas la campagne et ne déclenche aucune action de fermeture de saisie. Seul le profil RH (distinct du profil administrateur) peut clôturer une campagne ouverte, avant ou après cette date. La confirmation liste les dossiers non finalisés et compte les mesures non validées ; elle n'entraîne aucune validation implicite. La fermeture est immédiate, journalisée et les données restent consultables.

**Contrôles** — 181 tests du dépôt et 10 scénarios de navigateur réussis : création sans date autorisée par le modèle, ancienne action de jalon ignorée, date effaçable et conservée après rechargement, absence de commande de clôture pour l’administrateur, avertissement RH, annulation et confirmation sans validation du dossier restant. Les autres transitions ne sont pas arbitrées ici.

## Contre-recette du 18 décembre 2026

**Les six anomalies A1 à A6 sont corrigées sur la branche `ux/lot-7-recette`.** Les résultats du 17 décembre ci-dessous restent comme preuve de la recette initiale.

| Écart | Correction | Vérification |
|---|---|---|
| A1 | Pile commune de fenêtres, seule la fenêtre supérieure est active. Restitution du focus et retrait du verrou à la dernière fermeture. | Transmission depuis la fiche sur ordinateur et mobile, envoi depuis l’accueil et annulation de la confirmation. Les deux cycles complets aboutissent sans actualisation après envoi. |
| A2 | Les exceptions de la campagne active clôturée passent en lecture seule (ajout, retrait, lot et forfait), avec garde dans le modèle et dans les deux écrans. Les effectifs concernés et exclus sont distingués. | Ajout, remplacement, lot et retrait refusés après clôture, état inchangé. Fiche et paramètres contrôlés après actualisation. Retour à la gestion des exceptions quand la campagne est ouverte. |
| A3 | Confirmation commune pour l’effacement d’un import et la remise à zéro de la démo, avec avertissement sur la perte des données locales. L’annulation conserve l’import et les mesures. | Prime fictive de 500 € conservée après annulation des deux commandes et rechargement. Effacement confirmé puis vérifié après rechargement. |
| A4 | Fond et texte adaptés au thème, titres et historique de fiche en bleu de texte lisible. | Contrôles de contraste automatisés en thème clair et sombre, sur les deux formats testés. |
| A5 | Texte visible et libellé accessible cohérents sur le lien de marque. | Contrôle du nom accessible et passage axe-core. |
| A6 | Zone de défilement du menu distincte du pied de navigation. | Clic, prise de focus et visibilité de la cible Historique à 768, 900 et 1 080 px de hauteur. |

**Résultats** — 178 tests du dépôt réussis, 9 scénarios de navigateur dédiés réussis (dont les 5 contrôles de la première recette), 375 contrôles de vue réussis, 72 analyses axe-core sans violation dans les combinaisons essayées. Les builds standard et autonome passent. L’avertissement de taille du script principal persiste.

Pour rejouer les contrôles ciblés sans dépendre de l’archive précédente, depuis la racine du dépôt :

```sh
npm ci
npm test
npm run build
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/recette-lot7.py
```

Le script embarque son jeu CSV fictif. La variable `CHROMIUM_PATH` permet d’utiliser un Chromium installé sur le poste. Les nouveaux tests du modèle sont dans [regles-exceptions.test.ts](../tests/regles-exceptions.test.ts).

**Limites** — La règle de clôture PV-31 est précisée ci-dessus ; les autres transitions restent à arbitrer. Les exceptions permanentes restent transversales aux campagnes ; le verrou concerne la campagne active clôturée et les exceptions propres à celle-ci. Une photographie historique de l’ensemble du référentiel nécessiterait un chantier distinct. Le SSO réel, les appareils physiques et l’intégration des changements propres à `main` restent à vérifier. Aucune fusion n’a été effectuée.

## Recette initiale du 17 décembre 2026

**Avis du 17 décembre 2026 — différer la fusion.** Un blocage du parcours manager, deux risques majeurs sur les données et trois écarts de lisibilité ou d’accès ont été reproduits sur le cumul des priorités 1 à 5. Une décision métier sur la clôture reste ouverte. Cette recette documente les écarts et ne modifie aucun comportement de REM.

| Référence | Portée | Effet constaté |
|---|---|---|
| A1 · Bloquant | Manager, ordinateur et mobile | L’envoi depuis la fiche aboutit, puis l’écran ne répond plus aux clics. |
| A2 · Majeur | RH, campagne clôturée | Une nouvelle exclusion modifie l’effectif à examiner après clôture. |
| A3 · Majeur | Imports et démo | Un clic efface les données importées et les propositions locales sans confirmation. |
| A4 · Modéré | Thème sombre | L’état « À examiner » et les titres de la fiche manquent de contraste. |
| A5 · Mineur | Accessibilité du lien d’accueil | Le nom accessible du lien ne reprend pas tout le texte visible. |
| A6 · Mineur | Menu des paramètres sur ordinateur | La commande « Historique » disparaît presque entièrement sous le pied du menu. |

**Pour continuer à tester dès maintenant**, terminer la revue, fermer la fiche et transmettre depuis l’accueil ou « Mes propositions ». Si l’écran est déjà bloqué après l’envoi, actualiser la page et ouvrir « Suivre ma validation ». Le dossier a été transmis lors de nos essais. Vérifier son état avant toute nouvelle tentative.

## Version et méthode

- Version de référence [ad86a8f3](https://github.com/Crookix/REM/commit/ad86a8f3799b14e5bd7b04483a7b5fc991bb99a2) de `ux/priorite-5-vocabulaire`. Compte rendu isolé sur `ux/lot-7-recette`. La branche `main` a évolué séparément, notamment sur la connexion à la démo REMCO.
- Application compilée localement depuis les fichiers de cette révision. Node 24, Chromium 158, profils et classeurs fictifs, contextes de navigation isolés. Trajets réalisés dans l’interface avec lecture de l’état local pour contrôler les résultats. Le changement de profil dans la démo représente le passage d’un acteur à l’autre.
- Deux serveurs locaux de développement sur une base SQLite temporaire commune pour les habilitations. Un compte administrateur et un compte de test distinct. Le fournisseur d’identité OIDC est simulé dans les tests serveur.
- Les contrôles mobiles reproduisent les dimensions des écrans dans Chromium. Les appareils physiques, Safari, Firefox, le SSO Gardian réel, l’hébergement et la connexion de `main` restent hors de cette exécution. Le partage simultané des campagnes entre postes et les exports vers le SI RH ne sont pas validés. Les [exports sont encore préparés dans le modèle](../specs/FEATURES.md).

## Résultats

| Contrôle | Vérifications | Résultat |
|---|---|---|
| Compilation | Installation selon le verrou npm, TypeScript, build standard et HTML de recette. Ouverture du fichier autonome et lecture d’un XLSX. | Réussi. Avertissement de taille du script principal, environ 521 ko minifié. Le fichier autonome indique « local » dans la copie sans métadonnées Git. |
| Tests existants | 145 tests de l’application et 32 du serveur dans 22 fichiers. | 177 réussis, aucun échec ni test ignoré. |
| Affichage et navigation | 125 combinaisons profil/écran sur 15 profils, chacune à 390 × 844, 768 × 1 024 et 1 366 × 900. Menus selon le rôle, titre visible, largeur de page, erreurs JavaScript et au plus un bouton principal visible dans le contenu. | 375 contrôles de vue réussis. Ces contrôles ne détectent pas un écran devenu inerte après un envoi ou un élément rogné dans un panneau. |
| Campagne 2028 | Dates incohérentes refusées, annulation puis création, reprise des paramètres, aucune mesure héritée, dotation de 40 NR, ouverture, clôture annulée puis confirmée et persistance. | Cycle terminé à 390 et 1 366 px, avec une actualisation à chaque passage à cause de A1. |
| Revue manager | 10 salariés de Maintenance mécanique, avancement, prime de performance de 800 €, prime exceptionnelle de 250 €, augmentation individuelle de 600 € hors statut, choix « Sans mesure ». Priorité manquante bloquée puis corrigée. | Valeurs et verrouillage contrôlés. A1 à la sortie de la fiche. Envoi direct depuis la liste et depuis l’accueil réussi. |
| Retour au manager | Motif trop court refusé, demande de correction, contrôle de l’accord explicite sans modification et annulation. Prime ramenée de 800 à 700 €, comparaison avant/après puis retransmission. | Réussi. Lors d’un autre passage, maintien des propositions après accord explicite et retransmission réussie. |
| Validation et alertes | N+1, CODIR puis Direction, contrôle de la destination et de l’état à chaque étape. Ouverture des deux alertes concernées sur ordinateur et mobile. Annulation puis validation groupée de deux dossiers par le N+1. | Réussi. Le dépassement d’enveloppe et la revue incomplète sont signalés avant envoi. |
| Annonces et bilan | Texte de l’annonce à 700 €, marquage puis annulation, 10 annonces enregistrées, filtre « Prime de performance » et « Validée », montant de 700 €, réinitialisation des filtres. | Réussi. Lecture seule du manager vérifiée après clôture. |
| Dotations et mesures | 40 NR répartis à 29 et 11, ajustement à 23 et 17, retour au prorata, dépassement signalé. CODIR limité à sa direction. Préremplissage de 9 primes à partir du taux, retrait ciblé et historique filtré. | Réussi. |
| Imports | En-tête sans NNI refusé. Annulation puis import XLSX avec 3 salariés et 2 équipes. Un doublon et une ligne incomplète écartés. Réimport XLSB avec un départ et une arrivée. | La prime de 500 € du salarié conservé reste présente après actualisation. A3 lors de l’effacement. |
| Organisation et délégations | Transfert vers une équipe en validation refusé. Transfert vers une équipe libre puis retour. Dates inversées refusées. Délégation en lecture, puis en saisie avec modification à 755 €. | Périmètre de 2 à 12 salariés, retour à 2 après chaque retrait. Édition réservée à la délégation de saisie. |
| Fermeture de saisie | Fermeture de COPM, saisie ordinaire verrouillée, transmission possible et correction du dossier renvoyé. | Comportement prévu par [RG-31](technique/02-regles-metier.md). La fermeture de saisie d’une direction est distincte de la clôture de la campagne. |
| Habilitations | Refus initial, ajout d’un droit de lecture, doublon refusé, ajout de la saisie, bascule entre les deux rôles, retrait des deux droits et reconnexion. | Périmètre de 10 salariés dans les deux cas. Transmission disponible en saisie uniquement. Accès refusé après retrait. |
| Navigation | Menu mobile, 12 rubriques de paramètres via la liste, recherche par NNI dans le périmètre, recherche « Reportings » et « Bilans », entrée au clavier, tabulation dans la fiche et Échap. | Réussi sur les parcours essayés. A6 dans le menu latéral. |
| Accessibilité | 72 contrôles automatisés avec axe-core 4.14.1, soit 18 combinaisons profil/écran × 2 thèmes × 2 largeurs. Inspection des écrans et vérifications au clavier en complément. | Constats A4 à A6. Ce passage ne constitue pas un audit complet de conformité. |

## Écarts et critères de reprise

Les repères A1 à A6 correspondent aux noms des captures dans `REM_Recette_Lot_7.zip`. Les enregistrements se trouvent dans `videos/`. Les captures ne contiennent que des données fictives.

### A1 · Envoi depuis la fiche, écran bloqué

1. Sur la démo initiale, choisir Karim Benali, ouvrir « Continuer la revue » puis « Sans mesure » pour le dernier salarié à examiner. Voir `A1-01-derniere-fiche.png`.
2. Cliquer sur « Transmettre mes propositions » dans la fiche, puis confirmer dans la fenêtre. Voir `A1-02-confirmation.png`.
3. Sur l’accueil, cliquer sur « Suivre ma validation ». Les clics restent sans effet. Le dossier est déjà chez le N+1, la fiche et la fenêtre sont fermées, mais la page conserve `.app.inert === true`. Voir `A1-03-page-bloquee.png` et `A1-05-bloque-mobile.png`.
4. Actualiser puis ouvrir le suivi. L’envoi persiste. Voir `A1-04-apres-actualisation.png`. En fermant la fiche avant de transmettre depuis l’accueil, le suivi fonctionne immédiatement. Voir `A1-06-contournement.png`.

**Piste technique.** Dans [useFocusTrap.ts](../src/components/useFocusTrap.ts), chaque fenêtre mémorise et restaure séparément la valeur initiale de `inert`. La confirmation peut fermer simultanément les deux fenêtres. Gérer les fenêtres actives en commun et rendre la page interactive à la dernière fermeture.

**À rejouer.** Sur ordinateur et mobile, vérifier le retour du focus, l’accès immédiat au suivi et l’envoi unique. En cas d’annulation, la fiche doit rester active et le reste de la page doit demeurer inaccessible jusqu’à la fermeture de la fiche. Vidéos `A1.webm` et `A1-mobile.webm`.

### A2 · Le périmètre d’une campagne clôturée change

1. En RH, clôturer la campagne 2027. L’accueil de Nora Robert indique encore « 0 sur 2 ». Voir `A2-01-cloturee.png` et `A2-02-avant.png`.
2. Revenir aux RH, ouvrir « Paramètres › Budget › Exceptions salariés ». Sélectionner Camille Rey, l’exclure pour cette campagne seulement et renseigner le motif. Voir `A2-03-exclusion.png`.
3. Actualiser et revenir à l’accueil de Nora Robert. L’exclusion persiste. La revue affiche « 0 sur 1 » et « Mes propositions » affiche « 1 salariés dans votre équipe » avec un filtre « Tous (2) ». Le décompte des personnes à examiner et celui des personnes listées sont insuffisamment distingués. Voir les captures A2-04 à A2-06.
4. Sur mobile, la fiche RH permet également l’ajout et le retrait après clôture. Les deux opérations figurent dans l’historique. Voir A2-07 et A2-08.

**Effet démontré.** L’effectif de la revue change après clôture. Aucune modification d’une rémunération déjà validée n’a été démontrée.

**À rejouer.** Appliquer la règle de clôture documentée dans [la matrice des droits](../specs/QUI-FAIT-QUOI.md) au niveau du [modèle](../src/state/model.ts), des [paramètres](../src/views/admin/Exceptions.tsx) et de la [fiche](../src/views/Fiche.tsx). Vérifier que les exceptions propres à la campagne restent figées, y compris par lot, que les totaux restent stables après rechargement et que les exceptions restent gérables en campagne ouverte. Vidéo `A2.webm`.

### A3 · Effacement immédiat des données locales

1. Importer le classeur fictif `valide.xlsx` avec le profil RH. Avec « Manager Test », renseigner une prime de performance de 500 € pour A12345. Voir `A3-01-proposition.png`.
2. En RH, revenir à « Imports et organisation » et cliquer une seule fois sur « Effacer les données importées ». Voir `A3-02-avant.png`.
3. REM réinitialise la démo immédiatement. Après actualisation, le fichier chargé et la prime ont disparu. Le classeur d’origine sur disque reste intact. Voir A3-03 et A3-04. Le bouton de réinitialisation de la barre de démonstration a le même effet.

**À rejouer.** Demander une confirmation qui annonce la perte des propositions et du paramétrage local, depuis les deux commandes. L’annulation doit tout conserver, y compris après actualisation. La confirmation seule peut réinitialiser. Vérifier [Donnees.tsx](../src/views/admin/Donnees.tsx), [Shell.tsx](../src/components/Shell.tsx) et `resetDemo`. Vidéo `A3.webm`.

### A4 · Contrastes en thème sombre

Sur « Mes propositions », l’état « À examiner » de Marc Olivier apparaît en gris très clair sur blanc. Le rapport de contraste mesuré est de 1,19 pour 1. Sur la fiche, le bleu de certains titres sur fond sombre atteint 2,64 pour 1. Même résultat à 390 et 1 366 px. Voir `A4-choix-390.png` et `A4-fiche-390.png`.

**À rejouer.** Adapter le fond et le texte de [revsel](../src/styles.css) ainsi que la couleur des [titres de la fiche](../src/views/Fiche.css) aux deux thèmes. Vérifier un contraste de 4,5 pour 1 au minimum pour ces textes.

### A5 · Nom accessible du lien d’accueil

Le lien de marque annonce « REM, accueil » alors que la zone visible comprend aussi « EDF » et, sur ordinateur, « Suivi de la reconnaissance ». Le contrôle `label-content-name-mismatch` le signale sur 68 des 72 écrans analysés, pour un seul composant partagé. Voir `accueil-kb-1366.png` et `accessibilite.csv`.

**À rejouer.** Harmoniser le texte visible et le nom accessible dans [Brand](../src/components/Shell.tsx), puis vérifier le lien dans le menu et l’en-tête mobile.

### A6 · Historique masqué à l’ouverture des paramètres

Avec le profil RH à 1 366 px de large, cliquer sur « Paramètres ». La dernière ligne du menu latéral est presque entièrement masquée par les commandes fixes. Un défilement dans ce menu suffit pour l’afficher. Le lien « Voir l’historique » du contenu fonctionne aussi. Constat reproduit à 768, 900 et 1 080 px de hauteur. Voir `A6-avant.png` et `A6-apres.png`.

**À rejouer.** Rendre le défilement de la liste perceptible et garder les commandes complètement visibles à la prise de focus. Contrôler à la souris et au clavier.

## Décision métier distincte des anomalies

À la date de la recette initiale, [PV-31](technique/10-points-a-valider.md) restait ouvert. REM permet de clôturer la campagne 2027 alors que le dossier « Conduite et exploitation » attend encore la décision du CODIR. La fenêtre demande confirmation sans récapituler les dossiers en cours. Voir `D1-cloture.png`. Décider si la clôture doit être empêchée ou si le nombre et la liste des dossiers doivent accompagner une confirmation explicite.

## Rejouer après correction

1. Sur une copie de la révision à vérifier, exécuter `npm ci`, `npm run typecheck`, `npm test`, `npm run build` et `npm run build:recette`.
2. Dans l’archive de preuves, conserver `retest.py` et `valide.xlsx` côte à côte. Avec Python et Playwright Chromium, lancer le script depuis la racine du dépôt. Le script sert uniquement le dossier local `dist` sur l’interface de bouclage. Il crée un contexte de navigation vierge par test.
3. Sur cette révision, le témoin d’envoi depuis l’accueil passe. Les quatre contrôles complémentaires reproduisent A1 sur les deux formats, A2 et A3. Ces cinq contrôles sont indépendants des 177 tests du dépôt. Après correction, les cinq doivent passer.
4. Rejouer les deux cycles, les contrôles de fermeture et d’annulation, puis les vérifications visuelles A4 à A6. Avant toute recette de déploiement, vérifier séparément l’intégration des changements propres à `main` et l’environnement d’authentification cible.

## Messages d'échec des imports (18 décembre 2026)

Build entreprise servi en local, profil RH, 1 440 px et 390 px, fichiers fictifs fabriqués pour l'occasion et fichier Paramètre réel (sans données personnelles). 22 contrôles sur 22 réussis, aucune erreur JavaScript.

| Fichier | Fichier Paramètre (Référentiels) | Extraction RH (Imports) |
|---|---|---|
| Classeur protégé par mot de passe | « Fichier protégé… enregistrez une copie sans protection » | idem |
| Classeur tronqué | « Fichier abîmé ou incomplet… » avec le détail technique | non rejoué (même fonction) |
| PDF | « Format non pris en charge (.pdf) » | idem |
| Fichier vide | « Le fichier est vide » | non rejoué (même fonction) |
| Classeur sans tableau attendu (onglets Accueil, Mon_Equipe) | onglets parcourus et exemples d'en-têtes attendus | onglets parcourus |
| Fichier Paramètre réel | bilan habituel, aucune partie introuvable | — |

Captures : dossier de projet `recette-import-erreurs/`. Tests unitaires : `tests/import-erreurs.test.ts`.


## Profils dans Organisation et réaffectation des salariés (18 décembre 2026)

Build entreprise (`npm run build`) servi en local, Chromium du conteneur, données de démonstration fictives.

- RH (Inès Gauthier), 1 366 px et 390 px : « Primes et profils » s'ouvre sous Paramètres › Organisation (fil d'Ariane et menu), Budget ne contient plus que la répartition des enveloppes. « Voir les 2 salariés du profil » ouvre la liste (ouverture au clavier vérifiée) ; sélection de 2 salariés, réaffectation à un autre profil : message « 2 salariés réaffectés. » avec Annuler, compteurs des deux profils mis à jour, choix conservé après actualisation. Carte « Sans profil » avec ses 3 salariés. Aucune erreur JavaScript, pas de défilement horizontal.
- Direction (Pauline Arnaud), 1 366 px et 390 px : listes visibles, sans case à cocher ni sélecteur de profil.
- Thème sombre (RH, 1 366 px) : lisible.
- `python3 tests/recette-lot7.py` : 10 tests sur 12 réussis ; les 2 échecs (`test_A6_historique_accessible`, `test_textes_secondaires_sans_filet`) sont identiques sur `main` sans cette modification.
- Commentaire de l'import : CSV fictif avec une colonne « Commentaire 1 » importé par les RH ; à 1 366 et 390 px, la fiche du salarié commenté affiche le bloc « Commentaire » sous la situation actuelle, la ligne « Commentaire RH » a disparu du bloc de l'extraction, et la fiche d'un salarié sans commentaire n'a pas de bloc vide. Aucune erreur JavaScript.
- Non vérifié : campagne clôturée (lecture seule assurée par `canProf`, couverte par les tests unitaires existants).

## RVI détaillée par dispositif (18 décembre 2026)

Build entreprise servi en local, données de démonstration fictives, profil RH.

- Suivi des enveloppes à 1 366 et 390 px, thèmes clair et sombre : tableaux « RVI · RPC » et « RVI · RPEM » sous la RVI, par direction, avec total ; aucune erreur JavaScript, pas de défilement horizontal.
- Bandeau d'enveloppes des propositions : cases « RVI · RPC » et « RVI · RPEM » après la RVI, filet pointillé ; sur téléphone, grille sur deux colonnes.
- Tests unitaires : `tests/rvi-dispositifs.test.ts` (dotation au taux du dispositif, RVI d'un salarié RPEM comptée en RPEM, somme des proposés = RVI, libellé « RPC »).
- Constat : sur la démo, RVI 52 500 € de dotation, contre 13 401 € (RPC) + 30 034 € (RPEM) au taux des dispositifs. Tranché par Adri : la RVI devient la somme des primes (voir ci-dessous).

## RVI = somme des primes (18 décembre 2026)

Build entreprise servi en local, données de démonstration fictives.

- RH, 1 366 et 390 px : Paramètres › Répartition des enveloppes n'a plus de répartition RVI ; tableau RVI en lecture seule (RPC 8 % : 13 401 €, RPEM 2,5 % : 30 034 €, total 43 435 €) ; « Régler les taux des primes » ouvre Primes et profils. Suivi des enveloppes : RVI 43 435 €, égale à RPC + RPEM.
- CODIR (Camille Laurent) : plus de RVI à répartir ; suivi de sa direction : 30 068 € de RVI.
- Aucune erreur JavaScript, pas de défilement horizontal.
- Tests unitaires : `tests/rvi-dispositifs.test.ts` (somme par équipe, RVI hors répartition, changement de taux), `tests/model.test.ts` (dotation RVI de la démo : 43 435 €).

## NR arrondis au dessous, reste affiché (18 décembre 2026)

Build entreprise servi en local, données de démonstration fictives, profil RH, 1 366 et 390 px.

- Enveloppe NR de l'unité passée à 40 : COPM 29, Exploitation 10 ; CPO 25 sous COPM ; « Reste à distribuer : 3 NR » en haut, « 1 » dans la colonne Reste de l'unité implicite, de COPM et de CPO. Valeur conservée après actualisation. Aucune erreur JavaScript.
- Tests unitaires : `tests/repartition-auto.test.ts` (arrondi au dessous sans redistribution ; total des équipes + reste = total de l'unité ; part du CODIR plafonnée).

## Une personne, plusieurs périmètres (18-19 décembre 2026)

Build entreprise servi en local, fichier RH fictif (« TEST Karine », NNI T00009, responsable de DIR NORD, DIR SUD et DIR EST dans l'onglet Organisation, et manager de l'équipe « Expatriés » par la colonne Manager-NNI), 1 366 et 390 px, thème clair.

- Avant : trois profils « Karine » dans la liste des profils. Après l'import : une seule ligne « Test Karine · Manager · DIR EST, DIR NORD, DIR SUD, Expatriés » ; profil `dir:T00009`.
- Menu du profil : « DIR EST, DIR NORD, DIR SUD, Expatriés », aucun choix de rôle. Menu de gauche : Propositions, Répartir les NR, Annonces.
- Propositions sur ses directions : écran de validation. Périmètre DIR NORD › SDUM NORD › Expatriés : « Mes propositions », « Transmettre mes propositions », saisie ouverte. Profil conservé après actualisation. Aucune erreur JavaScript.
- 19 déc., retour d'Adri (« Karine a encore trois profils ») : même parcours avec une colonne « Manager-NNI » sans NNI (nom seul) : une seule ligne Karine, ses trois directions et Expatriés. Profils connus par leur seul nom rattachés au NNI du seul salarié homonyme ; manager de plusieurs équipes : un seul profil pour toutes.
- 19 déc., fichier d'import fourni par Adri (non versionné, testé seulement en local) : la directrice de l'unité manage aussi deux équipes de l'état-major. Cause des trois profils : la colonne Manager-NNI écrit le NNI collé au nom (« NOM Prénom X00001AB »), non reconnu. Après correction : une seule ligne « … · Direction · <ses deux équipes> », profil Direction ; sur ses équipes : « Mes propositions ». 1 366 et 390 px, aucune erreur.
- Données de démonstration : liste des profils inchangée.
- Tests unitaires : `tests/responsables-direction.test.ts` (« une personne (un NNI), plusieurs périmètres » : un profil pour deux directions et son équipe, saisie sur son équipe et pas ailleurs, retrait d'une direction, onglet Organisation, anciennes données par nom, habilitations de démo sous son NNI) ; `tests/session.test.ts` (connexion CODIR + manager : un seul profil quelle que soit l'habilitation active) ; `tests/organigramme.test.ts` adapté.
- Non vérifié : connexion réelle par le SSO (pas de serveur Gardian ici).

## Codes DATA et profils pré-créés (19 décembre 2026)

Build entreprise servi en local, fichier RH fictif en CSV (5 salariés « Test … », NNI T00001 à T00005, colonne « Codification DATA » : RPC + PVPA, RPC + JDD, RPEM sans autonomie, un parti ou blanchi, un non éligible sans RVI), 1 366 et 390 px, thème clair. Le fichier « Outil Reconnaissance » fourni par Adri (données réelles) n'a servi qu'à l'analyse, hors dépôt.

- Après l'import : quatre profils « RPC + JDD », « RPC + PVPA », « RPEM », « Sans prime », marqués « créé d'après les codes DATA », règle dispositif + autonomie, primes cochées ; trace « Profils · créés d'après les codes DATA » dans l'historique. Écran Primes et profils : sélecteur « Autonomie du code DATA » et option « Sans RVI ».
- Fiche RH du salarié parti : autonomie, code DATA (retour à la ligne corrigé : le code débordait sur la colonne voisine) et signalement « Parti ou blanchi (code DATA) ». Profil manager : aucun champ de saisie ouvert pour ce salarié, saisie normale pour les autres ; le code DATA n'est pas montré au manager. Aucune erreur JavaScript.
- Tests unitaires : `tests/codes-data.test.ts` (10 tests : décodage, noms de profils, signalements, lecture de la colonne, création et ordre des profils, réimport sans doublon avec renommage et correction RH gardés, forfait déduit de l'autonomie, blocages parti / non éligible / longue maladie O1 / primes neutralisées, retrait toujours possible) ; `tests/jdd.test.ts` et `tests/snb-echelon.test.ts` adaptés. 252 tests passés, build passé.
- `tests/recette-lot7.py` : 10 sur 12 ; les deux échecs (`test_A6_historique_accessible`, `test_textes_secondaires_sans_filet`) existaient déjà avant cette branche.
- Non vérifié : import du vrai fichier XLSB d'entreprise de bout en bout dans l'application (structure différente de l'extraction) ; serveur d'entreprise.

## Congé maternité et colonnes manquantes de l'extraction (19 décembre 2026)

Build entreprise servi en local, fichier RH fictif en CSV (2 salariés « Test … », T00001 en congé maternité par le code DATA, avec masse RVI, taux réel et modulé de RVI A-1, deux commentaires, taux individuel et période DSN), 1 366 et 390 px, thème clair.

- Fiche RH de T00001 : « Commentaires » avec les deux textes, « Taux modulé de RVI A-1 », « Taux individuel de RVI » et « Période DSN ».
- Profil manager : RPC saisie à 2 000 € (4,2 % de la masse RVI projetée) : enregistrée, message « Congé maternité : 4,2 % de la masse RVI, sous le taux de l'an dernier (8 %) » et même mention sous le champ. Espaces insécables avant « % » ajoutées (le « % » passait seul à la ligne sur mobile). Aucune erreur JavaScript.
- Tests unitaires : `tests/maternite-colonnes.test.ts` (4 tests : lecture des colonnes, avertissement sans blocage, repli sur le taux réel, rien hors congé maternité). 256 tests passés, build passé.
- `tests/recette-lot7.py` : 10 sur 12, mêmes deux échecs déjà présents.
- Dotation RVI au taux individuel (décision d'Adri) : test unitaire `tauxRviDot` / `dotRviDisp` ; Paramètres › Répartition des enveloppes vérifié dans le navigateur avec deux taux individuels fictifs (8 % et 9 %) : RPC 8,5 %, masse 98 400 €, dotation 8 376 € (= 48 000 × 8 % + 50 400 × 9 %). 257 tests passés.
- Non vérifié : rappel avant la transmission dans l'interface (couvert par le test unitaire de `montantsAVerifier`).

## Intercomparaison du salaire fixe (19 décembre 2026)

Build entreprise servi en local, profil RH, fiche d'un salarié de la démonstration, 1 366 et 390 px, thème clair.

- Démonstration, sans table importée : bloc « Intercomparaison du salaire fixe » replié ; ouvert : « 30 salariés de plage G, 45 à 49 ans au niveau EDF SA (valeurs fictives de démonstration) », boîte à moustaches, déciles, quartiles et médiane, position aujourd'hui et au 31 décembre. Case « Même tranche d'âge » décochée : « 240 salariés de plage G, tout âge ».
- Fichier Paramètre fictif (onglet Data avec tranches d'âge et plafond, onglet Graphiques avec une table Intercomparaison de 180 clés) : le bilan d'import annonce « Intercomparaison des salaires : 180 profils » lue dans l'onglet Graphiques ; la fiche affiche ensuite « 50 salariés de plage G … au niveau EDF SA » avec les valeurs du fichier.
- Correction pendant la recette : la phrase sur l'échantillon débordait sur mobile (`text-note` sans retour à la ligne) ; retour à la ligne autorisé dans ce bloc. Aucune erreur JavaScript.
- Tests unitaires : `tests/intercomparaison.test.ts` (6 tests : lecture de la table et des macro-emplois ICH, clé, table importée et échantillon masqué sous 10, macro-emploi ICH, table fictive de démo puis échantillon de l'unité, position). 263 tests passés, build passé.
- `tests/recette-lot7.py` : 10 sur 12, mêmes deux échecs déjà présents.
- Non vérifié : vraie table EDF SA (non versionnée) ; profil manager (même composant, pas de droit particulier).

## Analyses du bilan (19 décembre 2026)

Build entreprise servi en local, données de démonstration (fictives), profils RH et manager, 1 366 et 390 px, thème clair.

- Profil RH, « Bilans et analyses » : sections « Fréquence des NR sur 3 ans (2025 à 2027) », « Taux de promotion 2027 », « Bénéficiaires par nombre de NR », « RVI par plage M3E » (sélecteur RPC / RPEM) et « JDD par plage M3E et par sexe » sous les sections existantes. Fréquence : 29 salariés de la population de référence, lignes au-delà du dernier nombre de NR atteint retirées. Promotion : 4 changements de GF sur 26, 15,4 %.
- RVI : avec des montants fictifs posés sur les 15 RVI de la démonstration, RPEM montre les boîtes à moustaches des plages F, G, H et du total, la répartition par tranche de 1 % en part des bénéficiaires de chaque plage, puis les taux mini, moyen, maxi et l'écart-type par plage et par sexe. Sans RVI attribuée : « Aucune RPEM attribuée pour l'instant ».
- Profil manager : mêmes sections, limitées à son équipe. Aucun débordement horizontal de la page à 390 px (les tableaux défilent dans leur cadre). Aucune erreur JavaScript.
- Correction pendant la recette : les identifiants des titres sont réécrits par l'application, les sections sont repérées par `data-ana` ; marge ajoutée au-dessus des tableaux par collège ; « Plus de 4 NR » raccourci en « 5 NR et + ».
- Tests unitaires : `tests/analyses.test.ts` (10 tests : collège, population de référence, fréquence sur 3 ans, plafond 9 NR, taux de promotion, bénéficiaires par NR, tranches de taux, boîtes à moustaches, plage × sexe avec écart-type, JDD). 273 tests passés, build passé.
- `tests/recette-lot7.py` : 10 sur 12, mêmes deux échecs déjà présents.
- Non vérifié : extraction réelle (colonnes Collège et Plage M3E remplies, code DATA en position 10) ; thème sombre.

## Bordereaux et faits générateurs (19 décembre 2026)

Build entreprise servi en local, données de démonstration (fictives), mesures de la démonstration passées en « validée » dans le navigateur pour la recette, profils RH et Direction, 1 366 et 390 px, thème clair.

- Paramètres › Campagne › Bordereaux et faits générateurs : nom et date de la CSP cadres saisis, gardés après actualisation. Table des sessions : « Sans date de CSP », 16 avancements au choix, 4 reclassements, 0 non statutaire (pas de date de CSP dans la démo).
- « Bordereaux » : classeur `Bordereaux_CS_sans_date.xlsx` ouvert avec openpyxl : onglets BRD AC, RD AC, BRD REC, RD REC exécution-maîtrise, BRD AC et RD AC cadres ; en-tête « COMMISSION SECONDAIRE DU PERSONNEL », CSP, titre, unité, puis les colonnes du fichier Excel.
- « ACR et ACRNS n° 01 » : deux fichiers `ACR_01_<unité>.xlsx` (N03 et G22, triés par NNI) et `ACRNS_01_<unité>.xlsx` (« NEANT ») ; le bouton passe à « n° 02 », aussi après actualisation. « Éditer EVIC et JDD n° 01 » : `EVIC_01` (rubriques 92, 312, 34F) et `JDD_01` (9Z14, 21 heures pour 3 jours).
- Profil Direction : écran en lecture, aucun bouton d'édition actif, note « réservées aux RH ». Pas de débordement de page à 390 px (tableaux défilants). Aucune erreur JavaScript.
- Corrections pendant la recette : accents gardés dans le nom des fichiers ; champ « Nom » de la CSP élargi ; bouton EVIC et JDD désactivé quand il n'y a rien à éditer ; date d'effet des NR au choix alignée entre bordereau et ACR (date de la mesure).
- Tests unitaires : `tests/bordereaux.test.ts` (8 tests : populations, BRD et RD AC, BRD et RD REC, longue maladie, en-tête de session, ACR et ACRNS numérotés, EVIC sur la période DSN et JDD en heures avec exclusions, droits). Codes par défaut mis à jour dans `regles-profils.test.ts` et `jdd.test.ts`.
- `tests/recette-lot7.py` : 10 sur 12, mêmes deux échecs déjà présents. 281 tests passés, build passé.
- Non vérifié : ouverture des fichiers dans Excel et intégration dans Ariel ; extraction réelle avec dates de CSP et période DSN.
