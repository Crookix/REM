import { describe, expect, it } from 'vitest';
import { CHEMIN, COOKIE, garder, jeton, jetonValide, retourSur } from '../middleware';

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

describe('démo Vercel : accès par mot de passe', () => {
  it('renvoie vers la page de mot de passe sans cookie', async () => {
    const r = await garder(new Request('https://demo.example/#/saisie', { headers: html }), ENV);
    expect(r.status).toBe(302);
    expect(enTete(r, 'location')).toBe(`${CHEMIN}?retour=%2F`);
    const api = await garder(new Request('https://demo.example/assets/x.js'), ENV);
    expect(api.status).toBe(401);
  });

  it('reste fermé si aucun mot de passe n’est configuré', async () => {
    expect((await garder(new Request(`https://demo.example${CHEMIN}`), {})).status).toBe(503);
    expect((await garder(post(''), {})).status).toBe(503);
    expect((await garder(new Request('https://demo.example/', { headers: { ...html, cookie: `${COOKIE}=1.abc` } }), {})).status).toBe(302);
  });

  it('refuse un mauvais mot de passe', async () => {
    const r = await garder(post('autre'), ENV);
    expect(r.status).toBe(401);
    expect(enTete(r, 'set-cookie')).toBe('');
    expect(await r.text()).toContain('Mot de passe incorrect');
  });

  it('ouvre le site avec le bon mot de passe, puis le cookie suffit', async () => {
    const r = await garder(post('secret-de-test', '/index.html'), ENV);
    expect(r.status).toBe(303);
    expect(enTete(r, 'location')).toBe('/index.html');
    const c = enTete(r, 'set-cookie');
    expect(c).toMatch(/HttpOnly/);
    expect(c).toMatch(/Secure/);
    const valeur = c.split(';')[0];
    const suite = await garder(new Request('https://demo.example/', { headers: { ...html, cookie: valeur } }), ENV);
    expect(enTete(suite, 'x-middleware-next')).toBe('1');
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
