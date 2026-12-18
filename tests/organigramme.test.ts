import { beforeAll, describe, expect, it } from 'vitest';

const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: () => null,
  length: 0,
};

let M: typeof import('../src/state/model');
beforeAll(async () => {
  M = await import('../src/state/model');
  M.load();
  M.setUser('ig');
});
const noop = () => {};

describe('organigramme : un responsable par niveau', () => {
  it('change le chef de service de toutes les équipes d’une sous-direction', () => {
    const cpo = M.TEAMS.filter((t) => t.sdum === 'CPO').map((t) => t.id);
    expect(M.setSupervisor(cpo, 'vp', noop)).toBe(true);
    cpo.forEach((t) => expect(M.supervisorId(t)).toBe('vp'));
    cpo.forEach((t) => expect(M.reviewRoute(t)[0]).toBe('vp'));
    expect(M.setSupervisor(cpo, 'cl', noop)).toBe(false);
  });
  it(`change le responsable d’une direction, refusé si validation en cours`, () => {
    expect(M.setDumOwner('COPM', 'jl', noop)).toBe(true);
    // déjà responsable d'Exploitation : la même personne garde un seul profil
    expect(M.dumOwner('COPM')).toBe('jl');
    expect(M.reviewRoute('meca')).toContain('jl');
    expect(M.setDumOwner('COPM', 'hm', noop)).toBe(true);
    expect(M.dumOwner('COPM')).toBe('dum:COPM');
    // Conduite et exploitation est en cours de validation
    expect(M.locked('expl')).toBe(true);
    expect(M.setDumOwner('Exploitation', 'cl', noop)).toBe(false);
  });
  it('ne change pas la Direction pendant une validation ni pour un membre du CODIR', () => {
    expect(M.setDirector('jl', noop)).toBe(false);
    expect(M.directorId()).toBe('pa');
  });
  it('refusé hors RH', () => {
    M.setUser('pa');
    expect(M.setSupervisor([M.TEAMS[0].id], 'hm', noop)).toBe(false);
    M.setUser('ig');
  });
});
