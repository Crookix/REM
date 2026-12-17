/*
 * Démo publique sur Vercel (Routing Middleware) : la garde d'accès commune est dans demo/acces.ts.
 */
import { next } from '@vercel/functions';
import { garder } from './demo/acces';

declare const process: { env: Record<string, string | undefined> };

export const config = { matcher: '/:path*' };

export default function middleware(req: Request) {
  return garder(req, process.env, () => next({ headers: { 'X-Robots-Tag': 'noindex' } }));
}
