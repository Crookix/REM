// @vitest-environment node
/* Serveur d'entreprise : configuration, base, connexion et service du site. */
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { creerApp } from '../server/app.mjs';
import { lireConfig } from '../server/config.mjs';
import { ouvrirBase } from '../server/db.mjs';

const site = mkdtempSync(path.join(tmpdir(), 'rem-site-'));
writeFileSync(path.join(site, 'index.html'), '<!doctype html><title>REM</title>');
mkdirSync(path.join(site, 'assets'));
writeFileSync(path.join(site, 'assets', 'app-123.js'), 'console.log(1)');
writeFileSync(path.join(tmpdir(), 'secret-rem.txt'), 'secret');

const silencieux = { warn() {}, error() {}, log() {} };
let ouverts = [];
afterEach(() => {
  ouverts.forEach((s) => s.close());
  ouverts = [];
});

async function demarrer(env, oidc = null) {
  const cfg = lireConfig({ SITE_DIR: site, DATA_DIR: ':memory:', ...env });
  cfg.dossierDonnees = ':memory:';
  const db = ouvrirBase(':memory:');
  const srv = createServer(creerApp({ cfg, db, oidc, journal: silencieux }));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  ouverts.push(srv);
  const base = `http://127.0.0.1:${srv.address().port}`;
  const get = (p, init = {}) => fetch(base + p, { redirect: 'manual', ...init });
  return { db, cfg, get, base };
}

describe('configuration', () => {
  it('passe en mode dev hors production', () => {
    expect(lireConfig({}).auth.mode).toBe('dev');
    expect(lireConfig({}).port).toBe(8080);
  });
  it('exige un mode de connexion explicite en production et refuse le mode dev', () => {
    expect(() => lireConfig({ NODE_ENV: 'production' })).toThrow(/AUTH_MODE/);
    expect(() => lireConfig({ NODE_ENV: 'production', AUTH_MODE: 'dev' })).toThrow(/refusé/);
  });
  it('liste ce qui manque pour Gardian', () => {
    expect(() => lireConfig({ AUTH_MODE: 'oidc' })).toThrow(/OIDC_ISSUER[\s\S]*OIDC_CLIENT_ID[\s\S]*OIDC_REDIRECT_URI[\s\S]*OIDC_CLIENT_SECRET/);
  });
  it("n'accepte l'en-tête du proxy que si le proxy est déclaré de confiance", () => {
    expect(() => lireConfig({ AUTH_MODE: 'entete' })).toThrow(/TRUST_PROXY/);
    expect(lireConfig({ AUTH_MODE: 'entete', TRUST_PROXY: '1' }).auth.entete.nni).toBe('x-remote-user');
  });
  it('met les cookies en Secure par défaut en production', () => {
    expect(lireConfig({ NODE_ENV: 'production', AUTH_MODE: 'entete', TRUST_PROXY: '1' }).cookieSecurise).toBe(true);
  });
});

describe('base de données', () => {
  it('valide les habilitations', () => {
    const db = ouvrirBase(':memory:');
    expect(() => db.habiliter({ nni: 'A12345', role: 'chef' })).toThrow(/Rôle inconnu/);
    expect(() => db.habiliter({ nni: 'A12345', role: 'manager' })).toThrow(/équipe/);
    expect(() => db.habiliter({ nni: "x' OR 1=1", role: 'rh' })).toThrow(/NNI invalide/);
    db.habiliter({ nni: 'a12345', role: 'manager', equipe: 'Mécanique' }, 'test');
    expect(db.habilitation('A12345')).toMatchObject({ nni: 'A12345', role: 'manager', equipe: 'Mécanique' });
    db.habiliter({ nni: 'A12345', role: 'dir' });
    expect(db.habilitations()).toHaveLength(1);
    expect(db.retirer('a12345')).toBe(true);
    expect(db.habilitation('A12345')).toBeNull();
    expect(db.journal().map((l) => l.action)).toEqual(['retrait', 'habilitation', 'habilitation']);
  });
  it('ne garde que l’empreinte du jeton et fait expirer les sessions', () => {
    const db = ouvrirBase(':memory:');
    db.ouvrirSession({ jeton: 'abc', nni: 'A1', nom: 'A', dureeMs: 60_000 });
    expect(db.session('abc')).toMatchObject({ nni: 'A1' });
    expect(db.session('autre')).toBeNull();
    db.ouvrirSession({ jeton: 'vieux', nni: 'A2', nom: 'B', dureeMs: -1 });
    expect(db.session('vieux')).toBeNull();
  });
  it('n’utilise une connexion commencée qu’une seule fois', () => {
    const db = ouvrirBase(':memory:');
    db.debuterConnexion({ etat: 's1', verificateur: 'v', nonce: 'n' });
    expect(db.reprendreConnexion('s1')).toMatchObject({ verificateur: 'v', nonce: 'n' });
    expect(db.reprendreConnexion('s1')).toBeNull();
  });
});

