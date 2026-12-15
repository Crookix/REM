/*
 * Connexion des utilisateurs. Trois modes, choisis par AUTH_MODE :
 * - oidc   : SSO Gardian en OpenID Connect (code d'autorisation + PKCE), côté serveur ;
 * - entete : le reverse proxy SSO de l'entreprise authentifie et transmet le NNI dans un en-tête ;
 * - dev    : utilisateur fixe, pour le poste de développement (refusé en production).
 * Dans tous les cas, l'accès suppose une habilitation dans la base (ou un NNI listé dans REM_ADMINS).
 */
import { randomBytes } from 'node:crypto';

export const COOKIE_SESSION = 'rem_session';
export const COOKIE_ETAT = 'rem_connexion';
/** Rôle actif d'une personne qui cumule plusieurs habilitations (identifiant, vérifié à chaque requête). */
export const COOKIE_ROLE = 'rem_role';

export function lireCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function cookie(nom, valeur, { maxAge, securise }) {
  const attrs = [`${nom}=${encodeURIComponent(valeur)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (maxAge !== undefined) attrs.push(`Max-Age=${Math.floor(maxAge)}`);
  if (securise) attrs.push('Secure');
  return attrs.join('; ');
}

/** Chargement paresseux du client OIDC : la découverte n'a lieu qu'à la première connexion. */
export function creerOidc(o, { charger = () => import('openid-client'), options } = {}) {
  let pret = null;
  const init = async () => {
    const client = await charger();
    const auth =
      o.authClient === 'basic'
        ? client.ClientSecretBasic(o.clientSecret)
        : o.authClient === 'none'
          ? client.None()
          : client.ClientSecretPost(o.clientSecret);
    const opts = typeof options === 'function' ? options(client) : options;
    const conf = await client.discovery(new URL(o.issuer), o.clientId, undefined, auth, opts);
    return { client, conf };
  };
  const get = () => {
    if (!pret) pret = init().catch((e) => ((pret = null), Promise.reject(e)));
    return pret;
  };
  return {
    async urlConnexion() {
      const { client, conf } = await get();
      const verificateur = client.randomPKCECodeVerifier();
      const etat = client.randomState();
      const nonce = client.randomNonce();
      const url = client.buildAuthorizationUrl(conf, {
        redirect_uri: o.redirectUri,
        scope: o.scopes,
        code_challenge: await client.calculatePKCECodeChallenge(verificateur),
        code_challenge_method: 'S256',
        state: etat,
        nonce,
      });
      return { url: url.href, etat, verificateur, nonce };
    },
    async terminer(urlRetour, tx, etat) {
      const { client, conf } = await get();
      const jetons = await client.authorizationCodeGrant(conf, urlRetour, {
        pkceCodeVerifier: tx.verificateur,
        expectedState: etat,
        expectedNonce: tx.nonce,
        idTokenExpected: true,
      });
      const c = jetons.claims() || {};
      const nni = c[o.claimNni];
      const nom = c[o.claimNom] || [c.given_name, c.family_name].filter(Boolean).join(' ') || null;
      return { nni: nni ? String(nni) : '', nom, idToken: jetons.id_token };
    },
    async urlDeconnexion(idToken) {
      const { client, conf } = await get();
      if (!conf.serverMetadata().end_session_endpoint) return null;
      const p = {};
      if (idToken) p.id_token_hint = idToken;
      if (o.postLogoutUri) p.post_logout_redirect_uri = o.postLogoutUri;
      return client.buildEndSessionUrl(conf, p).href;
    },
  };
}

export const nouveauJeton = () => randomBytes(32).toString('base64url');
