/*
 * Page de mot de passe de la démo REMCO, avec le vélo 3D (demo/velo.ts).
 * Indépendante de l'hébergeur : le middleware Vercel l'utilise, un Worker Cloudflare peut faire de même.
 */
import { velo } from './velo.js';

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * Script du vélo 3D, envoyé dans la page et autorisé par un nonce dans la CSP.
 * `__name` neutralise l'aide que certains empaqueteurs (esbuild, keepNames) glissent dans les fonctions.
 */
const SCRIPT_VELO = `(function(){var __name=function(f){return f};(${velo.toString()})();})();`;

function nonce() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b));
}

/**
 * Page de mot de passe REMCO, sans dépendance à l'hébergeur : renvoie le HTML et la CSP à poser.
 * `action` est l'adresse où le formulaire envoie le mot de passe (champ « mot_de_passe »).
 */
export function pageMotDePasse(action: string, message = '') {
  const n = nonce();
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="color-scheme" content="dark"><title>REMCO · démonstration</title>
<style>
*{box-sizing:border-box}
html,body{height:100%}
body{margin:0;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#e9edf5;background:#040a1c;
background-image:radial-gradient(60rem 40rem at 30% 55%,rgba(16,87,200,.28),transparent 70%),radial-gradient(30rem 22rem at 32% 78%,rgba(255,98,26,.16),transparent 70%),linear-gradient(180deg,#071338 0%,#040a1c 70%)}
.page{min-height:100%;display:grid;grid-template-columns:minmax(0,1.5fr) minmax(20rem,1fr);align-items:center}
.scene{position:relative;height:100vh;min-height:30rem}
#velo{position:absolute;inset:0;width:100%;height:100%;display:block}
.marque{position:absolute;left:clamp(1.5rem,5vw,4rem);top:clamp(1.5rem,6vh,4rem);z-index:1}
.marque b{display:inline-block;font-size:clamp(3rem,8vw,6.5rem);line-height:.9;font-weight:800;letter-spacing:-.04em;
background:linear-gradient(100deg,#fff 0%,#c9d4ec 55%,#ff621a 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.marque span{display:block;margin-top:.9rem;font-size:.8rem;font-weight:600;letter-spacing:.32em;text-transform:uppercase;color:#9fb0d6}
.carte{margin:2rem clamp(1.5rem,5vw,4rem) 2rem 0;padding:2.25rem;border-radius:20px;background:rgba(255,255,255,.055);
border:1px solid rgba(255,255,255,.12);box-shadow:0 30px 80px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.08);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}
.pastille{display:inline-block;padding:.2rem .65rem;border-radius:99px;font-size:.75rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#ff8a4f;background:rgba(255,98,26,.12);border:1px solid rgba(255,98,26,.35)}
h1{font-size:1.6rem;line-height:1.2;margin:1rem 0 .5rem;color:#fff;font-weight:700;letter-spacing:-.01em}
p{margin:0 0 1.5rem;color:#a9b5cf}
label{display:block;font-weight:600;font-size:.9rem;margin-bottom:.45rem;color:#dbe2f0}
input{width:100%;font:inherit;padding:.8rem .95rem;color:#fff;background:rgba(4,10,28,.6);border:1px solid rgba(255,255,255,.22);border-radius:12px}
input:focus{outline:3px solid #ff621a;outline-offset:2px;border-color:transparent}
button{margin-top:1.25rem;width:100%;font:inherit;font-weight:700;padding:.85rem;border:0;border-radius:12px;color:#fff;cursor:pointer;
background:linear-gradient(100deg,#ff621a,#ff8a3d);box-shadow:0 10px 30px rgba(255,98,26,.35);transition:transform .15s,box-shadow .15s}
button:hover{transform:translateY(-1px);box-shadow:0 14px 36px rgba(255,98,26,.45)}
button:focus-visible{outline:3px solid #fff;outline-offset:3px}
.err{margin:0 0 1.25rem;padding:.65rem .85rem;border-radius:10px;color:#ffd7d7;font-weight:600;background:rgba(220,38,38,.16);border:1px solid rgba(248,113,113,.4)}
.pied{margin:1.5rem 0 0;font-size:.8rem;color:#7d8bab}
@media (max-width:52rem){.page{grid-template-columns:1fr}.scene{height:40vh;min-height:18rem}.carte{margin:0 1.25rem 2rem}}
@media (prefers-reduced-motion:reduce){button{transition:none}button:hover{transform:none}}
</style></head><body><div class="page">
<div class="scene" aria-hidden="true"><div class="marque"><b>REMCO</b><span>Campagnes de reconnaissance</span></div><canvas id="velo"></canvas></div>
<main class="carte">
<span class="pastille">Démonstration</span>
<h1>Bienvenue sur REMCO</h1>
<p>Version de test avec des données fictives. Saisissez le mot de passe qui vous a été transmis.</p>
${message ? `<p class="err" role="alert">${esc(message)}</p>` : ''}
<form method="post" action="${esc(action)}">
<label for="mdp">Mot de passe</label>
<input id="mdp" name="mot_de_passe" type="password" autocomplete="current-password" required autofocus>
<button type="submit">Entrer</button>
</form>
<p class="pied">Vos saisies restent dans ce navigateur.</p>
</main></div>
<script nonce="${n}">${SCRIPT_VELO}</script></body></html>`;
  return { html, csp: `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${n}'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'` };
}
