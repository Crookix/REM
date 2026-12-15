# 10. Points à valider et informations manquantes

Chaque point indique sa nature, ce que fait le code aujourd'hui, la proposition retenue dans cette documentation, et qui peut trancher. Tant qu'un point n'est pas tranché, **la proposition fait foi** dans les autres documents.

Nature : **Info manquante** (donnée absente du dépôt), **Décision** (choix à faire), **Anomalie** (comportement du code probablement non voulu), **Écart** (différence entre ce que l'interface annonce et ce que fait le code).

## 1. Choix d'architecture

| Id | Nature | Sujet | Constat | Proposition | Qui |
|---|---|---|---|---|---|
| PV-01 | Info manquante | **Annuaire d'entreprise** | Aucune authentification dans le code. Type d'annuaire inconnu. | OIDC avec Microsoft Entra ID, flux code + PKCE en mode BFF ; SAML en repli. | IAM, RSSI |
| PV-02 | Info manquante | **NNI dans l'annuaire** | Le lien utilisateur ↔ salarié ↔ équipe repose sur le NNI. | Émettre le NNI dans le jeton (`employeeId` ou claim dédié). Sinon : table de correspondance UPN ↔ NNI tenue par les RH. | IAM |
| PV-03 | Décision | **Pile et hébergement** | Frontend sur Cloudflare Pages ; le README prévoyait Cloudflare D1, incompatible avec un backend Python. | FastAPI + SQLAlchemy + PostgreSQL 16 ; API hébergée dans le SI ; frontend servi depuis le même domaine que l'API, ou Cloudflare Pages avec CORS et cookies inter-sous-domaines. | Architecte, exploitation |
| PV-04 | Décision | **Import RH côté serveur** | Le fichier est lu dans le navigateur et n'est jamais envoyé. | Envoi au serveur, stockage chiffré, rapport d'analyse avant application. | RH, RSSI |
| PV-15 | Info manquante | **Volumétrie et multi-unité** | La démo compte 27 salariés et une seule entité. | Hypothèse : une unité de 300 à 3 000 salariés. Si plusieurs unités : ajouter un niveau `unit` au modèle et au périmètre. | Métier |

## 2. Droits et organisation

| Id | Nature | Sujet | Constat | Proposition | Qui |
|---|---|---|---|---|---|
| PV-05 | Écart | **Périmètre du manager de managers** | `scopeTeams()` donne **toutes** les équipes à un MdM ; l'écran Délégations annonce « toutes ses équipes » ; le rattachement équipe → MdM (`org.tm`) est saisi mais jamais utilisé. | Restreindre le MdM aux équipes rattachées (`team.parent_manager_user_id`). | Métier |
| PV-06 | Anomalie | **Manager identifié par son nom** | `Team.mgr` est un nom ; changer le manager choisit un nom parmi les salariés ; deux homonymes sont confondus. | Identifier le manager par NNI (`team.manager_employee_id`), à partir de « Manager-NNI ». | RH |
| PV-07 | Décision | **Menu « Vous êtes »** | N'importe qui prend n'importe quel profil. | Supprimé. Option : « voir en tant que », en lecture, réservé au rôle `admin`, tracé, désactivé en production. | RSSI |
| PV-22 | Décision | **Accès aux exports SI RH** | Tous les profils peuvent copier les fichiers SI RH de leur périmètre. | Réserver les exports SI RH aux RH et à la coordination (et à la direction ?). | RH |
| PV-23 | Décision | **Délégation à un non-manager** | Seuls les profils manager peuvent recevoir une délégation. | Autoriser tout utilisateur désigné par les RH (adjoint, MdM). | Métier |
| PV-24 | Décision | **Rôle d'administration technique** | Inexistant. | Rôle `admin` : utilisateurs, rôles locaux, audit, sans accès aux mesures. | RSSI, exploitation |
| PV-25 | Décision | **Cumul de rôles** | Un profil = un rôle. | Plusieurs rôles par utilisateur (ex. RH qui manage une équipe), avec choix du rôle actif dans l'interface. | Métier |

## 3. Règles de gestion

| Id | Nature | Sujet | Constat | Proposition | Qui |
|---|---|---|---|---|---|
| PV-08 | Anomalie | **Dates codées en dur** | Âge, ancienneté calculés sur 2026 ; `TODAY = 2026-12-11` pour les délégations ; ancienneté au 31/12/2026 à l'import. | Date de référence de l'extraction (ou 31/12 de l'année précédant la campagne) pour l'âge et l'ancienneté ; date du jour serveur pour les délégations. | RH |
| PV-09 | Info manquante | **Arrondis et proratisation** | L'écran Paramétrage indique « Les règles d'arrondi et de proratisation restent à confirmer ». Prorata sur 365 jours, arrondi `Math.round`, dotation arrondie à la centaine. | Garder les règles du prototype (RG-02, RG-33, RG-62) jusqu'à validation par la paie. | Paie, RH |
| PV-10 | Décision | **Lever une anomalie RH, dé-valider** | Une anomalie RH ne peut pas être retirée (seule la direction peut passer outre). Une mesure validée est définitive. | Ajouter « Lever l'anomalie » (RH) et « Rouvrir » (direction, avec justification, campagne ouverte). | Métier |
| PV-11 | Anomalie | **Actions RH sur un brouillon** | Les boutons « Conforme » et « Signaler » sont proposés aux RH sur toute mesure non validée, brouillons compris. | Limiter le contrôle RH aux mesures transmises ou renvoyées. | RH |
| PV-13 | Décision | **Calendrier non contraignant** | Les dates de transmission et d'arbitrage sont affichées mais ne bloquent rien. | Garder non bloquant ; ajouter une alerte visuelle après échéance. Option : blocage de la saisie manager après la date d'arbitrage. | Métier |
| PV-19 | Anomalie | **Date d'effet par défaut d'une prime** | Une prime ou une augmentation créée après un NR hérite de la date du NR (1er janvier) au lieu du 1er mars (RG-46). Les primes n'ont pas de champ date dans l'interface. | `pp`, `pe` : toujours `effetPrime` ; `ai` : `effet` ; `nr` et `gf` : date partagée. | RH, paie |
| PV-20 | Décision | **Grille par campagne et figement** | Une seule grille globale ; changer la grille recalcule rétroactivement les fixes et les bilans de toutes les campagnes, y compris clôturées. | Grille versionnée rattachée à la campagne ; instantané des résultats à la clôture. | RH, paie |
| PV-26 | Décision | **Annulation** | Annulation globale à un niveau. | Annulation par mesure, par son auteur, dans un délai court ; pas d'annulation sur les paramètres (re-saisie). | Métier |
| PV-27 | Anomalie | **Coût NR en mode « validées seulement »** | `deltaFull` d'un NR utilise le changement de GF **proposé** même s'il n'est pas validé (base NR + 2). | En mode « validé », ne prendre le GF comme base que s'il est validé. | Paie |
| PV-28 | Anomalie | **Contrôle RH après modification** | Modifier une valeur remet `rhOk` à faux mais garde l'anomalie RH (`rh`) : une anomalie signalée sur l'ancienne valeur reste ouverte sur la nouvelle. | Comportement à confirmer ; probablement garder l'anomalie jusqu'à sa levée explicite (PV-10). | RH |

## 4. Données

| Id | Nature | Sujet | Constat | Proposition | Qui |
|---|---|---|---|---|---|
| PV-14 | Info manquante + Décision | **Extraction RH et import incrémental** | Seules 30 des ~68 colonnes sont décrites ; aucun fichier d'exemple anonymisé. Un import efface toutes les mesures, commentaires et réglages d'organisation de **toutes** les campagnes, et remet les paramètres de campagne à des valeurs fixes (RG-107). | Obtenir la liste complète des colonnes et un exemple anonymisé. Import incrémental par NNI, sans effacer les mesures ; rapport d'arrivées, de départs et de changements ; paramètres de campagne inchangés. | RH |
| PV-16 | Décision | **Données personnelles** | L'extraction contient âge, sexe, absences, commentaires RH ; l'usage du sexe n'apparaît nulle part dans les écrans. | Analyse RGPD avec le DPO ; ne pas importer le sexe si aucun usage (ou le réserver à des indicateurs d'égalité agrégés) ; limiter l'accès aux absences ; définir les durées de conservation. | DPO, RH |
| PV-17 | Info manquante | **Formats SI RH** | Codes motif (`AVC`, `REC`, `AI REC`) et rubriques de paie (`34F`, 312, 92, 460, 583) marqués « à confirmer » ; dépôt manuel. | Faire valider les formats Ariel ACR, EVIC et FG Non Stat par l'équipe paie ; décider d'un dépôt automatique ou manuel. | Paie, SI RH |
| PV-18 | Décision | **Commentaire du manager** | Rattaché au salarié, sans notion de campagne ; il persiste d'une campagne à l'autre. | Un commentaire par salarié **et par campagne**. | Métier |
| PV-29 | Anomalie | **Profils après import** | Après import, les profils RH, direction, coordination et MdM restent ceux de la démo (noms fictifs). | Sans objet en cible (profils issus de l'annuaire). | – |

## 5. Fonctions

| Id | Nature | Sujet | Constat | Proposition | Qui |
|---|---|---|---|---|---|
| PV-12 | Décision | **Assistant** | Réponses calculées localement par mots-clés ; aucun modèle d'IA. | Porter tel quel côté serveur. Un assistant à base de modèle de langage est une évolution distincte (hébergement, confidentialité des données de rémunération). | Métier, RSSI |
| PV-21 | Décision | **Notifications** | Les messages « signalée à la direction et aux RH » sont de simples notifications à l'écran ; personne n'est prévenu. | Notifications par courriel ou Teams (transmission, renvoi, anomalie), ou tableau de bord des nouveautés. | Métier |

## 6. Hors périmètre relevé au passage

- Le README annonce « `main` est publiée en production » alors que le dépôt n'a pas de branche `main` (branche par défaut `claude/project-thread-ox562t`).
- `Métier` et `Majoration résidentielle` sont reconnues à l'import mais jamais utilisées.
