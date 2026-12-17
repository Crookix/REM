# Fonctionnalité : jalons avec action et saisie par direction

**Dossier** : `specs/002-jalons-actions`
**Créée le** : 17 décembre 2026
**Statut** : PR 43 fusionnée le 17 déc. 2026 ; suite en revue (PR 44, branche `claude/project-thread-wa0lhr`)
**Demande d'Adri (17 déc. 2026)** : « Il faut que les RH puissent créer plusieurs jalons comme c'est fait actuellement, mais potentiellement avec une action, exemple : fin de saisie ⇒ il faut que ça bloque la saisie aux managers. Avec possibilité ensuite d'ouvrir/fermer pour une direction. »

Ce fichier garde tout ce qui est décidé et fait pour cette fonctionnalité. Il est mis à jour à chaque étape.

## Existant (17 déc. 2026)

- Les RH ajoutent des jalons libres (nom et date) dans Paramètres › Campagne (`addJalon`, `setJalon`, `removeJalon`). Ils ne font qu'apparaître dans le calendrier.
- Les quatre dates fixes (ouverture, limite de transmission, validation finale, clôture) donnent l'étape affichée (`phase`) mais **ne bloquent rien** (RG-04) : seul le statut `ouverte` autorise la saisie.
- Le manager perd la main sur une équipe seulement quand il clique « Valider ma saisie » (`locked`), et la retrouve si le dossier lui est renvoyé.

## Ce qui est fait

1. **Action d'un jalon** : « Aucune », « Fermer la saisie » ou « Rouvrir la saisie ». Choisie à l'ajout du jalon ou ensuite, dans une colonne « Action » du calendrier.
2. **Déclenchement automatique** le jour du jalon (compris), pour toutes les directions. Le dernier jalon à action atteint l'emporte ; à date égale, le dernier ajouté.
3. **Saisie par direction** : section de Paramètres › Campagne. Pour chaque direction : l'état du jour (« Ouverte » ou « Fermée », avec le jalon qui l'a décidé) et un réglage « Selon le calendrier », « Ouverte » ou « Fermée ». Le réglage prime sur les jalons tant qu'il est posé.
4. **Confirmation** quand un changement (jalon ajouté, déplacé, retiré, action changée, réglage d'une direction) ouvre ou ferme la saisie dès aujourd'hui.
5. **Manager, saisie fermée** : mesures et examen des salariés en lecture seule ; « Saisie fermée. » en tête de Mes propositions. Il peut encore « Valider ma saisie ». Un dossier renvoyé par le N+1 reste corrigeable.
6. Ne sont pas bloqués : la réserve CODIR, les ajustements de la personne qui a le dossier en main, le pré-remplissage des primes par les RH.
7. Chaque changement est noté dans l'historique de la campagne.

## Suite : les quatre dates du calendrier (PR 44)

Adri (17 déc. 2026) : « il faut pouvoir supprimer/modifier des jalons », puis, pour les quatre dates fixes : « chacun a son action (et peut ne pas avoir), on peut les modifier, si on veut ».

- Les jalons ajoutés se modifiaient déjà (nom, date, action) et se retiraient (« Retirer »).
- Les quatre dates (ouverture, limite de transmission, validation finale, clôture) ont maintenant un nom modifiable et une action facultative, comme les autres jalons. Le nom donné s'affiche aussi dans le calendrier du menu de gauche et la frise.
- *Choix par défaut* : elles ne se retirent pas, car elles donnent les étapes de la campagne (préparation, saisie, validation, annonces). Pas d'action par défaut : rien ne change tant que les RH n'en choisissent pas.
- À date égale, un jalon ajouté passe après une des quatre dates.
- Une nouvelle campagne créée « en reprenant le paramétrage » reprend ces noms et actions.

## Règles

RG-05a, RG-05b et RG-31 dans [docs/technique/02-regles-metier.md](../../docs/technique/02-regles-metier.md).

## Questions posées à Adri (17 déc. 2026), en attente

| Question | Choix par défaut appliqué |
|---|---|
| L'action se déclenche-t-elle seule à la date, ou seulement quand les RH cliquent ? | Seule, le jour du jalon |
| Saisie fermée, le manager peut-il encore « Valider ma saisie » ? Un dossier renvoyé reste-t-il corrigeable ? | Oui aux deux |
| Le réglage par direction prime-t-il sur les jalons jusqu'à ce que les RH le retirent ? | Oui |
| D'autres actions que fermer et rouvrir la saisie (ex. relance des managers qui n'ont pas transmis) ? | Non pour l'instant |

## Données

- `Jalon.action?: 'fermer' | 'ouvrir'`
- `Campaign.saisieDir?: Record<direction, 'ouverte' | 'fermee'>`
- `Campaign.etapes?: Partial<Record<'ouv' | 'trans' | 'arb' | 'clo', { lib?, action? }>>`

## Tests

`tests/jalons-actions.test.ts` : jalon passé ou futur, ordre des jalons, campagne non ouverte, réglage par direction, droits RH, blocage du manager, dossier renvoyé.
