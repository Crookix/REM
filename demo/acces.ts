/*
 * Démo publique : tout le site est derrière un mot de passe commun, quel que soit l'hébergeur.
 * Le mot de passe est dans la variable DEMO_MOT_DE_PASSE (Vercel : variable d'environnement ; Cloudflare :
 * secret du Worker) ; sans elle, le site reste fermé. Une fois le mot de passe saisi, un cookie signé
 * (HMAC-SHA-256, clé dérivée du mot de passe) ouvre l'accès pour DUREE_JOURS : changer le mot de passe
 * déconnecte tout le monde. La page elle-même est dans demo/page.ts.
 * Utilisé par middleware.ts (Vercel) et cloudflare/worker.ts ; le serveur d'entreprise (server/) l'ignore.
 */
import { MEDIAS, pageMotDePasse } from './page.js';

export const CHEMIN = '/__demo';
export const COOKIE = 'rem_demo';
export const DECONNEXION = CHEMIN + '/deconnexion';
const DUREE_JOURS = 7;

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function cle(motDePasse: string) {
  const brut = await crypto.subtle.digest('SHA-256', enc.encode('rem-demo:' + motDePasse));
  return crypto.subtle.importKey('raw', brut, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
const signer = async (motDePasse: string, texte: string) =>
  hex(await crypto.subtle.sign('HMAC', await cle(motDePasse), enc.encode(texte)));

/** Comparaison en temps constant de deux chaînes de même nature. */
function egal(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Jeton du cookie : date d'expiration (ms) et sa signature. */
export async function jeton(motDePasse: string, maintenant = Date.now()) {
  const fin = String(maintenant + DUREE_JOURS * 86400_000);
  return `${fin}.${await signer(motDePasse, fin)}`;
}
export async function jetonValide(motDePasse: string, valeur: string | undefined, maintenant = Date.now()) {
  if (!valeur) return false;
  const [fin, sig] = valeur.split('.');
  if (!fin || !sig || !(Number(fin) > maintenant)) return false;
  return egal(sig, await signer(motDePasse, fin));
}

function lireCookie(req: Request, nom: string) {
  for (const morceau of (req.headers.get('cookie') || '').split(';')) {
    const i = morceau.indexOf('=');
    if (i > 0 && morceau.slice(0, i).trim() === nom) return morceau.slice(i + 1).trim();
  }
  return undefined;
}

/** Adresse de retour après connexion : un chemin du site uniquement (pas de redirection vers un autre site). */
export function retourSur(valeur: string | null) {
  return valeur && valeur.startsWith('/') && !valeur.startsWith('//') && !valeur.startsWith('/\\') && !valeur.startsWith(CHEMIN)
    ? valeur
    : '/';
}

function page(code: number, retour: string, message = '') {
  const { html, csp } = pageMotDePasse(`${CHEMIN}?retour=${encodeURIComponent(retour)}`, message);
  return new Response(html, {
    status: code,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'same-origin',
      'Content-Security-Policy': csp,
    },
  });
}

/**
 * Garde d'accès commune aux hébergeurs. `suite` sert la requête une fois le visiteur reconnu
 * (Vercel : next() ; Cloudflare : les fichiers statiques du Worker).
 */
export async function garder(
  req: Request,
  env: Record<string, unknown>,
  suite: () => Response | Promise<Response>,
) {
  const url = new URL(req.url);
  const motDePasse = typeof env.DEMO_MOT_DE_PASSE === 'string' ? env.DEMO_MOT_DE_PASSE : '';
  const securise = url.protocol === 'https:';

  if (url.pathname === DECONNEXION) {
    if (req.method !== 'POST')
      return new Response(null, { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } });
    const origin = req.headers.get('origin');
    if (req.headers.get('x-requested-with') !== 'fetch' || (origin && origin !== url.origin))
      return new Response(null, { status: 403, headers: { 'Cache-Control': 'no-store' } });
    const cookie = `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${securise ? '; Secure' : ''}`;
    return Response.json({ url: CHEMIN }, { headers: { 'Set-Cookie': cookie, 'Cache-Control': 'no-store' } });
  }

  if (url.pathname === CHEMIN) {
    const retour = retourSur(url.searchParams.get('retour'));
    if (!motDePasse) return page(503, retour, 'La démonstration n’est pas encore ouverte : aucun mot de passe n’est configuré.');
    if (req.method !== 'POST') {
      // déjà connecté (adresse de la page gardée dans l'historique ou les favoris) : on entre directement
      if (await jetonValide(motDePasse, lireCookie(req, COOKIE)))
        return new Response(null, { status: 302, headers: { Location: retour, 'Cache-Control': 'no-store' } });
      return page(200, retour);
    }
    let saisi = '';
    try {
      saisi = String((await req.formData()).get('mot_de_passe') || '');
    } catch {
      /* corps illisible : traité comme un mot de passe vide */
    }
    // comparaison des empreintes, en temps constant
    if (!egal(await signer(motDePasse, saisi), await signer(motDePasse, motDePasse)))
      return page(401, retour, 'Mot de passe incorrect.');
    const cookie = `${COOKIE}=${await jeton(motDePasse)}; Path=/; Max-Age=${DUREE_JOURS * 86400}; HttpOnly; SameSite=Lax${securise ? '; Secure' : ''}`;
    return new Response(null, { status: 303, headers: { Location: retour, 'Set-Cookie': cookie, 'Cache-Control': 'no-store' } });
  }

  // vidéo et image de fond de la page de mot de passe : publiques, sans rien d'autre du site
  if ((req.method === 'GET' || req.method === 'HEAD') && url.pathname.startsWith(MEDIAS) && !url.pathname.includes('..'))
    return suite();

  if (motDePasse && (await jetonValide(motDePasse, lireCookie(req, COOKIE))))
    return suite();

  if (req.method === 'GET' && (req.headers.get('accept') || '').includes('text/html'))
    return new Response(null, {
      status: 302,
      headers: { Location: `${CHEMIN}?retour=${encodeURIComponent(url.pathname + url.search)}`, 'Cache-Control': 'no-store' },
    });
  return new Response('Accès réservé à la démonstration.', { status: 401, headers: { 'Cache-Control': 'no-store' } });
}

