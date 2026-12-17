import { describe, expect, it } from 'vitest';
import { pageMotDePasse } from '../demo/page';

describe('démo : page de mot de passe REMCO', () => {
  it('porte le nom REMCO et le formulaire vers l’adresse donnée', () => {
    const { html } = pageMotDePasse('/__demo?retour=%2F&x=1');
    expect(html).toContain('<title>REMCO · démonstration</title>');
    expect(html).toContain('action="/__demo?retour=%2F&amp;x=1"');
    expect(html).toContain('name="mot_de_passe"');
  });

  it('met la vidéo de fond en boucle, sans son, avec une image fixe, autorisées par la CSP', () => {
    const { html, csp } = pageMotDePasse('/');
    expect(html).toMatch(/<video id="fond" autoplay muted loop playsinline[^>]*poster="\/connexion\/peloton\.jpg"/);
    expect(html).toContain('<source src="/connexion/peloton.mp4" type="video/mp4">');
    expect(csp).toContain("media-src 'self'");
    expect(csp).toContain("img-src 'self'");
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
