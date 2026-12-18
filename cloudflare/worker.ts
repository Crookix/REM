/*
 * Démo publique sur Cloudflare (Worker avec fichiers statiques) : la garde d'accès commune est dans
 * demo/acces.ts. Le Worker passe avant les fichiers (run_worker_first dans wrangler.jsonc), puis sert
 * le build Vite (dist/) par la liaison ASSETS. Cloudflare n'applique pas public/_headers aux réponses
 * d'un Worker : les en-têtes de sécurité sont donc posés ici, avec les mêmes valeurs.
 */
import { garder } from '../demo/acces.js';

interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
  DEMO_MOT_DE_PASSE?: string;
}

export const ENTETES: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; " +
    "connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'",
};

export async function servir(req: Request, env: Env) {
  const r = await env.ASSETS.fetch(req);
  const sortie = new Response(r.body, r);
  for (const [k, v] of Object.entries(ENTETES)) sortie.headers.set(k, v);
  const chemin = new URL(req.url).pathname;
  if (chemin.startsWith('/assets/')) sortie.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  else if (chemin.startsWith('/connexion/')) sortie.headers.set('Cache-Control', 'public, max-age=86400');
  else if ((sortie.headers.get('Content-Type') || '').includes('text/html')) sortie.headers.set('Cache-Control', 'no-store');
  return sortie;
}

export default {
  fetch(req: Request, env: Env) {
    return garder(req, env as unknown as Record<string, unknown>, () => servir(req, env));
  },
};
