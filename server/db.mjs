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
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nni TEXT NOT NULL,
  nom TEXT,
  role TEXT NOT NULL,
  equipe TEXT,
  maj_le TEXT NOT NULL,
  maj_par TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS habilitations_unique ON habilitations(nni, role, IFNULL(equipe, ''));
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
  migrer(db);
  db.exec(SCHEMA);
  // La coordination est fondue dans les RH (déc. 2026).
  db.exec(`DELETE FROM habilitations WHERE role = 'coord' AND nni IN (SELECT nni FROM habilitations WHERE role = 'rh');
    UPDATE habilitations SET role = 'rh', equipe = NULL WHERE role = 'coord';`);
  return creerDepot(db);
}

/**
 * Première version : une habilitation par NNI (NNI clé primaire). Depuis, une personne peut cumuler
 * plusieurs rôles : la table est recréée avec un identifiant, en gardant les lignes existantes.
 */
function migrer(db) {
  const cols = db.prepare("SELECT name FROM pragma_table_info('habilitations')").all().map((c) => c.name);
  if (!cols.length || cols.includes('id')) return;
  db.exec(`BEGIN;
    ALTER TABLE habilitations RENAME TO habilitations_v1;
    ${SCHEMA.slice(SCHEMA.indexOf('CREATE TABLE IF NOT EXISTS habilitations'), SCHEMA.indexOf('CREATE TABLE IF NOT EXISTS sessions'))}
    INSERT INTO habilitations (nni, nom, role, equipe, maj_le, maj_par)
      SELECT nni, nom, role, equipe, maj_le, maj_par FROM habilitations_v1;
    DROP TABLE habilitations_v1;
    COMMIT;`);
}

/** Ordre du rôle actif par défaut quand une personne en a plusieurs. */
const PRIORITE = ['admin', 'rh', 'dir', 'mdm', 'manager', 'saisie', 'lecteur'];
const parPriorite = (a, b) => PRIORITE.indexOf(a.role) - PRIORITE.indexOf(b.role) || a.id - b.id;

