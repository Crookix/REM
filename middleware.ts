/*
 * Démo publique sur Vercel : tout le site est derrière un mot de passe commun.
 * Le mot de passe est dans la variable d'environnement DEMO_MOT_DE_PASSE du projet Vercel ; sans elle,
 * le site reste fermé. Une fois le mot de passe saisi, un cookie signé (HMAC-SHA-256, clé dérivée du mot
 * de passe) ouvre l'accès pour DUREE_JOURS : changer le mot de passe déconnecte tout le monde.
 * Ce fichier n'est utilisé que par Vercel (Routing Middleware) ; le serveur d'entreprise (server/) l'ignore.
 */
import { next } from '@vercel/functions';

declare const process: { env: Record<string, string | undefined> };

export const config = { matcher: '/:path*' };

export const CHEMIN = '/__demo';
export const COOKIE = 'rem_demo';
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

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function page(code: number, retour: string, message = '') {
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>REM · démonstration</title>
<style>
body{margin:0;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1a1a2e;background:#f4f5f8}
main{max-width:24rem;margin:12vh auto;padding:2rem;background:#fff;border-radius:8px;box-shadow:0 1px 4px rgba(0,26,112,.12)}
h1{font-size:1.4rem;margin:0 0 .25rem;color:#001A70}p{margin:.25rem 0 1rem;color:#4a4a5e}
label{display:block;font-weight:600;margin-bottom:.35rem}
input{box-sizing:border-box;width:100%;font:inherit;padding:.6rem .7rem;border:1px solid #8a8fa3;border-radius:6px}
input:focus{outline:3px solid #1057C8;outline-offset:1px}
button{margin-top:1rem;width:100%;font:inherit;font-weight:600;padding:.65rem;border:0;border-radius:6px;background:#001A70;color:#fff;cursor:pointer}
.err{color:#b00020;font-weight:600}
</style></head><body><main>
<h1>REM · démonstration</h1>
<p>Version de test avec des données fictives. Saisissez le mot de passe qui vous a été transmis.</p>
${message ? `<p class="err" role="alert">${esc(message)}</p>` : ''}
<form method="post" action="${CHEMIN}?retour=${encodeURIComponent(retour)}">
<label for="mdp">Mot de passe</label>
<input id="mdp" name="mot_de_passe" type="password" autocomplete="current-password" required autofocus>
<button type="submit">Entrer</button>
</form></main></body></html>`;
  return new Response(html, {
    status: code,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'same-origin',
      'Content-Security-Policy':
        "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}

export async function garder(req: Request, env: Record<string, string | undefined>) {
  const url = new URL(req.url);
  const motDePasse = env.DEMO_MOT_DE_PASSE || '';
  const securise = url.protocol === 'https:';

  if (url.pathname === CHEMIN) {
    const retour = retourSur(url.searchParams.get('retour'));
    if (!motDePasse) return page(503, retour, 'La démonstration n’est pas encore ouverte : aucun mot de passe n’est configuré.');
    if (req.method !== 'POST') return page(200, retour);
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

  if (motDePasse && (await jetonValide(motDePasse, lireCookie(req, COOKIE))))
    return next({ headers: { 'X-Robots-Tag': 'noindex' } });

  if (req.method === 'GET' && (req.headers.get('accept') || '').includes('text/html'))
    return new Response(null, {
      status: 302,
      headers: { Location: `${CHEMIN}?retour=${encodeURIComponent(url.pathname + url.search)}`, 'Cache-Control': 'no-store' },
    });
  return new Response('Accès réservé à la démonstration.', { status: 401, headers: { 'Cache-Control': 'no-store' } });
}

export default function middleware(req: Request) {
  return garder(req, process.env);
}
