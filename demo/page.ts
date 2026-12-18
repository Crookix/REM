/*
 * Page de mot de passe de la démo REMCO : vidéo de cyclistes en fond (public/connexion/), effets 3D
 * (demo/relief.ts), et peloton dessiné (demo/peloton.ts) si la vidéo ne se charge pas.
 * Indépendante de l'hébergeur : le middleware Vercel l'utilise, un Worker Cloudflare peut faire de même.
 */
import { peloton } from './peloton.js';
import { relief } from './relief.js';

/** Dossier des médias de la page, servis sans mot de passe (voir demo/acces.ts). */
export const MEDIAS = '/connexion/';

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * Script du fond animé, envoyé dans la page et autorisé par un nonce dans la CSP.
 * `__name` neutralise l'aide que certains empaqueteurs (esbuild, keepNames) glissent dans les fonctions.
 */
const SCRIPT = `(function(){var __name=function(f){return f};(${relief.toString()})(${peloton.toString()});})();`;

function nonce() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b));
}

const STYLE = `
*{box-sizing:border-box}
html,body{height:100%}
body{margin:0;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#e9edf5;background:#040a1f;overflow-x:hidden}
#peloton{position:fixed;inset:0;width:100vw;height:100vh;display:none;z-index:0}
.sans-video #peloton{display:block}.sans-video #fond{display:none}
#fond{position:fixed;inset:-4%;width:108%;height:108%;object-fit:cover;z-index:0;background:#040a1f;
transform:translate3d(calc(var(--mx,0)*-18px),calc(var(--my,0)*-12px),0) scale(1.04);filter:saturate(1.1) contrast(1.05)}
.voile{position:fixed;inset:0;z-index:0;pointer-events:none;
background:radial-gradient(120% 90% at 30% 60%,rgba(0,26,112,.15),rgba(4,10,31,.6) 100%),linear-gradient(90deg,rgba(4,10,31,.35) 0%,rgba(4,10,31,.15) 45%,rgba(4,10,31,.55) 100%),linear-gradient(180deg,rgba(4,10,31,.6) 0%,rgba(4,10,31,.1) 35%,rgba(4,10,31,.45) 100%)}
.sans-video .voile{background:linear-gradient(90deg,rgba(4,10,31,0) 45%,rgba(4,10,31,.35) 100%),linear-gradient(180deg,rgba(4,10,31,.55) 0%,rgba(4,10,31,0) 30%)}
.grain{position:fixed;inset:0;z-index:0;pointer-events:none;opacity:.35;mix-blend-mode:overlay;
background:repeating-radial-gradient(circle at 17% 23%,rgba(255,255,255,.05) 0 1px,transparent 1px 3px)}
.page{position:relative;z-index:1;perspective:1400px;min-height:100%;display:grid;grid-template-columns:minmax(0,1.5fr) minmax(21rem,26rem);gap:2rem;align-items:center;padding:clamp(1.5rem,5vw,4rem)}
.marque{align-self:start;animation:monte .9s cubic-bezier(.2,.7,.2,1) both;transform:translate3d(calc(var(--mx,0)*10px),calc(var(--my,0)*8px),0)}
.marque b{display:block;font-size:clamp(3.2rem,9vw,7.5rem);line-height:.88;font-weight:900;letter-spacing:-.045em;
background:linear-gradient(100deg,#fff 0%,#dfe6f7 45%,#ffb27a 78%,#ff621a 100%);-webkit-background-clip:text;background-clip:text;color:transparent;
filter:drop-shadow(0 10px 40px rgba(255,98,26,.25))}
.marque span{display:flex;align-items:center;gap:.8rem;margin-top:1rem;font-size:.78rem;font-weight:700;letter-spacing:.34em;text-transform:uppercase;color:#c3cde6}
.marque span::before{content:"";width:2.5rem;height:2px;background:linear-gradient(90deg,#ff621a,rgba(255,98,26,0))}
.carte{position:relative;padding:2.4rem 2.25rem 2rem;border-radius:24px;background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.04) 60%);
box-shadow:0 40px 100px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.18);backdrop-filter:blur(22px) saturate(140%);-webkit-backdrop-filter:blur(22px) saturate(140%);
animation:monte 1s .15s cubic-bezier(.2,.7,.2,1) both;transform-style:preserve-3d;
transform:rotateX(calc(var(--my,0)*-7deg)) rotateY(calc(var(--mx,0)*9deg)) translateZ(0)}
.carte::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
background:radial-gradient(28rem 20rem at var(--gx,30%) var(--gy,0%),rgba(255,255,255,.16),transparent 60%)}
.carte>*{transform:translateZ(30px)}
.carte h1{transform:translateZ(50px)}
@property --a{syntax:"<angle>";inherits:false;initial-value:0deg}
.carte::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;
background:conic-gradient(from var(--a),rgba(255,255,255,.1),rgba(255,98,26,.85),rgba(255,206,0,.55),rgba(255,255,255,.1) 40%,rgba(255,255,255,.1));
-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:tourne 6s linear infinite}
.pastille{display:inline-flex;align-items:center;gap:.45rem;padding:.25rem .7rem;border-radius:99px;font-size:.72rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#ffb27a;background:rgba(255,98,26,.12);border:1px solid rgba(255,98,26,.4)}
.pastille::before{content:"";width:.45rem;height:.45rem;border-radius:50%;background:#ff621a;box-shadow:0 0 0 0 rgba(255,98,26,.7);animation:pouls 2s infinite}
h1{font-size:1.75rem;line-height:1.15;margin:1.1rem 0 .5rem;color:#fff;font-weight:800;letter-spacing:-.02em}
p{margin:0 0 1.6rem;color:#b4bfd8}
label{display:block;font-weight:700;font-size:.85rem;margin-bottom:.45rem;color:#dbe2f0;letter-spacing:.01em}
input{width:100%;font:inherit;padding:.85rem 1rem;color:#fff;background:rgba(4,10,31,.55);border:1px solid rgba(255,255,255,.22);border-radius:14px;transition:border-color .2s,box-shadow .2s}
input:hover{border-color:rgba(255,255,255,.35)}
input:focus{outline:none;border-color:#ff8a4f;box-shadow:0 0 0 4px rgba(255,98,26,.28)}
button{position:relative;overflow:hidden;margin-top:1.3rem;width:100%;font:inherit;font-weight:800;letter-spacing:.02em;padding:.9rem;border:0;border-radius:14px;color:#fff;cursor:pointer;
background:linear-gradient(100deg,#ff4e0a,#ff7a2e 55%,#ffa14d);box-shadow:0 14px 34px rgba(255,98,26,.4),inset 0 1px 0 rgba(255,255,255,.3);transition:transform .15s,box-shadow .15s}
button::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.45) 50%,transparent 70%);transform:translateX(-120%);animation:reflet 3.5s 1.2s ease-in-out infinite}
button:hover{transform:translateY(-2px);box-shadow:0 20px 44px rgba(255,98,26,.5),inset 0 1px 0 rgba(255,255,255,.3)}
button:active{transform:translateY(0)}
button:focus-visible{outline:3px solid #fff;outline-offset:3px}
.err{margin:0 0 1.25rem;padding:.65rem .85rem;border-radius:12px;color:#ffd7d7;font-weight:600;background:rgba(220,38,38,.18);border:1px solid rgba(248,113,113,.45);animation:secoue .4s}
.pied{margin:1.4rem 0 0;font-size:.8rem;color:#8e9bbb}
@keyframes monte{from{opacity:0;translate:0 18px}to{opacity:1;translate:0 0}}
@keyframes tourne{to{--a:360deg}}
@keyframes pouls{70%{box-shadow:0 0 0 .5rem rgba(255,98,26,0)}100%{box-shadow:0 0 0 0 rgba(255,98,26,0)}}
@keyframes reflet{0%{transform:translateX(-120%)}35%,100%{transform:translateX(120%)}}
@keyframes secoue{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
@media (max-width:52rem){.page{grid-template-columns:1fr;align-content:space-between;gap:3rem;padding:1.5rem 1.25rem}.marque b{font-size:3rem}.marque span{margin-top:.6rem;font-size:.68rem;letter-spacing:.26em}.carte{padding:1.6rem 1.4rem 1.3rem}h1{font-size:1.4rem;margin-top:.8rem}p{margin-bottom:1.1rem;font-size:.92rem}.pied{margin-top:1rem}.voile{background:linear-gradient(180deg,rgba(4,10,31,.78) 0%,rgba(4,10,31,.4) 35%,rgba(4,10,31,.45) 55%,rgba(4,10,31,.8) 100%)}.sans-video .voile{background:linear-gradient(180deg,rgba(4,10,31,.55) 0%,rgba(4,10,31,0) 30%,rgba(4,10,31,0) 55%,rgba(4,10,31,.5) 100%)}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}button:hover{transform:none}.carte,.marque,#fond{transform:none}}
`;

/**
 * Page de mot de passe REMCO, sans dépendance à l'hébergeur : renvoie le HTML et la CSP à poser.
 * `action` est l'adresse où le formulaire envoie le mot de passe (champ « mot_de_passe »).
 */
export function pageMotDePasse(action: string, message = '') {
  const n = nonce();
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="color-scheme" content="dark"><meta name="theme-color" content="#040a1f"><title>REMCO · démonstration</title>
<style>${STYLE}</style></head><body>
<video id="fond" autoplay muted loop playsinline preload="auto" poster="${MEDIAS}peloton.jpg" aria-hidden="true"><source src="${MEDIAS}peloton.mp4" type="video/mp4"></video>
<canvas id="peloton" aria-hidden="true"></canvas><div class="voile" aria-hidden="true"></div><div class="grain" aria-hidden="true"></div>
<div class="page">
<div class="marque" aria-hidden="true"><b>REMCO</b><span>Campagnes de reconnaissance</span></div>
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
<script nonce="${n}">${SCRIPT}</script></body></html>`;
  return { html, csp: `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${n}'; img-src 'self'; media-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'` };
}
