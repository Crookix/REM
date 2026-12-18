# 04. Contrats d'interface Front / Back

Ce document décrit d'abord les routes **[Existant]** du serveur Node.js, puis l'API REST **[Proposé]** que le backend Python devra exposer pour que les données de campagne quittent le navigateur. La spécification formelle est dans [openapi.yaml](openapi.yaml) (OpenAPI 3.1) ; elle contient les deux parties, les routes cibles étant marquées `x-statut: propose`.

## 1. Routes existantes du serveur Node [Existant]

Source : `server/app.mjs`. Toutes les réponses JSON sont en UTF-8 ; les pages d'erreur de connexion sont en HTML.

| Méthode | Chemin | Réponse | Notes |
|---|---|---|---|
| GET | `/health` (ou `/sante`) | `200 {"statut":"ok"}` ; `503 {"statut":"base indisponible"}` | Contrôle de santé (ping SQLite). Sans authentification. |
| GET | `/auth/connexion` | `302` vers Gardian | Crée la transaction (`state`, vérificateur PKCE, `nonce`, 10 min) et pose le cookie `rem_connexion`. Hors mode `oidc` : `302 ./`. |
| GET | `/auth/retour?code=…&state=…` | `302 ../` + cookie `rem_session` | Vérifie `state` (cookie + base), échange le code, lit le NNI (`OIDC_CLAIM_NNI`). Erreurs en page HTML : 400 « Connexion expirée », 401 « Connexion refusée / impossible ». |
| GET | `/auth/deconnecte` | Page HTML 200 | Page de sortie si aucune URL de fin de session SSO ; lien de reconnexion explicite. |
| POST | `/auth/deconnexion` | `200 {"url": "<fin de session Gardian>" \| null}` ; `403 {"erreur":"requete_refusee"}` | Exige `X-Requested-With: fetch` et une origine du même site. Supprime la session et le cookie. |
| GET | `/api/moi` | voir §1.1 | Identité et rôle actif. |
| POST | `/api/moi/role` | voir §1.2 | Change le rôle actif (personne qui cumule plusieurs habilitations). |
| GET, POST | `/api/habilitations` | voir §1.3 | Liste et ajout des habilitations. |
| PUT, DELETE | `/api/habilitations/{id}` | voir §1.3 | Modification et retrait d'une habilitation. |
| * | `/api/*`, `/auth/*` (autres) | `404 {"erreur":"introuvable"}` | |
| GET, HEAD | tout autre chemin | fichier de `dist/`, sinon `index.html` | Autres méthodes : `405 {"erreur":"methode_refusee"}`. |

### 1.1 `GET /api/moi`

| Cas | Statut | Corps |
|---|---|---|
| Connecté et habilité (ou NNI dans `REM_ADMINS`) | 200 | `{"nni":"A12345","nom":"Karim Benali","role":"manager","equipe":"Mécanique","mode":"oidc"}` |
| Idem, avec plusieurs habilitations | 200 | `{"nni":"B67890","nom":"Inès Gauthier","role":"rh","equipe":null,"actif":4,"roles":[{"id":4,"role":"rh","equipe":null},{"id":9,"role":"manager","equipe":"Mécanique"}],"mode":"oidc"}` |
| Pas de session | 401 | `{"erreur":"non_connecte","connexion":"auth/connexion"}` (`connexion` vaut `null` hors mode `oidc`) |
| Connecté sans habilitation | 403 | `{"erreur":"non_habilite","nni":"A12345","nom":"Karim Benali"}` |

