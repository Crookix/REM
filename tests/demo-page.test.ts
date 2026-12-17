import { describe, expect, it } from 'vitest';
import { pageMotDePasse } from '../demo/page';

describe('démo : page de mot de passe REMCO', () => {
  it('porte le nom REMCO et le formulaire vers l’adresse donnée', () => {
    const { html } = pageMotDePasse('/__demo?retour=%2F&x=1');
    expect(html).toContain('<title>REMCO · démonstration</title>');
    expect(html).toContain('action="/__demo?retour=%2F&amp;x=1"');
    expect(html).toContain('name="mot_de_passe"');
  });

  it('dessine le peloton en fond, avec un script autonome', () => {
    const { html } = pageMotDePasse('/');
    expect(html).toContain('<canvas id="peloton" aria-hidden="true">');
    expect(html).toMatch(/getElementById\(["']peloton["']\)/);
    expect(html).toContain('prefers-reduced-motion');
  });

  it('n’autorise que son propre script, par un nonce neuf à chaque page', () => {
    const a = pageMotDePasse('/'),
      b = pageMotDePasse('/');
    const n = /script-src 'nonce-([^']+)'/.exec(a.csp)![1];
    expect(a.html).toContain(`<script nonce="${n}">`);
    expect(a.csp).toContain("default-src 'none'");
    expect(b.csp).not.toBe(a.csp);
  });

  it('échappe le message d’erreur', () => {
    expect(pageMotDePasse('/', '<b>x</b>').html).toContain('&lt;b&gt;x&lt;/b&gt;');
  });
});
