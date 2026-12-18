import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';

let M: typeof import('../src/state/model');
let Accueil: typeof import('../src/views/Accueil').Accueil;
const quiet = () => {};

beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: quiet, removeItem: quiet });
  M = await import('../src/state/model');
  M.load();
  ({ Accueil } = await import('../src/views/Accueil'));
});
beforeEach(() => M.resetDemo());

function actions(id: string) {
  M.setUser(id);
  const html = renderToStaticMarkup(createElement(Accueil));
  return [...html.matchAll(/<button class="btn pri[^"]*"[^>]*>(.*?)<\/button>/g)].map(m => m[1]);
}

it('propose une seule action à chaque étape de la revue, du premier examen aux annonces', () => {
  expect(actions('vr')).toEqual(['Commencer la revue']);
  expect(actions('kb')).toEqual(['Continuer la revue']);
  const team = 'meca';
  for (const e of M.E.filter(e => e.team === team && !M.examined(e.nni))) M.setRev(e.nni, true, quiet);
  expect(actions('kb')).toEqual(['Transmettre mes propositions']);
  M.submitTeam(team, quiet);
  expect(actions('kb')).toEqual(['Suivre ma validation']);
  M.setUser(M.pendingFor(team)!);
  M.reviewTeam(team, 'Revoir le montant', quiet);
  expect(actions('kb')).toEqual(['Corriger mon dossier']);
  M.submitTeam(team, quiet, true);
  for (const id of M.reviewRoute(team)) {
    M.setUser(id);
    M.reviewTeam(team, null, quiet);
  }
  expect(actions('kb')).toEqual(['Préparer mes annonces']);
});

it('évite les actions concurrentes sur les accueils de pilotage', () => {
  for (const u of M.USERS.filter(u => u.role !== 'manager')) {
    expect(actions(u.id).length).toBeLessThanOrEqual(1);
  }
  expect(actions('jl')).toEqual(['Examiner le dossier à valider']);
  expect(actions('vu')).toEqual([]);
});