`role` est le rôle actif ∈ `admin`, `rh`, `dir`, `mdm`, `manager`, `saisie`, `lecteur`. Avec plusieurs habilitations, la réponse contient aussi `actif` (identifiant de l'habilitation active) et `roles`. `equipe` est le périmètre texte de l'habilitation active (libellé ou code d'équipe, de service, de SDUM ou de DUM ; `null` pour l'administrateur, les RH et la Direction). `mode` ∈ `oidc`, `entete`, `dev`.

Le frontend (`session.ts`, `ouvrirSession`) interprète une réponse non JSON ou un 404 comme « pas de serveur REM » et passe en démonstration.

### 1.2 `POST /api/moi/role`

Corps `{"id": 9}` (identifiant d'une habilitation de la personne). Exige `X-Requested-With: fetch` et le même site. Réponses : `200` avec le même corps que `/api/moi` et le cookie `rem_role` ; `403 {"erreur":"role_inconnu"}` si l'habilitation n'est pas à elle ; `401`. Le choix est journalisé (`role_actif`). Le frontend recharge la page (`choisirRole`).

### 1.3 `/api/habilitations`

Corps JSON limité à 16 Ko ; toute modification exige `X-Requested-With: fetch` et le même site.

| Méthode | Chemin | Qui (rôle actif) | Corps | Réponses |
|---|---|---|---|---|
| GET | `/api/habilitations` | admin, rh, Direction (`dir` sans périmètre) | – | `200 {"habilitations":[{id,nni,nom,role,equipe,maj_le,maj_par}],"historique":[{quand,nni,action,detail}],"modifiable":bool}` (50 derniers changements) ; `403 reserve_rh` |
| POST | `/api/habilitations` | admin | `{"nni","nom","role","equipe"}` | `201 {"habilitation":{…}}` (l'existante si identique) ; `400 invalide` (rôle inconnu, périmètre manquant) ; `409 soi_meme` |
| PUT | `/api/habilitations/{id}` | admin | `{"nom","role","equipe"}` | `200 {"habilitation":{…}}` ; ferme les sessions si rôle ou périmètre change ; `404` ; `409 soi_meme`, `409 dernier_admin` ; `400 invalide` (doublon) |
| DELETE | `/api/habilitations/{id}` | admin | – | `200 {"ok":true}` ; ferme les sessions ; `404` ; `409 soi_meme`, `409 dernier_admin` |

Autres refus : `403 reserve_admin` (modification par un non-administrateur), `403 requete_refusee` (autre site), `405 methode_refusee`, `413 trop_gros`, `400 json_invalide`.

### 1.4 En-têtes de sécurité [Existant]

`Content-Security-Policy` stricte (`default-src 'self'`, `frame-ancestors 'none'`, `form-action 'none'`…), `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `Permissions-Policy` restrictive, `Strict-Transport-Security` quand les cookies sont sécurisés. Fichiers de `assets/` en cache immuable, le reste en `no-cache`. Le backend Python doit les reprendre à l'identique.

## 2. Conventions de l'API cible [Proposé]

| Sujet | Convention |
|---|---|
| Base | Même origine que le site ; préfixe `/api`. Les routes `/health`, `/auth/*` et `/api/moi` gardent leur forme actuelle. |
| Format | JSON UTF-8 ; noms de champs en français, en camelCase, comme `/api/moi` (`nni`, `dateEffet`). Dates `aaaa-mm-jj`, horodatages ISO 8601 UTC. Montants en euros entiers, NR en unités entières, JDD en jours (pas de 0,5). |
| Authentification | Cookie de session `rem_session` (`HttpOnly`, `SameSite=Lax`, `Secure`). Aucun jeton dans le navigateur. |
| CSRF | Toute requête qui modifie (POST, PUT, PATCH, DELETE) porte `X-Requested-With: fetch` et une origine du même site (règle actuelle de `/auth/deconnexion`). |
| Autorisation | Chaque route vérifie le rôle **et** le périmètre (équipes visibles, étape du circuit) côté serveur : voir [07-authentification.md](07-authentification.md) §4. |
| Concurrence | Les ressources modifiables (mesure, dossier, campagne, enveloppe) portent un champ `version`. Une modification envoie `If-Match: "<version>"` ; si la ressource a changé : `412`. |
| Erreurs | `{"erreur":"<code>","message":"<texte affichable>","details":{…}}`. Codes HTTP ci-dessous. |
| Pagination | `?page=1&taille=200` sur les listes de salariés et de mesures ; réponse `{"elements":[…],"total":N}`. |
| Journal | Toute modification est tracée côté serveur (auteur = NNI de la session), sans champ « auteur » envoyé par le client. |

| HTTP | `erreur` | Cas |
|---|---|---|
| 400 | `requete_invalide` | Corps mal formé, valeur hors bornes (RG-06, RG-70, RG-74, RG-77) |
| 401 | `non_connecte` | Pas de session |
| 403 | `non_habilite`, `interdit` | Sans habilitation ; rôle ou périmètre insuffisant (ex. NR stratégique hors RH/Direction, RG-40) |
| 404 | `introuvable` | Ressource inconnue **ou hors périmètre** (on ne révèle pas son existence) |
| 409 | `regle_metier` | Règle refusée ; `details.regle` donne l'identifiant RG-xx et `message` le texte actuel de l'interface (ex. « Priorité à choisir pour Karim Benali. ») |
| 409 | `dossier_verrouille` | Modification d'une équipe dont le dossier est en validation (RG-31, RG-16) |
| 409 | `campagne_fermee` | Campagne non ouverte (RG-30) ou clôturée |
| 412 | `version_perimee` | `If-Match` ne correspond plus |
| 413 | `fichier_trop_gros` | Import > limite (ex. 20 Mo) |

## 3. Ressources de l'API cible [Proposé]

`{c}` = identifiant de campagne, `{nni}` = NNI, `{n}` = nature de mesure (`nr`, `gf`, `ai`, `pp`, `pe`, `jd`, `rs`), `{e}` = identifiant d'équipe, `{dum}` = code de DUM.

### 3.1 Session et utilisateur

| Méthode | Chemin | Droits | Rôle |
|---|---|---|---|
| GET | `/api/moi` | connecté | Identique à l'existant, enrichi de `perimetre` (équipes visibles), `profil` (manager, n1, codir, direction, rh), `droits` (liste d'actions autorisées) |

### 3.2 Campagnes et paramétrage

| Méthode | Chemin | Droits | Règles |
|---|---|---|---|
| GET | `/api/campagnes` | tous | Liste (id, nom, année, statut, dates) |
| POST | `/api/campagnes` | rh | RG-01, RG-02 ; `copierDe` optionnel |
| GET | `/api/campagnes/{c}` | tous | Campagne complète : calendrier, jalons, SNB, mois couverts, valeur du JDD, libellés, règles effectives, plages, taux de RVI, alertes, taux pré-remplis |
| PATCH | `/api/campagnes/{c}` | rh | Champs simples (RG-06) |
| POST | `/api/campagnes/{c}/statut` | rh | `{"statut":"ouverte"}` (RG-03, transitions à encadrer PV-31) |
| POST, PATCH, DELETE | `/api/campagnes/{c}/jalons[/{id}]` | rh | RG-05 |
| PUT | `/api/campagnes/{c}/regles/{cle}` | rh | RG-22, RG-24 ; réponse : règle effective + nombre de dates mises à jour |
| DELETE | `/api/campagnes/{c}/regles` | rh | Règles par défaut |
| PUT | `/api/campagnes/{c}/plages` | rh | RG-70 |
| PUT | `/api/campagnes/{c}/taux-rvi` | rh | RG-74 |
| PUT | `/api/campagnes/{c}/alertes` | rh | RG-77 |
| PUT | `/api/campagnes/{c}/taux-defaut` | rh | RG-75 |
| POST | `/api/campagnes/{c}/preremplissages` | rh | `{"nature":"pp"}` → nombre créé (RG-76) |
| DELETE | `/api/campagnes/{c}/preremplissages/{n}` | rh | Retire les pré-remplies non modifiées |
| GET | `/api/campagnes/{c}/historique` | rh, Direction | Journal de paramétrage (RG-07) |

### 3.3 Organisation et salariés

| Méthode | Chemin | Droits | Règles |
|---|---|---|---|
| GET | `/api/organisation` | tous | Hiérarchie DUM → SDUM → service → équipe **du périmètre**, managers, N+1, responsables de DUM |
| PATCH | `/api/equipes/{e}` | rh | `regroupement`, `managerNni`, `n1Nni` (RG-16, RG-92) |
| POST | `/api/salaries/{nni}/mutation` | rh | `{"equipe":"…"}` ; 409 `dossier_verrouille` (RG-16) |
| GET | `/api/campagnes/{c}/salaries` | tous | Salariés du périmètre (RG-17) avec situation, statut (RG-45), alertes (RG-77), examiné, annoncé, éligibilité JDD. Champs sensibles (âge, absences, sexe) filtrés selon le rôle (PV-16) |
| GET | `/api/campagnes/{c}/salaries/{nni}` | périmètre | Fiche : situation, projection (RG-65), historique 5 ans (RG-115), repères (RG-78), primes A-1 (RG-67), plages (RG-71), exceptions, commentaire |
| PUT | `/api/campagnes/{c}/salaries/{nni}/commentaire` | manager de l'équipe | RG-37 |
| PUT, DELETE | `/api/campagnes/{c}/salaries/{nni}/examen` | manager de l'équipe | `{"mode":"none"}` (sans mesure) ou `{"mode":"ok"}` (validé) ; DELETE = à examiner (RG-38) |
| PUT, DELETE | `/api/campagnes/{c}/salaries/{nni}/annonce` | manager de l'équipe | RG-110 |

### 3.4 Mesures

| Méthode | Chemin | Droits | Règles |
|---|---|---|---|
| GET | `/api/campagnes/{c}/mesures` | périmètre | Filtres `equipe`, `nature`, `statut` ; `rs` visible des RH et de la Direction seulement (RG-40) |
| PUT | `/api/campagnes/{c}/salaries/{nni}/mesures/{n}` | voir RG-30 à RG-33, RG-40 | Crée ou modifie : `valeur`, `type`, `priorite`, `dateEffet`, `plageVisee`. Valeur nulle sur un brouillon jamais transmis = suppression. Réponse : mesure, alertes, impact sur l'enveloppe |
| DELETE | `/api/campagnes/{c}/salaries/{nni}/mesures/{n}` | idem | Brouillon jamais transmis, ou `rs` |
| GET | `/api/campagnes/{c}/salaries/{nni}/mesures/{n}/journal` | périmètre | RG-36 |
| POST | `/api/campagnes/{c}/salaries/{nni}/dates-effet` | idem | `{"natures":["nr","gf"],"dateEffet":"2027-04-01"}` (RG-26) |
| POST | `/api/campagnes/{c}/salaries/{nni}/mesures/{n}/validation-plage` | rh | RG-72 |
| POST | `/api/campagnes/{c}/salaries/{nni}/mesures/{n}/anomalie` | rh | `{"texte":"…"}` (RG-73) |

Exemple de mesure :

```json
{
  "nni": "H33902",
  "nature": "gf",
  "type": "GF ADP",
  "valeur": true,
  "priorite": "P1",
  "plageVisee": "D",
  "dateEffet": "2027-01-01",
  "statut": "transmise",
  "valeurTransmise": true,
  "motifRenvoi": null,
  "anomalieRh": null,
  "plageValideeRh": false,
  "preremplie": false,
  "alertes": ["Changement de plage (E vers D) : à valider par les RH."],
  "surcoutAnnuel": 2652,
  "version": 7
}
```

### 3.5 Dossiers et circuit de validation

| Méthode | Chemin | Droits | Règles |
|---|---|---|---|
| GET | `/api/campagnes/{c}/dossiers` | périmètre | Un dossier par équipe : circuit, étape, valideur attendu, motif de renvoi, historique ; `?attente=moi` |
| GET | `/api/campagnes/{c}/dossiers/{e}` | périmètre | Dossier et ses mesures |
| POST | `/api/campagnes/{c}/dossiers/{e}/envoi` | manager de l'équipe | RG-93 ; 409 avec la liste des salariés sans priorité ou sans date |
| POST | `/api/campagnes/{c}/dossiers/{e}/validation` | valideur attendu | RG-94, RG-95 |
| POST | `/api/campagnes/{c}/dossiers/{e}/renvoi` | valideur attendu | `{"motif":"…"}` obligatoire |
| POST | `/api/campagnes/{c}/dossiers/validations` | valideur | `{"equipes":["t1","t2"]}` → résultat par équipe (RG-97) |
| PUT | `/api/campagnes/{c}/circuit` | rh | `{"direction":"<NNI>"}` (RG-92) |
| PUT | `/api/campagnes/{c}/circuit/equipes/{e}` | rh | `{"n1":"<NNI>"}` (RG-92) |

Exemple de dossier :

```json
{
  "equipe": "meca",
  "circuit": [
    {"nni": "C24680", "nom": "Hélène Marchetti", "etape": "n1"},
    {"nni": "D13579", "nom": "Camille Laurent", "etape": "codir"},
    {"nni": "E97531", "nom": "Pauline Arnaud", "etape": "direction"}
  ],
  "etape": 1,
  "attendu": "D13579",
  "verrouille": true,
  "valide": false,
  "motifRenvoi": null,
  "historique": [
    {"par": "Karim Benali", "le": "2027-01-15T09:12:00Z", "action": "Saisie validée"},
    {"par": "Hélène Marchetti", "le": "2027-01-17T14:03:00Z", "action": "Dossier validé"}
  ],
  "version": 3
}
```

### 3.6 Enveloppes

| Méthode | Chemin | Droits | Règles |
|---|---|---|---|
| GET | `/api/campagnes/{c}/enveloppes` | tous (rs : RH, Direction) | `?equipes=` ; par dispositif : dotation, proposé, validé (RG-81, RG-85) |
| PUT | `/api/campagnes/{c}/enveloppes/{dispositif}` | rh, dir | `pp`, `pe`, `rc`, `gl` : `mode`, `pct`, `valeurs`, `libelle` (RG-81, RG-87) ; `nr` refusé |
| PUT | `/api/campagnes/{c}/directions/{dum}/nr` | rh | `{"responsable":"<NNI>","total":24,"remiseAZero":false}` (RG-83) |
| GET | `/api/campagnes/{c}/directions/{dum}/nr` | rh, responsable | Total, répartition, prorata proposé (RG-84), `valable` |
| PUT | `/api/campagnes/{c}/directions/{dum}/nr/repartition` | responsable | `{"valeurs":{"meca":12,"auto":10}}` (RG-84) |
| PUT | `/api/campagnes/{c}/reserve` | rh | `{"nr":4}` (RG-42) |
| GET | `/api/campagnes/{c}/tableau-de-bord` | tous | Indicateurs de l'accueil (`dash`) |

### 3.7 Exceptions et délégations

| Méthode | Chemin | Droits | Règles |
|---|---|---|---|
| GET | `/api/campagnes/{c}/exceptions` | rh | |
| POST | `/api/campagnes/{c}/exceptions` | rh | `{"nnis":["H40218"],"genre":"jdd","valeur":true,"motif":"…","permanente":false}` → `{"posees":1,"refus":[]}` (RG-53 à RG-56) |
| DELETE | `/api/exceptions/{id}` | rh | |
| GET | `/api/delegations` | rh ; bénéficiaire | |
| POST | `/api/delegations` | rh | RG-18 |
| DELETE | `/api/delegations/{id}` | rh | |

### 3.8 Import RH et barème

| Méthode | Chemin | Droits | Règles |
|---|---|---|---|
| POST | `/api/imports` | rh | `multipart/form-data` (fichier .xlsb/.xlsx) → `202` + rapport d'analyse : lignes lues, anomalies, arrivées, départs, changements |
| GET | `/api/imports/{id}` | rh | Rapport |
| POST | `/api/imports/{id}/application` | rh | Applique (RG-101, à revoir en incrémental PV-14) |
| GET | `/api/bareme` | tous | Grille NR × échelon |
| PUT | `/api/bareme` | rh | RG-103 |

### 3.9 Reportings et exports

| Méthode | Chemin | Droits | Règles |
|---|---|---|---|
| GET | `/api/campagnes/{c}/bilan` | tous (périmètre) | `?mode=prop\|val&equipe=&nature=&statut=` (RG-111) |
| GET | `/api/campagnes/{c}/exports/csv` | tous (périmètre) | `text/csv; charset=utf-8`, séparateur `;` (RG-112) |
| GET | `/api/campagnes/{c}/exports/si-rh` | rh **[À valider PV-22]** | Fichier texte en 4 sections (RG-113) ; tracé |
| GET | `/api/campagnes/{c}/exports/synthese` | tous (périmètre) | RG-114 |

### 3.10 Habilitations et journal

`/api/moi/role` et `/api/habilitations` existent déjà (§1.2, §1.3) : le backend Python les reprend avec les mêmes chemins, corps et codes d'erreur. Évolution proposée : le périmètre est envoyé par **code** de l'organisation (`perimetreCode`) en plus du libellé (PV-08).

| Méthode | Chemin | Droits | Rôle |
|---|---|---|---|
| GET | `/api/journal` | admin | Connexions, changements de rôle actif et d'habilitation, exports, refus d'accès |

## 4. Correspondance avec le modèle actuel

Chaque route cible remplace une fonction de `src/state/model.ts` ; la vérification de droits qu'elle contient passe côté serveur.

| Fonction actuelle | Route cible |
|---|---|
| `setVal`, `setPri`, `setMot`, `setPlageCible` | `PUT …/mesures/{n}` |
| `setDate` | `POST …/dates-effet` |
| `rhOk`, `rhFlag` | `POST …/validation-plage`, `POST …/anomalie` |
| `submitTeam`, `reviewTeam` | `POST …/dossiers/{e}/envoi`, `…/validation`, `…/renvoi` |
| `configureReview` | `PUT …/circuit`, `PUT …/circuit/equipes/{e}` |
| `grantNR`, `allocateNR`, `prorataNR` | `PUT/GET …/directions/{dum}/nr[/repartition]` |
| `setEnvMode`, `setEnvValue`, `setEnvParam`, `setCampLib` | `PUT …/enveloppes/{dispositif}` |
| `addExc`, `addExcs`, `removeExc` | `POST …/exceptions`, `DELETE /api/exceptions/{id}` |
| `createCamp`, `setCampStatus`, `setCampField`, `addJalon`… | `/api/campagnes…` |
| `setRegle`, `resetRegles`, `setPlage`, `setRviTaux`, `setAlerte`, `setTauxDef` | `PUT …/regles…`, `…/plages`, `…/taux-rvi`, `…/alertes`, `…/taux-defaut` |
| `preremplir`, `retirerPreremplies` | `POST/DELETE …/preremplissages` |
| `setComment`, `setRev` (`RevMode`), `setAnn` | `PUT …/commentaire`, `…/examen`, `…/annonce` |
| `orgSet` | `PATCH /api/equipes/{e}`, `POST /api/salaries/{nni}/mutation` |
| `addDelegation`, `removeDelegation` | `/api/delegations` |
| `commitImport`, `replaceGrid` | `/api/imports…`, `PUT /api/bareme` |
| `bilanData`, `exportTxt`, `dash` | `…/bilan`, `…/exports/*`, `…/tableau-de-bord` |
| `server/habilitations.mjs` (CLI) | Commande d'administration du backend Python (premier démarrage, secours) |


**Garde de la démo publique (distincte de l'API d'entreprise)** : `POST /__demo/deconnexion` avec `X-Requested-With: fetch` et origine identique renvoie 200 `{"url":"/__demo"}`, expire le cookie `rem_demo` et désactive le cache. Une méthode autre que POST renvoie 405 ; une requête étrangère 403. Les données locales restent inchangées.
