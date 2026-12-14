/*
 * Base de données du serveur : SQLite intégré à Node (node:sqlite), un seul fichier dans DATA_DIR.
 * Rien à installer ni à compiler, y compris sous Windows. Les requêtes restent simples (SQL standard)
 * pour pouvoir passer à PostgreSQL ou SQL Server si l'hébergeur l'impose.
 */
import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROLES } from './config.mjs';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS habilitations (
  nni TEXT PRIMARY KEY,
  nom TEXT,
  role TEXT NOT NULL,
  equipe TEXT,
  maj_le TEXT NOT NULL,
  maj_par TEXT
);
CREATE TABLE IF NOT EXISTS sessions (
  empreinte TEXT PRIMARY KEY,
  nni TEXT NOT NULL,
  nom TEXT,
  id_token TEXT,
  expire INTEGER NOT NULL,
  cree_le INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expire ON sessions(expire);
CREATE TABLE IF NOT EXISTS connexions_en_cours (
  etat TEXT PRIMARY KEY,
  verificateur TEXT NOT NULL,
  nonce TEXT NOT NULL,
  expire INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS journal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quand TEXT NOT NULL,
  nni TEXT,
  action TEXT NOT NULL,
  detail TEXT
);
`;

export const empreinte = (jeton) => createHash('sha256').update(jeton).digest('hex');

export function ouvrirBase(dossier) {
  let fichier = ':memory:';
  if (dossier !== ':memory:') {
    mkdirSync(dossier, { recursive: true });
    fichier = path.join(dossier, 'rem.sqlite');
  }
  const db = new DatabaseSync(fichier);
  if (fichier !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  return creerDepot(db);
}

function creerDepot(db) {
  const q = {
    hab: db.prepare('SELECT nni, nom, role, equipe FROM habilitations WHERE nni = ?'),
    habs: db.prepare('SELECT nni, nom, role, equipe, maj_le FROM habilitations ORDER BY role, nom, nni'),
    habSet: db.prepare(
      `INSERT INTO habilitations (nni, nom, role, equipe, maj_le, maj_par) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(nni) DO UPDATE SET nom = excluded.nom, role = excluded.role, equipe = excluded.equipe,
       maj_le = excluded.maj_le, maj_par = excluded.maj_par`,
    ),
    habDel: db.prepare('DELETE FROM habilitations WHERE nni = ?'),
    sesAdd: db.prepare('INSERT INTO sessions (empreinte, nni, nom, id_token, expire, cree_le) VALUES (?, ?, ?, ?, ?, ?)'),
    sesGet: db.prepare('SELECT nni, nom, id_token, expire FROM sessions WHERE empreinte = ?'),
    sesDel: db.prepare('DELETE FROM sessions WHERE empreinte = ?'),
    sesPurge: db.prepare('DELETE FROM sessions WHERE expire < ?'),
    txAdd: db.prepare('INSERT INTO connexions_en_cours (etat, verificateur, nonce, expire) VALUES (?, ?, ?, ?)'),
    txGet: db.prepare('SELECT verificateur, nonce, expire FROM connexions_en_cours WHERE etat = ?'),
    txDel: db.prepare('DELETE FROM connexions_en_cours WHERE etat = ?'),
    txPurge: db.prepare('DELETE FROM connexions_en_cours WHERE expire < ?'),
    log: db.prepare('INSERT INTO journal (quand, nni, action, detail) VALUES (?, ?, ?, ?)'),
    logs: db.prepare('SELECT quand, nni, action, detail FROM journal ORDER BY id DESC LIMIT ?'),
  };
  const nniValide = (nni) => typeof nni === 'string' && /^[A-Za-z0-9._-]{1,64}$/.test(nni);

  return {
    ping: () => db.prepare('SELECT 1 AS ok').get().ok === 1,
    fermer: () => db.close(),
    nniValide,

    habilitation: (nni) => q.hab.get(String(nni).toUpperCase()) || null,
    habilitations: () => q.habs.all(),
    habiliter({ nni, nom = null, role, equipe = null }, par = null) {
      if (!nniValide(nni)) throw new Error(`NNI invalide : « ${nni} ».`);
      if (!ROLES.includes(role)) throw new Error(`Rôle inconnu : « ${role} ». Rôles : ${ROLES.join(', ')}.`);
      if (role === 'manager' && !equipe) throw new Error("Un manager doit être rattaché à une équipe (code FSDUM ou SDUM).");
      if (role === 'mdm' && !equipe) throw new Error('Un chef de service doit être rattaché à une SDUM ou un service.');
      q.habSet.run(nni.toUpperCase(), nom, role, equipe, new Date().toISOString(), par);
      q.log.run(new Date().toISOString(), par, 'habilitation', `${nni.toUpperCase()} → ${role}${equipe ? ' / ' + equipe : ''}`);
    },
    retirer(nni, par = null) {
      const r = q.habDel.run(String(nni).toUpperCase());
      if (r.changes) q.log.run(new Date().toISOString(), par, 'retrait', String(nni).toUpperCase());
      return r.changes > 0;
    },

    ouvrirSession({ jeton, nni, nom, idToken, dureeMs }) {
      const t = Date.now();
      q.sesPurge.run(t);
      q.sesAdd.run(empreinte(jeton), nni, nom, idToken || null, t + dureeMs, t);
      q.log.run(new Date(t).toISOString(), nni, 'connexion', null);
    },
    session(jeton) {
      if (!jeton) return null;
      const s = q.sesGet.get(empreinte(jeton));
      if (!s) return null;
      if (s.expire < Date.now()) {
        q.sesDel.run(empreinte(jeton));
        return null;
      }
      return s;
    },
    fermerSession(jeton) {
      const s = q.sesGet.get(empreinte(jeton));
      q.sesDel.run(empreinte(jeton));
      if (s) q.log.run(new Date().toISOString(), s.nni, 'deconnexion', null);
      return s;
    },
    /** Connexion OIDC commencée : gardée 10 minutes, utilisable une seule fois. */
    debuterConnexion({ etat, verificateur, nonce }) {
      const t = Date.now();
      q.txPurge.run(t);
      q.txAdd.run(etat, verificateur, nonce, t + 10 * 60 * 1000);
    },
    reprendreConnexion(etat) {
      if (!etat) return null;
      const tx = q.txGet.get(etat);
      q.txDel.run(etat);
      return tx && tx.expire >= Date.now() ? tx : null;
    },
    journal: (n = 100) => q.logs.all(n),
  };
}
