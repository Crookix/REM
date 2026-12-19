# 10. Points à valider et informations manquantes

Chaque point indique sa nature, ce que fait le code de `main` aujourd'hui, la proposition retenue dans cette documentation, et qui peut trancher. Tant qu'un point n'est pas tranché, **la proposition fait foi** dans les autres documents.

Nature : **Info manquante** (donnée absente du dépôt), **Décision** (choix à faire), **Anomalie** (comportement du code probablement non voulu), **Écart** (différence entre ce que l'interface annonce et ce que fait le code).

## 1. Architecture et annuaire

| Id | Nature | Sujet | Constat | Proposition | Qui |
|---|---|---|---|---|---|
| PV-01 | Info manquante | **Inscription Gardian** | Le serveur est prêt pour Gardian en OIDC (`server/auth.mjs`), mais l'émetteur, le client, la méthode d'authentification du client et la prise en charge de la fin de session ne sont pas connus (valeurs d'exemple dans `.env.example`). | Obtenir les valeurs listées dans [DEPLOIEMENT.md](../DEPLOIEMENT.md) et [07](07-authentification.md) §3.1. | Équipe Gardian |
| PV-02 | Info manquante | **Attribut qui porte le NNI** | `OIDC_CLAIM_NNI` vaut `sub` par défaut, sans confirmation. Le NNI est la clé des habilitations et des salariés. | Faire confirmer l'attribut ; s'il n'existe pas, table de correspondance identifiant Gardian → NNI tenue par les RH. | Équipe Gardian |
| PV-03 | Décision | **Pile, base et hébergement** | Serveur Node + SQLite intégrée. Le README évoque « SQLite par défaut, PostgreSQL ou SQL Server possibles » ; le déploiement vise Windows/IIS ou DEVCO (OpenShift), pipeline à écrire. | FastAPI + SQLAlchemy + PostgreSQL 16, conteneur DEVCO ; SQL Server si imposé par l'hébergeur (DDL à adapter). | Architecte, DEVCO |
| PV-04 | Décision | **Import RH côté serveur** | L'extraction est lue dans le navigateur et jamais envoyée (README : « aucun fichier n'est envoyé »). | Envoi au serveur, stockage chiffré temporaire, rapport avant application. | RH, RSSI |
| PV-05 | Décision | **Source des rôles** | Habilitations tenues dans REM par les RH (écran Droits) ; aucun groupe d'annuaire. | Garder les habilitations dans REM, gérées par les RH dans l'application (option A de [07](07-authentification.md) §3.3). | RH, RSSI |
| PV-15 | Info manquante | **Volumétrie et multi-unité** | La démo compte une seule entité ; l'import prend l'unité de la première ligne. | Hypothèse : une unité de 300 à 3 000 salariés par instance ; table `unite` prévue pour plusieurs. | Métier |

## 2. Droits et organisation

| Id | Nature | Sujet | Constat | Proposition | Qui |
|---|---|---|---|---|---|
| PV-06 | Anomalie | **Contrôles de droits côté client** | Le serveur ne vérifie que l'identité ; les droits sont dans `model.ts`. Plusieurs fonctions ne vérifient pas le rôle (`setCampStatus`, `setCampField`, `setCampLib`, `setEnv*`, `setPlage`, `setRviTaux`, `addDelegation`, `removeDelegation`, `replaceGrid`, `commitImport`, `setAnn`) : seul l'écran les cache. `setUser` reste appelable depuis la console. | Tous les contrôles côté serveur ([07](07-authentification.md) §3.4). En attendant, ajouter les contrôles manquants dans `model.ts`. | Développement |
| PV-07 | Résolu | **Gestion des habilitations** | L'administrateur gère les habilitations dans Paramètres › Droits (API `/api/habilitations`, journalisée) ; la ligne de commande reste pour le premier démarrage. | – | – |
| PV-08 | Anomalie | **Profil du circuit retrouvé par libellé** | `profilDe` rapproche le périmètre de l'habilitation des libellés de DUM, SDUM ou service (sans casse). Une faute de frappe donne un profil sans équipe ; deux libellés identiques sont confondus. Le rattachement N+1 saisi par les RH (`org.tm`) peut contredire l'habilitation `mdm`. Les périmètres `saisie` et `lecteur` sont aussi des libellés (`dansPerimetre` : identifiant, nom, service, SDUM ou direction de l'équipe) : deux niveaux homonymes élargissent le périmètre, un renommage dans l'extraction coupe l'accès. L'écran Droits signale seulement un libellé inconnu. | Périmètre stocké et choisi par code de l'extraction ; N+1 désigné par NNI. | RH |
| PV-09 | Anomalie | **Manager identifié par son nom** | `Team.mgr` est un nom, déduit de la colonne Manager ; changer le manager choisit un nom. | Manager par NNI (colonne « Manager-NNI » si elle existe dans l'extraction). | RH |
| PV-22 | Décision | **Accès aux exports SI RH** | Tout profil peut produire l'export SI RH de son périmètre. | Réserver aux RH ; tracer chaque export. | RH |
| PV-23 | Décision | **Délégation à un non-manager** | Seul un profil manager bénéficie d'une délégation. | Autoriser tout utilisateur désigné par les RH (adjoint). | Métier |
| PV-24 | Résolu | **Rôle d'administration** | Rôle `admin` : tous les droits RH, et lui seul donne ou retire des droits ; `REM_ADMINS` le donne au premier démarrage. | – | – |
| PV-25 | Résolu | **Cumul de rôles** | Une personne peut avoir plusieurs habilitations ; elle choisit son rôle actif dans son profil (`POST /api/moi/role`). | – | – |
| PV-32 | Résolu | **Matrice « Droits »** | Matrice refaite (administrateur, RH, Direction, CODIR, chef de service, manager, saisie et vue sur un périmètre) ; la ligne « Valider ou renvoyer une mesure » est retirée. | – | – |
| PV-34 | Anomalie | **Direction par défaut** | Sans désignation, la Direction est le premier utilisateur `dir` de la liste (`directorId`) ; en démo, `pa`. Après import, un profil générique « Direction ». | Désignation explicite obligatoire avant l'ouverture de la campagne (contrôle à l'ouverture). | RH |

## 3. Règles de gestion

| Id | Nature | Sujet | Constat | Proposition | Qui |
|---|---|---|---|---|---|
| PV-10 | Décision | **Lever une anomalie RH, rouvrir une mesure** | Une anomalie RH (`rhFlag`) ne se retire pas ; une mesure validée est définitive (sauf NR stratégique). | « Lever l'anomalie » (RH) ; « Rouvrir un dossier validé » (Direction, motif, campagne ouverte). | Métier |
| PV-12 | Info manquante | **Arrondis et proratisation** | Prorata au jour sur 365 jours, `Math.round`, dotations en % arrondies à la centaine, JDD au salaire mensuel ÷ 21,67. | Garder ces règles jusqu'à validation par la paie. | Paie, RH |
| PV-13 | Décision | **Calendrier non bloquant** | Les dates de transmission et de validation finale n'empêchent rien ; seul le statut compte. | Garder non bloquant avec alertes de retard ; option : bloquer la saisie après la date de transmission. | Métier |
| PV-20 | Décision | **Grille par campagne et figement** | Une seule grille pour toutes les campagnes ; la changer recalcule les fixes et les bilans, y compris des campagnes clôturées. | Grille rattachée à la campagne ; instantané des résultats à la clôture. | RH, paie |
| PV-26 | Décision | **Annulation** | Annulation globale à un niveau, effacée par l'envoi ou la validation d'un dossier. | Côté serveur, « Annuler » devient l'action inverse, par son auteur, sur la dernière action. | Métier |
| PV-27 | Anomalie | **Coût d'un NR quand le GF n'est pas validé** | `deltaFull` et `projection(…, valOnly)` prennent le changement de GF proposé comme base du NR même s'il n'est pas validé. | En mode « validées seulement », ne compter le GF que s'il est validé. | Paie |
| PV-28 | Anomalie | **Anomalie RH après modification** | Modifier une valeur remet la validation de plage à faux mais garde l'anomalie RH, qui reste affichée sur la nouvelle valeur. | Garder l'anomalie jusqu'à sa levée explicite (PV-10). | RH |
| PV-30 | Anomalie | **Champs inutilisés** | `Campaign.plafond` et `Campaign.delai` sont stockés et modifiables mais aucune règle ne les utilise. | Supprimer, ou préciser leur rôle (plafond de NR par salarié ? délai minimal entre deux NR ?). | Métier |
| PV-31 | Décision partielle | **Transitions de statut** | Clôture précisée le 18/12/2026 : date indicative facultative ; seule une action manuelle du profil RH clôture une campagne ouverte. Confirmation avec dossiers non finalisés, sans validation implicite. | Clôture traitée ; préciser les autres transitions (ouverture et réouverture). | RH |
| PV-35 | Décision | **Renvoi en cours de circuit** | Après un renvoi à l'étape 2 ou 3, le nouvel envoi repart du N+1. | Confirmer ; option : reprendre à l'étape qui a renvoyé. | Métier |
| PV-36 | Décision | **Alertes et validation** | Une anomalie RH ou un changement de plage non validé par les RH n'empêche pas de valider le dossier. | Confirmer, ou bloquer la validation finale tant qu'un changement de plage n'est pas validé par les RH. | RH |
| PV-37 | Décision | **Ajustement par un valideur** | Le valideur qui a le dossier peut modifier une mesure transmise sans justification ; le manager n'est pas prévenu. | Justification obligatoire et notification au manager. | Métier |
| PV-38 | Décision | **Exceptions héritées** | Les RH ne posent plus que `jdd` et `exclu`, mais `fj`, `date`, `montant` et `env` restent lues (et appliquées) pour les données existantes. | Reprendre ces exceptions en base telles quelles, sans permettre d'en créer, ou les convertir. | RH |
| PV-39 | Décision | **Mesures P2 et P3** | Indicatives, hors enveloppes, hors exports et hors coûts. Leur devenir après la campagne n'est pas décrit. | Les conserver comme vivier pour la campagne suivante (affichage), sans effet de paie. | Métier |

## 4. Données

| Id | Nature | Sujet | Constat | Proposition | Qui |
|---|---|---|---|---|---|
| PV-14 | Info manquante + Décision | **Extraction RH et import incrémental** | Aucun fichier d'exemple anonymisé dans le dépôt. Un import efface toutes les mesures, commentaires, examens, annonces, dossiers, attributions de NR et réglages d'organisation de **toutes** les campagnes, et remet libellés et enveloppes aux valeurs d'import (RG-101). | Obtenir la liste complète des colonnes et un exemple anonymisé ; import incrémental par NNI avec rapport (arrivées, départs, changements), sans effacer les mesures ni les paramètres. | RH |
| PV-16 | Décision | **Données personnelles** | L'extraction contient âge, sexe, absences, commentaires RH ; le sexe sert aux indicateurs d'égalité professionnelle de l'accueil. | Analyse RGPD avec le DPO : finalités, accès par rôle, conservation. | DPO, RH |
| PV-17 | Info manquante | **Formats SI RH** | Codes repris du fichier Excel (19 déc. 2026, RG-160) : N03 NR au choix, G22 GF ADP, G45 AI reconnaissance, 9Z14 JDD en heures. Restent non validés : G46 pour l'AI professionnalisation (« AI Promotion » dans le fichier), motifs des NR et GF de mobilité (AVC, REC, absents du fichier), rubriques (34F, 312, 92, 460, 583). Fichiers .xlsx téléchargés et numérotés. | Faire valider les trois formats par la paie ; téléchargement de fichier ; dépôt automatique à étudier. | Paie, SI RH |
| PV-18 | Décision | **Commentaire du manager** | Rattaché au salarié, sans campagne ; il persiste d'une campagne à l'autre. | Un commentaire par salarié et par campagne. | Métier |
| PV-29 | Anomalie | **Profils après import** | Après import, les profils RH restent ceux de la démo (noms fictifs) ; la Direction est un profil « Direction ». | Sans objet en cible (utilisateurs = habilitations). | – |
| PV-33 | Décision | **Reprise des données du navigateur** | Chaque navigateur a sa propre copie ; aucune n'est la référence. | Pas de reprise, sauf export ponctuel validé par les RH pour une campagne en cours. | RH |
| PV-40 | Anomalie | **Année des données codée en dur** | `ANNEE_DONNEES = 2026` (`calendar.ts`) sert à l'âge et aux anciennetés estimés ; il faudra le changer chaque année. | Prendre l'année de l'extraction (date du fichier) ou l'année précédant la campagne. | RH |

## 5. Fonctions

| Id | Nature | Sujet | Constat | Proposition | Qui |
|---|---|---|---|---|---|
| PV-21 | Décision | **Notifications** | « Notification envoyée », « signalée à la direction et aux RH » : simples messages à l'écran ; personne n'est prévenu. | Courriel ou Teams à l'envoi d'un dossier, au renvoi et à la validation finale. | Métier |

## 6. Points des versions précédentes résolus dans `main`

| Ancien point | Résolution constatée |
|---|---|
| Aucune authentification, menu « Vous êtes » | Connexion Gardian ou proxy SSO ; le sélecteur de profil n'existe plus qu'en démonstration (PV-01 et PV-02 restent pour la configuration). |
| Périmètre du manager de managers : toutes les équipes | Le chef de service et le membre du CODIR ne voient que les équipes dont le circuit passe par eux (`allowedTeams`). |
| Arbitrage mesure par mesure par la direction | Remplacé par la validation du dossier d'équipe (RG-90 à RG-95). |
| Contrôle RH « Conforme » sur chaque mesure, y compris les brouillons | Les RH valident seulement les changements de plage et signalent des anomalies, sur les mesures transmises (RG-72, RG-73). |
| Date du jour codée en dur pour les délégations | `today()` donne la date réelle (`calendar.ts`) ; seule l'année des données reste fixe (PV-40). |
| Date d'effet d'une prime héritée du NR | Les dates viennent de la règle de chaque type de mesure (RG-25). |
| Dotation NR par ratio d'effectif | Attribution par direction puis répartition par le membre du CODIR (RG-82 à RG-84). |
| Assistant par mots-clés | Retiré de l'application. |
| Habilitations seulement en ligne de commande, une par personne | Écran Droits et API `/api/habilitations` réservés à l'administrateur, rôles cumulables avec rôle actif (PV-07, PV-24, PV-25). |
| Rôle « coordination » | Supprimé ; les habilitations `coord` existantes sont converties en `rh` au démarrage (`db.mjs`). |
