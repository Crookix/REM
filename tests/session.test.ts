import { beforeEach, describe, expect, it } from 'vitest';
import { load, resetDemo, S, TEAMS, user, USERS } from '../src/state/model';
import { equipeDe, ouvrirSession } from '../src/state/session';

const rep = (status: number, corps: unknown, type = 'application/json') =>
  (async () => new Response(typeof corps === 'string' ? corps : JSON.stringify(corps), { status, headers: { 'content-type': type } })) as unknown as typeof fetch;

describe('session avec le serveur d’entreprise', () => {
  beforeEach(() => {
    load();
    resetDemo();
  });

  it('reste en démonstration sans serveur REM', async () => {
    expect((await ouvrirSession(rep(404, '<html>', 'text/html'))).k).toBe('demo');
    expect((await ouvrirSession(rep(200, '<!doctype html>', 'text/html'))).k).toBe('demo');
    expect((await ouvrirSession((async () => Promise.reject(new Error('hors ligne'))) as unknown as typeof fetch)).k).toBe('demo');
  });

  it('retrouve l’équipe par identifiant ou par libellé', () => {
    const t = TEAMS[0];
    expect(equipeDe(t.id)).toBe(t.id);
    expect(equipeDe(t.nom.toUpperCase())).toBe(t.id);
    expect(equipeDe('Inconnue')).toBeUndefined();
  });

  it('connecte un manager sur son équipe, sous son nom', async () => {
    const t = TEAMS[0];
    const s = await ouvrirSession(rep(200, { nni: 'A1', nom: 'Alex Martin', role: 'manager', equipe: t.nom, mode: 'oidc' }));
    expect(s.k).toBe('connecte');
    expect(user()).toMatchObject({ nom: 'Alex Martin', role: 'manager', team: t.id });
  });

  it('garde la personne connectée après une remise à zéro', async () => {
    await ouvrirSession(rep(200, { nni: 'R1', nom: 'Rose', role: 'dir', equipe: null, mode: 'entete' }));
    resetDemo();
    expect(user()).toMatchObject({ nom: 'Rose', role: 'dir' });
    expect(USERS.filter((u) => u.id === 'srv')).toHaveLength(1);
    expect(S.user).toBe('srv');
  });

  it('signale une personne sans habilitation', async () => {
    expect(await ouvrirSession(rep(403, { erreur: 'non_habilite', nni: 'Z9', nom: null }))).toEqual({ k: 'refuse', nni: 'Z9', nom: null });
  });
});