describe('site et santé', () => {
  it('répond au contrôle de santé sans connexion', async () => {
    const { get } = await demarrer({});
    for (const p of ['/health', '/sante']) {
      const r = await get(p);
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({ statut: 'ok' });
    }
  });
  it('sert le site avec les en-têtes de sécurité et les bons caches', async () => {
    const { get } = await demarrer({});
    const r = await get('/');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-security-policy')).toContain("script-src 'self'");
    expect(r.headers.get('x-frame-options')).toBe('DENY');
    expect(r.headers.get('cache-control')).toBe('no-cache');
    const a = await get('/assets/app-123.js');
    expect(a.headers.get('cache-control')).toContain('immutable');
    expect(a.headers.get('content-type')).toContain('javascript');
    expect((await get('/fiche/123')).status).toBe(200);
    expect((await get('/assets/absent.js')).status).toBe(404);
  });
  it('ne sort jamais du dossier du site', async () => {
    const { get } = await demarrer({});
    for (const p of ['/../secret-rem.txt', '/%2e%2e/secret-rem.txt', '/assets/..%2f..%2fsecret-rem.txt']) {
      const r = await get(p);
      expect(await r.text()).not.toContain('secret');
    }
  });
  it('refuse les autres méthodes', async () => {
    const { get } = await demarrer({});
    expect((await get('/', { method: 'POST' })).status).toBe(405);
    expect((await get('/api/inconnue')).status).toBe(404);
  });
});

describe('habilitations', () => {
  it('refuse une personne connectée sans habilitation, en donnant son NNI', async () => {
    const { get } = await demarrer({ DEV_NNI: 'B77777', DEV_NOM: 'Bruno' });
    const r = await get('/api/moi');
    expect(r.status).toBe(403);
    expect(await r.json()).toEqual({ erreur: 'non_habilite', nni: 'B77777', nom: 'Bruno' });
  });
  it('donne le rôle RH aux NNI de REM_ADMINS', async () => {
    const { get } = await demarrer({ DEV_NNI: 'b77777', REM_ADMINS: 'A1, B77777' });
    expect(await (await get('/api/moi')).json()).toMatchObject({ nni: 'B77777', role: 'rh', mode: 'dev' });
  });
  it('lit le rôle et l’équipe dans la base', async () => {
    const { get, db } = await demarrer({ DEV_NNI: 'C1' });
    db.habiliter({ nni: 'C1', role: 'manager', equipe: 'Mécanique', nom: 'Karim' });
    expect(await (await get('/api/moi')).json()).toEqual({ nni: 'C1', nom: 'Karim', role: 'manager', equipe: 'Mécanique', mode: 'dev' });
  });
});

describe('connexion par en-tête du proxy SSO', () => {
  it('lit le NNI posé par le proxy', async () => {
    const { get, db } = await demarrer({ AUTH_MODE: 'entete', TRUST_PROXY: '1', AUTH_HEADER_NOM: 'x-remote-name' });
    db.habiliter({ nni: 'D1', role: 'dir' });
    expect((await get('/api/moi')).status).toBe(401);
    const r = await get('/api/moi', { headers: { 'X-Remote-User': 'd1', 'X-Remote-Name': 'Dana' } });
    expect(await r.json()).toMatchObject({ nni: 'D1', role: 'dir', nom: 'Dana' });
  });
});

