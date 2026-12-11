/*
 * Démarrage du serveur REM.
 *   node --env-file=.env server/index.mjs     (ou : npm start)
 * Sous Windows, voir docs/DEPLOIEMENT.md pour l'installer comme service.
 */
import { createServer } from 'node:http';
import { lireConfig } from './config.mjs';
import { ouvrirBase } from './db.mjs';
import { creerOidc } from './auth.mjs';
import { creerApp } from './app.mjs';

let cfg;
try {
  cfg = lireConfig();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
const db = ouvrirBase(cfg.dossierDonnees);
const oidc = cfg.auth.mode === 'oidc' ? creerOidc(cfg.auth.oidc) : null;
const serveur = createServer(creerApp({ cfg, db, oidc }));
serveur.headersTimeout = 20_000;
serveur.requestTimeout = 30_000;

serveur.listen(cfg.port, cfg.hote, () => {
  console.log(`REM écoute sur http://${cfg.hote}:${cfg.port} (connexion : ${cfg.auth.mode}, données : ${cfg.dossierDonnees})`);
  if (cfg.auth.mode === 'dev') console.warn('Mode dev : tout le monde est connecté en tant que ' + cfg.auth.dev.nni + '.');
});

function arret(signal) {
  console.log(`Arrêt demandé (${signal}).`);
  serveur.close(() => {
    db.fermer();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGINT', arret);
process.on('SIGTERM', arret);