function creerDepot(db) {
  const q = {
    hab: db.prepare('SELECT id, nni, nom, role, equipe, maj_le, maj_par FROM habilitations WHERE id = ?'),
    habsNni: db.prepare('SELECT id, nni, nom, role, equipe FROM habilitations WHERE nni = ?'),
    habs: db.prepare('SELECT id, nni, nom, role, equipe, maj_le, maj_par FROM habilitations ORDER BY nom, nni, role, id'),
    habDouble: db.prepare("SELECT id FROM habilitations WHERE nni = ? AND role = ? AND IFNULL(equipe, '') = IFNULL(?, '') AND id <> ?"),
    nbRole: db.prepare('SELECT COUNT(*) AS n FROM habilitations WHERE role = ?'),
    habAdd: db.prepare('INSERT INTO habilitations (nni, nom, role, equipe, maj_le, maj_par) VALUES (?, ?, ?, ?, ?, ?)'),
    habUpd: db.prepare('UPDATE habilitations SET role = ?, equipe = ?, maj_le = ?, maj_par = ? WHERE id = ?'),
    habNom: db.prepare('UPDATE habilitations SET nom = ? WHERE nni = ?'),
    habDel: db.prepare('DELETE FROM habilitations WHERE id = ?'),
    habDelNni: db.prepare('DELETE FROM habilitations WHERE nni = ?'),
    sesAdd: db.prepare('INSERT INTO sessions (empreinte, nni, nom, id_token, expire, cree_le) VALUES (?, ?, ?, ?, ?, ?)'),
    sesGet: db.prepare('SELECT nni, nom, id_token, expire FROM sessions WHERE empreinte = ?'),
    sesDel: db.prepare('DELETE FROM sessions WHERE empreinte = ?'),
    sesDelNni: db.prepare('DELETE FROM sessions WHERE nni = ?'),
    sesPurge: db.prepare('DELETE FROM sessions WHERE expire < ?'),
    txAdd: db.prepare('INSERT INTO connexions_en_cours (etat, verificateur, nonce, expire) VALUES (?, ?, ?, ?)'),
    txGet: db.prepare('SELECT verificateur, nonce, expire FROM connexions_en_cours WHERE etat = ?'),
    txDel: db.prepare('DELETE FROM connexions_en_cours WHERE etat = ?'),
    txPurge: db.prepare('DELETE FROM connexions_en_cours WHERE expire < ?'),
    log: db.prepare('INSERT INTO journal (quand, nni, action, detail) VALUES (?, ?, ?, ?)'),
    logs: db.prepare('SELECT quand, nni, action, detail FROM journal ORDER BY id DESC LIMIT ?'),
    logsHab: db.prepare(
      "SELECT quand, nni, action, detail FROM journal WHERE action IN ('habilitation', 'retrait') ORDER BY id DESC LIMIT ?",
    ),
  };
  /** Contrôle le rôle et le périmètre : un manager a une équipe, un chef de service une SDUM ou un service. */
  const controler = ({ role, equipe }) => {
    if (!ROLES.includes(role)) throw new Error(`Rôle inconnu : « ${role} ». Rôles : ${ROLES.join(', ')}.`);
    equipe = typeof equipe === 'string' ? equipe.trim().slice(0, 120) || null : null;
    if (equipe === '-') equipe = null;
    if (role === 'rh' || role === 'admin') equipe = null;
    if (role === 'manager' && !equipe) throw new Error('Un manager doit être rattaché à une équipe (code FSDUM ou SDUM).');
    if (role === 'mdm' && !equipe) throw new Error('Un chef de service doit être rattaché à une SDUM ou un service.');
    if ((role === 'lecteur' || role === 'saisie') && !equipe)
      throw new Error('Un droit sur un périmètre demande une équipe, un service, une SDUM ou une direction.');
    return { role, equipe };
  };
  const nniValide = (nni) => typeof nni === 'string' && /^[A-Za-z0-9._-]{1,64}$/.test(nni);

  return {
    ping: () => db.prepare('SELECT 1 AS ok').get().ok === 1,
    fermer: () => db.close(),
    nniValide,

    /** Une habilitation, par son identifiant. */
    habilitation: (id) => q.hab.get(Number(id)) || null,
    /** Toutes les habilitations d'une personne, la plus haute d'abord (admin, rh, dir, mdm, manager, saisie, lecteur). */
    habilitationsDe: (nni) => q.habsNni.all(String(nni).toUpperCase()).sort(parPriorite),
    habilitations: () => q.habs.all(),
    /** Nombre d'habilitations de ce rôle (pour ne pas retirer la dernière RH). */
    nbRole: (role) => q.nbRole.get(role).n,
    /** Ajoute un rôle à une personne. Renvoie l'identifiant de l'habilitation (l'existante si elle est identique). */
    habiliter({ nni, nom = null, role, equipe = null }, par = null) {
      if (!nniValide(nni)) throw new Error(`NNI invalide : « ${nni} ».`);
      const h = controler({ role, equipe });
      const N = nni.toUpperCase();
      nom = typeof nom === 'string' ? nom.trim().slice(0, 120) || null : null;
      const double = q.habDouble.get(N, h.role, h.equipe, -1);
      const t = new Date().toISOString();
      let id = double?.id;
      if (!id) {
        id = Number(q.habAdd.run(N, nom, h.role, h.equipe, t, par).lastInsertRowid);
        q.log.run(t, par, 'habilitation', `${N} + ${h.role}${h.equipe ? ' / ' + h.equipe : ''}`);
      }
      if (nom) q.habNom.run(nom, N);
      return id;
    },
    /** Change le rôle ou le périmètre d'une habilitation ; la personne devra se reconnecter. */
    modifier(id, { nom, role, equipe = null }, par = null) {
      const avant = q.hab.get(Number(id));
      if (!avant) throw new Error('Habilitation introuvable.');
      const h = controler({ role, equipe });
      if (q.habDouble.get(avant.nni, h.role, h.equipe, avant.id)) throw new Error('Cette personne a déjà ce rôle sur ce périmètre.');
      const t = new Date().toISOString();
      q.habUpd.run(h.role, h.equipe, t, par, avant.id);
      if (typeof nom === 'string') q.habNom.run(nom.trim().slice(0, 120) || null, avant.nni);
      if (avant.role !== h.role || (avant.equipe || null) !== h.equipe) {
        q.sesDelNni.run(avant.nni);
        q.log.run(t, par, 'habilitation', `${avant.nni} : ${avant.role}${avant.equipe ? ' / ' + avant.equipe : ''} → ${h.role}${h.equipe ? ' / ' + h.equipe : ''}`);
      }
      return q.hab.get(avant.id);
    },
    /** Retire une habilitation (par son identifiant) ; les sessions de la personne sont fermées. */
    retirerHabilitation(id, par = null) {
      const avant = q.hab.get(Number(id));
      if (!avant) return false;
      q.habDel.run(avant.id);
      q.sesDelNni.run(avant.nni);
      q.log.run(new Date().toISOString(), par, 'retrait', `${avant.nni} − ${avant.role}${avant.equipe ? ' / ' + avant.equipe : ''}`);
      return true;
    },
    /** Retire toutes les habilitations d'une personne. */
    retirer(nni, par = null) {
      const N = String(nni).toUpperCase();
      const r = q.habDelNni.run(N);
      if (r.changes) {
        q.sesDelNni.run(N);
        q.log.run(new Date().toISOString(), par, 'retrait', N);
      }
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
    noter: (nni, action, detail = null) => q.log.run(new Date().toISOString(), nni, action, detail),
    /** Derniers ajouts, changements et retraits d'habilitations. */
    journalHabilitations: (n = 50) => q.logsHab.all(n),
  };
}
