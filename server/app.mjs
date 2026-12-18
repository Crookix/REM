/*
 * Serveur HTTP de REM : site (dist/), contrôle de santé, connexion SSO et API.
 * Uniquement des modules intégrés à Node, plus openid-client pour le mode oidc.
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { COOKIE_ETAT, COOKIE_ROLE, COOKIE_SESSION, cookie, lireCookies, nouveauJeton } from './auth.mjs';
import { GESTION_DROITS } from './config.mjs';

/** Mêmes règles que public/_headers, pour que le site se comporte pareil partout. */
export const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; " +
  "connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'";

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

export function creerApp({ cfg, db, oidc = null, journal = console }) {
  const dureeMs = cfg.dureeSessionH * 3600 * 1000;
  const mode = cfg.auth.mode;

  function entetes(res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', CSP);
    if (cfg.cookieSecurise) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  }
  const json = (res, code, corps) => {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(corps));
  };
  const redirige = (res, url, cookies = []) => {
    if (cookies.length) res.setHeader('Set-Cookie', cookies);
    res.writeHead(302, { Location: url, 'Cache-Control': 'no-store' });
    res.end();
  };
  const page = (res, code, titre, texte, lien) => {
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(
      `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width">` +
        `<title>${esc(titre)} · REMCO</title><main style="font:16px/1.5 system-ui,sans-serif;max-width:36rem;margin:4rem auto;padding:0 1rem">` +
        `<h1 style="font-size:1.4rem">${esc(titre)}</h1><p>${esc(texte)}</p>` +
        (lien ? `<p><a href="${esc(lien[1])}">${esc(lien[0])}</a></p>` : '') +
        `</main></html>`,
    );
  };
  const effacer = (nom) => cookie(nom, '', { maxAge: 0, securise: cfg.cookieSecurise });

  /** Qui fait la requête : NNI et nom, ou null. */
  function identite(req) {
    if (mode === 'dev') return { nni: cfg.auth.dev.nni, nom: cfg.auth.dev.nom };
    if (mode === 'entete') {
      const nni = String(req.headers[cfg.auth.entete.nni] || '').trim();
      if (!nni) return null;
      const nom = cfg.auth.entete.nom ? String(req.headers[cfg.auth.entete.nom] || '').trim() || null : null;
      return { nni, nom };
    }
    const s = db.session(lireCookies(req)[COOKIE_SESSION]);
    return s ? { nni: s.nni, nom: s.nom } : null;
  }

  /**
   * Droits de la personne : ses habilitations en base (une personne peut en cumuler plusieurs), sinon RH
   * si son NNI est dans REM_ADMINS. Le rôle actif est celui choisi dans le cookie rem_role, s'il fait
   * partie de ses habilitations ; sinon le plus haut (RH, Direction ou CODIR, chef de service, manager).
   */
  function droits(id, req) {
    const habs = db.habilitationsDe(id.nni);
    if (!habs.length) {
      if (cfg.admins.some((a) => a.toUpperCase() === id.nni.toUpperCase()))
        return { nni: id.nni.toUpperCase(), nom: id.nom, role: 'admin', equipe: null, actif: null, roles: [] };
      return null;
    }
    const choisi = Number(lireCookies(req)[COOKIE_ROLE]);
    const h = habs.find((x) => x.id === choisi) || habs[0];
    return {
      nni: h.nni,
      nom: habs.find((x) => x.nom)?.nom || id.nom,
      role: h.role,
      equipe: h.equipe || null,
      actif: h.id,
      roles: habs.map((x) => ({ id: x.id, role: x.role, equipe: x.equipe || null })),
    };
  }
  /** Ce que le site reçoit : le rôle actif, et la liste des rôles quand il y en a plusieurs. */
  const pourSite = (d) => ({ nni: d.nni, nom: d.nom, role: d.role, equipe: d.equipe, ...(d.roles.length > 1 ? { actif: d.actif, roles: d.roles } : {}), mode });

  /** Requêtes qui modifient : refusées si elles viennent d'un autre site. */
  function memeSite(req) {
    if (req.headers['x-requested-with'] !== 'fetch') return false;
    const o = req.headers.origin;
    if (!o) return true;
    try {
      const h = req.headers['x-forwarded-host'] && cfg.confianceProxy ? req.headers['x-forwarded-host'] : req.headers.host;
      return new URL(o).host === h;
    } catch {
      return false;
    }
  }

  async function connexion(req, res) {
    if (mode !== 'oidc') return redirige(res, './');
    const { url, etat, verificateur, nonce } = await oidc.urlConnexion();
    db.debuterConnexion({ etat, verificateur, nonce });
    redirige(res, url, [cookie(COOKIE_ETAT, etat, { maxAge: 600, securise: cfg.cookieSecurise })]);
  }

  async function retour(req, res, url) {
    if (mode !== 'oidc') return redirige(res, './');
    const etat = url.searchParams.get('state');
    if (url.searchParams.get('error')) {
      journal.warn(`[auth] Gardian a refusé la connexion : ${url.searchParams.get('error')}`);
      return page(res, 401, 'Connexion refusée', 'Le SSO a refusé la connexion.', ['Réessayer', 'connexion']);
    }
    if (!etat || etat !== lireCookies(req)[COOKIE_ETAT])
      return page(res, 400, 'Connexion expirée', 'La connexion a été commencée dans un autre onglet ou a expiré.', ['Se reconnecter', 'connexion']);
    const tx = db.reprendreConnexion(etat);
    if (!tx) return page(res, 400, 'Connexion expirée', 'La connexion a pris plus de 10 minutes.', ['Se reconnecter', 'connexion']);
    let id;
    try {
      const u = new URL(cfg.auth.oidc.redirectUri);
      u.search = url.search;
      id = await oidc.terminer(u, tx, etat);
    } catch (e) {
      journal.warn(`[auth] Échec de l'échange avec Gardian : ${e.message}`);
      return page(res, 401, 'Connexion impossible', 'Le SSO n’a pas confirmé votre identité.', ['Réessayer', 'connexion']);
    }
    if (!id.nni) {
      journal.warn(`[auth] Le jeton ne contient pas l'attribut ${cfg.auth.oidc.claimNni} (OIDC_CLAIM_NNI).`);
      return page(res, 401, 'Connexion impossible', 'Le SSO n’a pas transmis votre NNI.');
    }
    const jeton = nouveauJeton();
    db.ouvrirSession({ jeton, nni: id.nni.toUpperCase(), nom: id.nom, idToken: id.idToken, dureeMs });
    redirige(res, '../', [
      cookie(COOKIE_SESSION, jeton, { maxAge: dureeMs / 1000, securise: cfg.cookieSecurise }),
      effacer(COOKIE_ETAT),
    ]);
  }

  async function deconnexion(req, res) {
    if (!memeSite(req)) return json(res, 403, { erreur: 'requete_refusee' });
    let url = null;
    if (mode === 'oidc') {
      const s = db.fermerSession(lireCookies(req)[COOKIE_SESSION]);
      try {
        url = await oidc.urlDeconnexion(s && s.id_token);
      } catch (e) {
        journal.warn(`[auth] Déconnexion Gardian indisponible : ${e.message}`);
      }
    }
    res.setHeader('Set-Cookie', [effacer(COOKIE_SESSION), effacer(COOKIE_ROLE)]);
    json(res, 200, { url });
  }

  function moi(req, res) {
    const id = identite(req);
    if (!id) return json(res, 401, { erreur: 'non_connecte', connexion: mode === 'oidc' ? 'auth/connexion' : null });
    const d = droits(id, req);
    if (!d) return json(res, 403, { erreur: 'non_habilite', nni: id.nni, nom: id.nom, contactRh: cfg.contactRh || null });
    json(res, 200, pourSite(d));
  }

  /** Change le rôle actif d'une personne qui en cumule plusieurs. */
  async function choisirRole(req, res) {
    if (!memeSite(req)) return json(res, 403, { erreur: 'requete_refusee' });
    const id = identite(req);
    if (!id) return json(res, 401, { erreur: 'non_connecte' });
    let corps;
    try {
      corps = await lireJson(req);
    } catch (e) {
      return json(res, e.code || 400, { erreur: e.message });
    }
    const h = db.habilitationsDe(id.nni).find((x) => x.id === Number(corps.id));
    if (!h) return json(res, 403, { erreur: 'role_inconnu', message: 'Ce rôle ne fait pas partie de vos habilitations.' });
    res.setHeader('Set-Cookie', [cookie(COOKIE_ROLE, String(h.id), { maxAge: dureeMs / 1000, securise: cfg.cookieSecurise })]);
    db.noter(id.nni, 'role_actif', `${h.role}${h.equipe ? ' / ' + h.equipe : ''}`);
    json(res, 200, pourSite(droits(id, { headers: { cookie: `${COOKIE_ROLE}=${h.id}` } })));
  }

  /** Corps JSON d'une requête, limité à 16 Ko. */
  function lireJson(req) {
    return new Promise((ok, ko) => {
      let taille = 0;
      const morceaux = [];
      req.on('data', (c) => {
        taille += c.length;
        if (taille > 16 * 1024) {
          ko(Object.assign(new Error('trop_gros'), { code: 413 }));
          req.destroy();
        } else morceaux.push(c);
      });
      req.on('end', () => {
        try {
          ok(JSON.parse(Buffer.concat(morceaux).toString('utf8') || '{}'));
        } catch {
          ko(Object.assign(new Error('json_invalide'), { code: 400 }));
        }
      });
      req.on('error', ko);
    });
  }

  /**
   * Habilitations : lues par l'administrateur, les RH et la Direction ; modifiées par l'administrateur seulement
   * (rôle actif). Il ne touche pas à ses propres droits, et le dernier administrateur ne peut pas partir.
   *   GET    /api/habilitations        liste et historique
   *   POST   /api/habilitations        ajoute un rôle à une personne { nni, nom, role, equipe }
   *   PUT    /api/habilitations/:id    change le rôle, le périmètre ou le nom
   *   DELETE /api/habilitations/:id    retire ce rôle
   */
  async function habilitations(req, res, m, idCible) {
    const id = identite(req);
    if (!id) return json(res, 401, { erreur: 'non_connecte' });
    const d = droits(id, req);
    if (!d) return json(res, 403, { erreur: 'non_habilite' });
    if (m === 'GET' && idCible === null) {
      if (!['admin', 'rh'].includes(d.role) && !(d.role === 'dir' && !d.equipe)) return json(res, 403, { erreur: 'reserve_rh' });
      return json(res, 200, {
        habilitations: db.habilitations(),
        historique: db.journalHabilitations(50),
        modifiable: GESTION_DROITS.includes(d.role),
      });
    }
    const permis = idCible === null ? ['POST'] : ['PUT', 'DELETE'];
    if (!permis.includes(m)) {
      res.setHeader('Allow', idCible === null ? 'GET, POST' : 'PUT, DELETE');
      return json(res, 405, { erreur: 'methode_refusee' });
    }
    if (!memeSite(req)) return json(res, 403, { erreur: 'requete_refusee' });
    if (!GESTION_DROITS.includes(d.role))
      return json(res, 403, { erreur: 'reserve_admin', message: 'Seul un administrateur donne ou retire des droits.' });
    const soi = (nni) => String(nni || '').toUpperCase() === d.nni.toUpperCase();
    const refusSoi = () =>
      json(res, 409, { erreur: 'soi_meme', message: 'Vous ne pouvez pas modifier vos propres droits : demandez-le à un autre administrateur.' });
    const refusDerniere = () =>
      json(res, 409, { erreur: 'dernier_admin', message: 'Impossible de retirer le dernier administrateur.' });

    let avant = null;
    if (idCible !== null) {
      avant = /^\d+$/.test(idCible) ? db.habilitation(idCible) : null;
      if (!avant) return json(res, 404, { erreur: 'introuvable', message: 'Habilitation introuvable.' });
      if (soi(avant.nni)) return refusSoi();
    }
    const dernierAdmin = avant && avant.role === 'admin' && db.nbRole('admin') <= 1;
    if (m === 'DELETE') {
      if (dernierAdmin) return refusDerniere();
      db.retirerHabilitation(avant.id, d.nni);
      return json(res, 200, { ok: true });
    }
    let corps;
    try {
      corps = await lireJson(req);
    } catch (e) {
      return json(res, e.code || 400, { erreur: e.message });
    }
    try {
      if (m === 'POST') {
        if (soi(corps.nni)) return refusSoi();
        const n = db.habiliter({ nni: corps.nni, nom: corps.nom, role: corps.role, equipe: corps.equipe }, d.nni);
        return json(res, 201, { habilitation: db.habilitation(n) });
      }
      if (dernierAdmin && corps.role !== 'admin') return refusDerniere();
      return json(res, 200, { habilitation: db.modifier(avant.id, { nom: corps.nom, role: corps.role, equipe: corps.equipe }, d.nni) });
    } catch (e) {
      return json(res, 400, { erreur: 'invalide', message: e.message });
    }
  }

  async function fichier(req, res, url) {
    let rel;
    try {
      rel = decodeURIComponent(url.pathname);
    } catch {
      return page(res, 400, 'Adresse invalide', 'Cette adresse ne correspond à aucune page.');
    }
    const cible = path.resolve(cfg.dossierSite, '.' + path.posix.normalize('/' + rel));
    if (cible !== cfg.dossierSite && !cible.startsWith(cfg.dossierSite + path.sep))
      return page(res, 404, 'Page introuvable', 'Cette adresse ne correspond à aucune page.');
    let chemin = cible,
      st = await stat(chemin).catch(() => null);
    if (st && st.isDirectory()) {
      chemin = path.join(chemin, 'index.html');
      st = await stat(chemin).catch(() => null);
    }
    if (!st && !path.extname(rel)) {
      chemin = path.join(cfg.dossierSite, 'index.html');
      st = await stat(chemin).catch(() => null);
      if (!st) return page(res, 503, 'Site non construit', 'Le dossier du site est vide : lancez « npm run build » sur le serveur.');
    }
    if (!st || !st.isFile()) return page(res, 404, 'Page introuvable', 'Cette adresse ne correspond à aucune page.');
    const ext = path.extname(chemin).toLowerCase();
    const immuable = chemin.startsWith(path.join(cfg.dossierSite, 'assets') + path.sep);
    res.writeHead(200, {
      'Content-Type': TYPES[ext] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': immuable ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(chemin).pipe(res);
  }

  return async function traiter(req, res) {
    entetes(res);
    const url = new URL(req.url || '/', 'http://localhost');
    const p = url.pathname;
    const m = req.method || 'GET';
    try {
      if (p === '/health' || p === '/sante') {
        let ok = false;
        try {
          ok = db.ping();
        } catch {
          ok = false;
        }
        return json(res, ok ? 200 : 503, { statut: ok ? 'ok' : 'base indisponible' });
      }
      if (p === '/auth/connexion' && m === 'GET') return await connexion(req, res);
      if (p === '/auth/retour' && m === 'GET') return await retour(req, res, url);
      if (p === '/auth/deconnexion' && m === 'POST') return await deconnexion(req, res);
      if (p === '/auth/deconnecte' && m === 'GET')
        return page(res, 200, 'Déconnecté de REMCO', mode === 'oidc'
          ? 'Votre session REMCO est terminée. Pour revenir, reconnectez-vous.'
          : 'Vous avez quitté REMCO. Votre identité externe reste gérée par votre environnement de connexion.',
          ['Se reconnecter', mode === 'oidc' ? 'connexion' : '../']);
      if (p === '/api/moi' && m === 'GET') return moi(req, res);
      if (p === '/api/moi/role' && m === 'POST') return await choisirRole(req, res);
      if (p === '/api/habilitations') return await habilitations(req, res, m, null);
      if (p.startsWith('/api/habilitations/')) return await habilitations(req, res, m, p.slice('/api/habilitations/'.length));
      if (p.startsWith('/api/') || p.startsWith('/auth/')) return json(res, 404, { erreur: 'introuvable' });
      if (m !== 'GET' && m !== 'HEAD') {
        res.setHeader('Allow', 'GET, HEAD');
        return json(res, 405, { erreur: 'methode_refusee' });
      }
      return await fichier(req, res, url);
    } catch (e) {
      journal.error(`[serveur] ${m} ${p} : ${e && e.stack ? e.stack : e}`);
      if (!res.headersSent) page(res, 500, 'Erreur du serveur', 'Le détail est dans le journal du serveur.');
      else res.end();
    }
  };
}
