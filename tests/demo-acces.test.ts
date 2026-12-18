import { describe, expect, it } from 'vitest';
import worker from '../cloudflare/worker';
import { CHEMIN, COOKIE, DECONNEXION, garder, jeton, jetonValide, retourSur } from '../demo/acces';

/** La suite (fichiers du site) marque sa réponse pour qu'on voie qu'elle a été servie. */
const g = (req: Request, env: Record<string, unknown>) => garder(req, env, () => new Response('site', { headers: { 'x-suite': '1' } }));

const ENV = { DEMO_MOT_DE_PASSE: 'secret-de-test' };
const html = { accept: 'text/html' };
const enTete = (r: Response, n: string) => r.headers.get(n) || '';

function post(mdp: string, retour = '/') {
  return new Request(`https://demo.example${CHEMIN}?retour=${encodeURIComponent(retour)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ mot_de_passe: mdp }),
  });
}

describe('démo publique : accès par mot de passe', () => {
  it('renvoie vers la page de mot de passe sans cookie', async () => {
    const r = await g(new Request('https://demo.example/#/saisie', { headers: html }), ENV);
    expect(r.status).toBe(302);
    expect(enTete(r, 'location')).toBe(`${CHEMIN}?retour=%2F`);
    const api = await g(new Request('https://demo.example/assets/x.js'), ENV);
    expect(api.status).toBe(401);
  });

  it('sert sans mot de passe les seuls médias de la page de connexion', async () => {
    const r = await g(new Request('https://demo.example/connexion/peloton.mp4'), ENV);
    expect(enTete(r, 'x-suite')).toBe('1');
    expect((await g(new Request('https://demo.example/connexion/peloton.mp4', { method: 'POST' }), ENV)).status).toBe(401);
    expect((await g(new Request('https://demo.example/connexion/../assets/x.js'), ENV)).status).toBe(401);
    expect((await g(new Request('https://demo.example/connexions.js'), ENV)).status).toBe(401);
  });

  it('n’affiche pas la page de mot de passe à un visiteur déjà connecté', async () => {
    const cookie = `${COOKIE}=${await jeton(ENV.DEMO_MOT_DE_PASSE)}`;
    const r = await g(new Request(`https://demo.example${CHEMIN}?retour=%2F`, { headers: { ...html, cookie } }), ENV);
    expect(r.status).toBe(302);
    expect(enTete(r, 'location')).toBe('/');
    const sans = await g(new Request(`https://demo.example${CHEMIN}?retour=%2F`, { headers: html }), ENV);
    expect(sans.status).toBe(200);
    const perime = await g(new Request(`https://demo.example${CHEMIN}`, { headers: { ...html, cookie: `${COOKIE}=1.abc` } }), ENV);
    expect(perime.status).toBe(200);
  });

  it('reste fermé si aucun mot de passe n’est configuré', async () => {
    expect((await g(new Request(`https://demo.example${CHEMIN}`), {})).status).toBe(503);
    expect((await g(post(''), {})).status).toBe(503);
    expect((await g(new Request('https://demo.example/', { headers: { ...html, cookie: `${COOKIE}=1.abc` } }), {})).status).toBe(302);
  });

  it('refuse un mauvais mot de passe', async () => {
    const r = await g(post('autre'), ENV);
    expect(r.status).toBe(401);
    expect(enTete(r, 'set-cookie')).toBe('');
    expect(await r.text()).toContain('Mot de passe incorrect');
  });

  it('ouvre le site avec le bon mot de passe, puis le cookie suffit', async () => {
    const r = await g(post('secret-de-test', '/index.html'), ENV);
    expect(r.status).toBe(303);
    expect(enTete(r, 'location')).toBe('/index.html');
    const c = enTete(r, 'set-cookie');
    expect(c).toMatch(/HttpOnly/);
    expect(c).toMatch(/Secure/);
    const valeur = c.split(';')[0];
    const suite = await g(new Request('https://demo.example/', { headers: { ...html, cookie: valeur } }), ENV);
    expect(enTete(suite, 'x-suite')).toBe('1');
  });

  it('déconnecte sur requête POST de même origine et efface le cookie HttpOnly', async () => {
    const connexion = await g(post('secret-de-test'), ENV);
    const cookie = enTete(connexion, 'set-cookie').split(';')[0];
    const url = `https://demo.example${DECONNEXION}`;
    expect((await g(new Request(url), ENV)).status).toBe(405);
    expect((await g(new Request(url, { method: 'POST', headers: { cookie } }), ENV)).status).toBe(403);
    expect((await g(new Request(url, { method: 'POST', headers: {
      cookie, 'X-Requested-With': 'fetch', origin: 'https://evil.example',
    } }), ENV)).status).toBe(403);
    const r = await g(new Request(url, { method: 'POST', headers: {
      cookie, 'X-Requested-With': 'fetch', origin: 'https://demo.example',
    } }), ENV);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ url: CHEMIN });
    expect(enTete(r, 'set-cookie')).toContain(`${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure`);
    expect(enTete(r, 'cache-control')).toBe('no-store');
    expect((await g(new Request('https://demo.example/', { headers: html }), ENV)).status).toBe(302);
  });

  it('invalide le cookie quand le mot de passe change ou qu’il expire', async () => {
    const j = await jeton('secret-de-test', 1000);
    expect(await jetonValide('secret-de-test', j, 2000)).toBe(true);
    expect(await jetonValide('nouveau', j, 2000)).toBe(false);
    expect(await jetonValide('secret-de-test', j, 1000 + 8 * 86400_000)).toBe(false);
    expect(await jetonValide('secret-de-test', j.replace(/.$/, (c) => (c === '0' ? '1' : '0')), 2000)).toBe(false);
  });

  it('ne redirige jamais vers un autre site après connexion', () => {
    expect(retourSur('//evil.example')).toBe('/');
    expect(retourSur('https://evil.example')).toBe('/');
    expect(retourSur('/\\evil.example')).toBe('/');
    expect(retourSur(CHEMIN)).toBe('/');
    expect(retourSur('/?a=1')).toBe('/?a=1');
  });
});

describe('démo publique : Worker Cloudflare', () => {
  const env = {
    DEMO_MOT_DE_PASSE: 'secret-de-test',
    ASSETS: { fetch: async () => new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } }) },
  };

  it('garde le site fermé sans cookie', async () => {
    const r = await worker.fetch(new Request('https://rem.example/', { headers: html }), env);
    expect(r.status).toBe(302);
    expect(enTete(r, 'location')).toContain(CHEMIN);
  });

  it('sert les fichiers avec les en-têtes de sécurité une fois connecté', async () => {
    const c = enTete(await worker.fetch(post('secret-de-test'), env), 'set-cookie').split(';')[0];
    const r = await worker.fetch(new Request('https://rem.example/assets/app.js', { headers: { cookie: c } }), env);
    expect(r.status).toBe(200);
    expect(await r.text()).toBe('<!doctype html>');
    expect(enTete(r, 'content-security-policy')).toContain("form-action 'none'");
    expect(enTete(r, 'x-robots-tag')).toBe('noindex');
    expect(enTete(r, 'cache-control')).toContain('immutable');
  });
});