describe('connexion SSO Gardian (OIDC)', () => {
  const env = {
    AUTH_MODE: 'oidc',
    OIDC_ISSUER: 'https://gardian.example',
    OIDC_CLIENT_ID: 'rem',
    OIDC_CLIENT_SECRET: 's',
    OIDC_REDIRECT_URI: 'https://rem.example/auth/retour',
    COOKIE_SECURE: '0',
  };
  const faux = (claims = { nni: 'e1', nom: 'Emma' }) => {
    const appels = [];
    return {
      appels,
      async urlConnexion() {
        return { url: 'https://gardian.example/authorize?state=etat1', etat: 'etat1', verificateur: 'v1', nonce: 'n1' };
      },
      async terminer(url, tx, etat) {
        appels.push({ url: url.href, tx, etat });
        return { nni: claims.nni, nom: claims.nom, idToken: 'idt' };
      },
      async urlDeconnexion(idToken) {
        return 'https://gardian.example/logout?id_token_hint=' + idToken;
      },
    };
  };
  const cookies = (r) => r.headers.getSetCookie().map((c) => c.split(';')[0]);

  it('envoie vers Gardian puis ouvre une session au retour', async () => {
    const oidc = faux();
    const { get, db } = await demarrer(env, oidc);
    db.habiliter({ nni: 'E1', role: 'rh' });

    const moi0 = await get('/api/moi');
    expect(moi0.status).toBe(401);
    expect(await moi0.json()).toMatchObject({ connexion: 'auth/connexion' });

    const c = await get('/auth/connexion');
    expect(c.status).toBe(302);
    expect(c.headers.get('location')).toContain('gardian.example/authorize');
    const etat = cookies(c).find((x) => x.startsWith('rem_connexion='));
    expect(etat).toBe('rem_connexion=etat1');

    const r = await get('/auth/retour?code=abc&state=etat1', { headers: { cookie: etat } });
    expect(r.status).toBe(302);
    expect(oidc.appels[0]).toMatchObject({ url: 'https://rem.example/auth/retour?code=abc&state=etat1', etat: 'etat1', tx: { verificateur: 'v1', nonce: 'n1' } });
    const set = r.headers.getSetCookie().find((x) => x.startsWith('rem_session='));
    expect(set).toMatch(/HttpOnly/);
    expect(set).toMatch(/SameSite=Lax/);
    const session = set.split(';')[0];

    const moi = await get('/api/moi', { headers: { cookie: session } });
    expect(await moi.json()).toMatchObject({ nni: 'E1', nom: 'Emma', role: 'rh', mode: 'oidc' });

    expect((await get('/auth/deconnexion', { method: 'POST', headers: { cookie: session } })).status).toBe(403);
    const d = await get('/auth/deconnexion', { method: 'POST', headers: { cookie: session, 'X-Requested-With': 'fetch' } });
    expect(await d.json()).toEqual({ url: 'https://gardian.example/logout?id_token_hint=idt' });
    expect((await get('/api/moi', { headers: { cookie: session } })).status).toBe(401);
  });

  it('refuse un retour dont l’état ne correspond pas à ce navigateur', async () => {
    const oidc = faux();
    const { get } = await demarrer(env, oidc);
    await get('/auth/connexion');
    expect((await get('/auth/retour?code=abc&state=etat1', { headers: { cookie: 'rem_connexion=autre' } })).status).toBe(400);
    expect((await get('/auth/retour?code=abc&state=etat1')).status).toBe(400);
    expect(oidc.appels).toHaveLength(0);
  });

  it('refuse de rejouer un retour déjà utilisé', async () => {
    const { get } = await demarrer(env, faux());
    await get('/auth/connexion');
    const h = { headers: { cookie: 'rem_connexion=etat1' } };
    expect((await get('/auth/retour?code=abc&state=etat1', h)).status).toBe(302);
    expect((await get('/auth/retour?code=abc&state=etat1', h)).status).toBe(400);
  });

  it('signale un jeton sans NNI', async () => {
    const { get } = await demarrer(env, faux({ nni: '', nom: 'X' }));
    await get('/auth/connexion');
    expect((await get('/auth/retour?code=abc&state=etat1', { headers: { cookie: 'rem_connexion=etat1' } })).status).toBe(401);
  });
});

