/*
 * Configuration du serveur REM, lue dans les variables d'environnement.
 * Sous Windows comme dans un conteneur, on peut aussi la mettre dans un fichier .env
 * (node --env-file=.env server/index.mjs). Voir docs/DEPLOIEMENT.md.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/**
 * Rôles : admin (administrateur : tous les droits RH et la gestion des droits), rh, dir (Direction sans
 * périmètre, CODIR avec une DUM), mdm (chef de service), manager, et deux droits sur un périmètre (équipe,
 * service, SDUM ou direction) : lecteur (vue en lecture seule) et saisie (vue et saisie, comme un manager).
 * La coordination n'existe plus : ses habilitations deviennent RH à l'ouverture de la base.
 */
export const ROLES = ['manager', 'mdm', 'dir', 'rh', 'admin', 'saisie', 'lecteur'];
/** Rôles qui donnent et retirent les droits. */
export const GESTION_DROITS = ['admin'];
const MODES = ['oidc', 'entete', 'dev'];

const oui = (v, defaut) => (v === undefined || v === '' ? defaut : ['1', 'true', 'oui', 'yes'].includes(String(v).toLowerCase()));
const liste = (v) =>
  String(v || '')
    .split(/[,;\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);

/** Construit la configuration et signale en français ce qui manque. */
export function lireConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const mode = (env.AUTH_MODE || (production ? '' : 'dev')).toLowerCase();
  const erreurs = [];
  if (!MODES.includes(mode)) erreurs.push(`AUTH_MODE doit valoir ${MODES.join(', ')} (reçu : « ${mode || 'vide'} »).`);
  if (mode === 'dev' && production) erreurs.push('AUTH_MODE=dev est refusé quand NODE_ENV=production.');

  const cfg = {
    production,
    port: Number(env.PORT || 8080),
    hote: env.HOST || '0.0.0.0',
    dossierDonnees: path.resolve(env.DATA_DIR || path.join(RACINE, 'var')),
    dossierSite: path.resolve(env.SITE_DIR || path.join(RACINE, 'dist')),
    confianceProxy: oui(env.TRUST_PROXY, false),
    cookieSecurise: oui(env.COOKIE_SECURE, production),
    dureeSessionH: Number(env.SESSION_HOURS || 8),
    admins: liste(env.REM_ADMINS),
    /** Contact affiché aux personnes sans habilitation (adresse générique RH, par exemple) ; vide : aucun. */
    contactRh: (env.CONTACT_RH || '').trim().slice(0, 200),
    auth: {
      mode,
      oidc: {
        issuer: env.OIDC_ISSUER || '',
        clientId: env.OIDC_CLIENT_ID || '',
        clientSecret: env.OIDC_CLIENT_SECRET || '',
        authClient: (env.OIDC_CLIENT_AUTH || 'post').toLowerCase(),
        redirectUri: env.OIDC_REDIRECT_URI || '',
        postLogoutUri: env.OIDC_POST_LOGOUT_URI || '',
        scopes: env.OIDC_SCOPES || 'openid profile',
        claimNni: env.OIDC_CLAIM_NNI || 'sub',
        claimNom: env.OIDC_CLAIM_NOM || 'name',
      },
      entete: {
        nni: (env.AUTH_HEADER_NNI || 'x-remote-user').toLowerCase(),
        nom: (env.AUTH_HEADER_NOM || '').toLowerCase(),
      },
      dev: { nni: env.DEV_NNI || 'DEV00001', nom: env.DEV_NOM || 'Utilisateur de développement' },
    },
  };

  if (mode === 'oidc') {
    const o = cfg.auth.oidc;
    for (const [cle, val] of [
      ['OIDC_ISSUER', o.issuer],
      ['OIDC_CLIENT_ID', o.clientId],
      ['OIDC_REDIRECT_URI', o.redirectUri],
    ])
      if (!val) erreurs.push(`${cle} est obligatoire avec AUTH_MODE=oidc.`);
    if (!['post', 'basic', 'none'].includes(o.authClient)) erreurs.push('OIDC_CLIENT_AUTH doit valoir post, basic ou none.');
    if (o.authClient !== 'none' && !o.clientSecret) erreurs.push('OIDC_CLIENT_SECRET est obligatoire (ou OIDC_CLIENT_AUTH=none).');
  }
  if (mode === 'entete' && !cfg.confianceProxy)
    erreurs.push("AUTH_MODE=entete suppose TRUST_PROXY=1 : l'en-tête n'est fiable que posé par le proxy SSO.");
  if (!Number.isInteger(cfg.port) || cfg.port <= 0) erreurs.push('PORT doit être un nombre entier.');
  if (!(cfg.dureeSessionH > 0)) erreurs.push('SESSION_HOURS doit être positif.');

  if (erreurs.length) {
    const e = new Error('Configuration incomplète :\n- ' + erreurs.join('\n- '));
    e.code = 'CONFIG';
    throw e;
  }
  return cfg;
}
