/*
 * Effets 3D de la page de mot de passe (demo/page.ts) : la carte s'incline vers le pointeur avec un reflet,
 * la vidéo de fond et le titre se décalent en profondeur (parallaxe). Si la vidéo ne se charge pas,
 * le peloton dessiné (demo/peloton.ts) prend le relais. Rien ne bouge si « réduire les animations ».
 * La fonction est envoyée telle quelle au navigateur (relief.toString()) : elle ne doit
 * dépendre de rien d'extérieur, sauf du peloton qu'on lui passe.
 */
export function relief(peloton: () => void) {
  const racine = document.documentElement;
  const video = document.getElementById('fond') as HTMLVideoElement | null;
  const calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let secours = false;
  function dessin() {
    if (secours) return;
    secours = true;
    racine.classList.add('sans-video');
    peloton();
  }

  if (video) {
    video.addEventListener('error', dessin, true); // erreur sur la vidéo ou sur sa source
    if (calme) {
      video.pause();
      video.removeAttribute('autoplay');
    } else {
      const lecture = video.play();
      // lecture automatique refusée (économie d'énergie) : on garde l'image fixe de la vidéo
      if (lecture) lecture.catch(() => undefined);
    }
  } else dessin();

  if (calme) return;

  // inclinaison et parallaxe, lissées à chaque image
  const fin = window.matchMedia('(pointer: fine)').matches;
  let cx = 0,
    cy = 0,
    x = 0,
    y = 0,
    t = 0;
  if (fin)
    window.addEventListener('pointermove', (e) => {
      cx = (e.clientX / window.innerWidth) * 2 - 1;
      cy = (e.clientY / window.innerHeight) * 2 - 1;
    });
  const carte = document.querySelector('.carte') as HTMLElement | null;
  function boucle() {
    t += 1 / 60;
    // sans souris (téléphone), un lent mouvement de flottement
    const ax = fin ? cx : Math.sin(t * 0.5) * 0.35;
    const ay = fin ? cy : Math.cos(t * 0.4) * 0.25;
    x += (ax - x) * 0.07;
    y += (ay - y) * 0.07;
    racine.style.setProperty('--mx', x.toFixed(4));
    racine.style.setProperty('--my', y.toFixed(4));
    if (carte) {
      const r = carte.getBoundingClientRect();
      // reflet : position du pointeur sur la carte, en %
      const gx = fin ? ((((cx + 1) / 2) * window.innerWidth - r.left) / r.width) * 100 : 50 + x * 60;
      const gy = fin ? ((((cy + 1) / 2) * window.innerHeight - r.top) / r.height) * 100 : 30 + y * 60;
      carte.style.setProperty('--gx', gx.toFixed(1) + '%');
      carte.style.setProperty('--gy', gy.toFixed(1) + '%');
    }
    requestAnimationFrame(boucle);
  }
  requestAnimationFrame(boucle);
}
