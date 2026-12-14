/*
 * Gérer les habilitations depuis le serveur (en attendant l'écran dédié).
 *   node --env-file=.env server/habilitations.mjs lister
 *   node --env-file=.env server/habilitations.mjs ajouter <NNI> <role> [périmètre] [nom...]
 *   node --env-file=.env server/habilitations.mjs retirer <NNI>
 * Rôles : manager, mdm, dir, rh, coord. Le périmètre est :
 *   - manager : son équipe (libellé FSDUM ou SDUM) ;
 *   - mdm : la SDUM ou le service dont il est le N+1 ;
 *   - dir : la DUM dont il est responsable au CODIR, ou « - » pour la Directrice (validation finale).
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
    for (const h of l) console.log([h.nni, h.role, h.equipe || '-', h.nom || ''].join('\t'));
  } else if (cmd === 'ajouter' && args.length >= 2) {
    const [nni, role, ...reste] = args;
    let equipe = ['manager', 'mdm', 'dir'].includes(role) ? reste.shift() ?? null : null;
    if (equipe === '-') equipe = null;
    db.habiliter({ nni, role, equipe, nom: reste.join(' ') || null }, par);
    console.log(`${nni.toUpperCase()} habilité(e) : ${role}${equipe ? ' / ' + equipe : ''}.`);
  } else if (cmd === 'retirer' && args[0]) {
    console.log(db.retirer(args[0], par) ? 'Habilitation retirée.' : 'Ce NNI n’avait pas d’habilitation.');
  } else {
    console.log('Usage : lister | ajouter <NNI> <role> [equipe] [nom] | retirer <NNI>');
    process.exitCode = 2;
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  db.fermer();
}
