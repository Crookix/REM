/*
 * Gérer les habilitations depuis le serveur. Les RH le font d'ordinaire dans l'application
 * (Paramètres › Droits, par l'administrateur) ; la ligne de commande sert au premier démarrage et en secours.
 *   node --env-file=.env server/habilitations.mjs lister
 *   node --env-file=.env server/habilitations.mjs ajouter <NNI> <role> [périmètre] [nom...]
 *   node --env-file=.env server/habilitations.mjs retirer <NNI> [n°]
 * Une personne peut cumuler plusieurs rôles : « ajouter » ajoute un rôle sans retirer les autres.
 * Rôles : admin, rh, dir, mdm, manager, saisie, lecteur. Le périmètre est :
 *   - manager : son équipe (libellé FSDUM ou SDUM) ;
 *   - mdm : la SDUM ou le service dont il est le chef de service (N+1) ;
 *   - dir : la DUM dont il est responsable au CODIR, ou « - » pour la Direction (validation finale) ;
 *   - saisie, lecteur : l'équipe, le service, la SDUM ou la direction qu'il saisit ou voit en lecture seule.
 */
import { lireConfig } from './config.mjs';
import { ouvrirBase } from './db.mjs';

const [cmd, ...args] = process.argv.slice(2);
const env = { ...process.env, AUTH_MODE: process.env.AUTH_MODE || 'dev', NODE_ENV: '' };
const db = ouvrirBase(lireConfig(env).dossierDonnees);
const par = 'console ' + (process.env.USERNAME || process.env.USER || '');
try {
  if (cmd === 'lister') {
    const l = db.habilitations();
    if (!l.length) console.log('Aucune habilitation.');
    for (const h of l) console.log([h.id, h.nni, h.role, h.equipe || '-', h.nom || ''].join('\t'));
  } else if (cmd === 'ajouter' && args.length >= 2) {
    const [nni, role, ...reste] = args;
    let equipe = ['manager', 'mdm', 'dir', 'saisie', 'lecteur'].includes(role) ? reste.shift() ?? null : null;
    if (equipe === '-') equipe = null;
    db.habiliter({ nni, role, equipe, nom: reste.join(' ') || null }, par);
    console.log(`${nni.toUpperCase()} habilité(e) : ${role}${equipe ? ' / ' + equipe : ''}.`);
  } else if (cmd === 'retirer' && args[0]) {
    if (args[1]) {
      const h = db.habilitation(args[1]);
      const ok = h && h.nni === args[0].toUpperCase() && db.retirerHabilitation(h.id, par);
      console.log(ok ? 'Habilitation retirée.' : 'Pas d’habilitation n° ' + args[1] + ' pour ce NNI (voir « lister »).');
    } else console.log(db.retirer(args[0], par) ? 'Habilitations retirées.' : 'Ce NNI n’avait pas d’habilitation.');
  } else {
    console.log('Usage : lister | ajouter <NNI> <role> [périmètre] [nom] | retirer <NNI> [n° de « lister »]');
    process.exitCode = 2;
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  db.fermer();
}