describe('client OIDC réel face à un fournisseur simulé', () => {
  it('fait tout le parcours : découverte, code + PKCE, jeton, déconnexion', async () => {
    const { creerOidc } = await import('../server/auth.mjs');
    const { createHash } = await import('node:crypto');
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    let vu = {};
    const fournisseur = createServer(async (req, res) => {
      const u = new URL(req.url, iss);
      const corps = await new Promise((r) => {
        let d = '';
        req.on('data', (c) => (d += c));
        req.on('end', () => r(new URLSearchParams(d)));
      });
      res.setHeader('Content-Type', 'application/json');
      if (u.pathname === '/.well-known/openid-configuration')
        return res.end(
          JSON.stringify({
            issuer: iss,
            authorization_endpoint: iss + '/authorize',
            token_endpoint: iss + '/token',
            jwks_uri: iss + '/jwks',
            end_session_endpoint: iss + '/logout',
            response_types_supported: ['code'],
            subject_types_supported: ['public'],
            id_token_signing_alg_values_supported: ['RS256'],
          }),
        );
      if (u.pathname === '/token') {
        vu = Object.fromEntries(corps);
        const now = Math.floor(Date.now() / 1000);
        const idt = [
          b64({ alg: 'RS256', typ: 'JWT' }),
          b64({ iss, aud: 'rem', sub: 'x', uid: 'F42', name: 'Fanny', nonce: vu.nonce_attendu || nonce, iat: now, exp: now + 300 }),
          'sig',
        ].join('.');
        return res.end(JSON.stringify({ access_token: 'at', token_type: 'Bearer', id_token: idt, expires_in: 300 }));
      }
      res.statusCode = 404;
      res.end('{}');
    });
    await new Promise((r) => fournisseur.listen(0, '127.0.0.1', r));
    ouverts.push(fournisseur);
    const iss = `http://127.0.0.1:${fournisseur.address().port}`;
    let nonce = '';
    const oidc = creerOidc(
      { issuer: iss, clientId: 'rem', clientSecret: 'secret', authClient: 'post', redirectUri: 'https://rem.example/auth/retour', scopes: 'openid profile', claimNni: 'uid', claimNom: 'name', postLogoutUri: 'https://rem.example/' },
      { options: (c) => ({ execute: [c.allowInsecureRequests] }) },
    );
    const debut = await oidc.urlConnexion();
    nonce = debut.nonce;
    const a = new URL(debut.url);
    expect(a.searchParams.get('code_challenge_method')).toBe('S256');
    expect(a.searchParams.get('state')).toBe(debut.etat);
    const retour = new URL(`https://rem.example/auth/retour?code=c0de&state=${debut.etat}`);
    const id = await oidc.terminer(retour, { verificateur: debut.verificateur, nonce: debut.nonce }, debut.etat);
    expect(id).toMatchObject({ nni: 'F42', nom: 'Fanny' });
    expect(vu).toMatchObject({ grant_type: 'authorization_code', code: 'c0de', client_id: 'rem', client_secret: 'secret' });
    expect(vu.code_verifier).toBeTruthy();
    expect(createHash('sha256').update(vu.code_verifier).digest('base64url')).toBe(a.searchParams.get('code_challenge'));
    const fin = new URL(await oidc.urlDeconnexion(id.idToken));
    expect(fin.pathname).toBe('/logout');
    expect(fin.searchParams.get('post_logout_redirect_uri')).toBe('https://rem.example/');
  });
});
