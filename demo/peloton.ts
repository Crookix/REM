/*
 * Fond animé de la page de mot de passe de la démo (demo/page.ts) : un peloton de coureurs
 * dans un col au coucher du soleil, vu de côté, avec un défilement en parallaxe.
 * Rendu maison en canvas 2D : pas de bibliothèque ni d'image, le script tient dans la page.
 * La fonction est envoyée telle quelle au navigateur (peloton.toString()) : elle ne doit
 * dépendre de rien d'extérieur.
 */
export function peloton() {
  const canvas = document.getElementById('peloton') as HTMLCanvasElement | null;
  const ctx = canvas && canvas.getContext('2d');
  if (!canvas || !ctx) return;
  const c = ctx;

  type RGB = [number, number, number];
  type P = [number, number];

  const calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- couleurs ---------- */
  const BRUME: RGB = [44, 46, 92]; // couleur de l'air au loin, pour fondre les coureurs éloignés
  const NOIR: RGB = [18, 20, 28];
  const BLANC: RGB = [240, 242, 248];
  const ACIER: RGB = [160, 168, 184];
  const ORANGE: RGB = [255, 98, 26];
  const PEAUX: RGB[] = [
    [233, 186, 150],
    [205, 150, 112],
    [150, 100, 70],
    [242, 200, 168],
  ];
  const rgb = (k: RGB, a = 1) => (a < 1 ? `rgba(${k[0]},${k[1]},${k[2]},${a})` : `rgb(${k[0]},${k[1]},${k[2]})`);
  const mix = (k: RGB, m: RGB, t: number): RGB => [
    Math.round(k[0] + (m[0] - k[0]) * t),
    Math.round(k[1] + (m[1] - k[1]) * t),
    Math.round(k[2] + (m[2] - k[2]) * t),
  ];

  /* ---------- le peloton ---------- */
  interface Coureur {
    maillot: RGB;
    motif: '' | 'pois' | 'bande' | 'epaules';
    deco: RGB;
    casque: RGB;
    cadre: RGB;
    peau: RGB;
    prof: number; // 0 = au loin, 1 = au premier plan
    x: number; // position de départ, en fraction de la largeur
    derive: number; // vitesse par rapport au peloton (fraction de largeur par seconde)
    phase: number;
    cadence: number;
    dossard: number;
  }
  const M = (maillot: RGB, motif: Coureur['motif'], deco: RGB, casque: RGB, cadre: RGB) => ({ maillot, motif, deco, casque, cadre });
  const JAUNE = M([255, 206, 0], '', [255, 236, 120], [255, 206, 0], [24, 26, 34]);
  const VERT = M([22, 160, 80], '', [140, 230, 160], [240, 242, 248], [240, 242, 248]);
  const POIS = M([246, 246, 250], 'pois', [214, 22, 40], [214, 22, 40], [240, 242, 248]);
  const MARINE = M([0, 26, 112], 'bande', [255, 98, 26], [0, 26, 112], [0, 26, 112]); // l'équipe « REMCO »
  const ROUGE = M([200, 24, 36], 'epaules', [250, 250, 250], [250, 250, 250], [200, 24, 36]);
  const TURQUOISE = M([0, 168, 176], 'bande', [20, 26, 40], [20, 26, 40], [20, 26, 40]);
  const NUIT = M([26, 28, 36], 'epaules', [255, 140, 40], [26, 28, 36], [255, 140, 40]);
  const CIEL = M([60, 140, 230], 'bande', [255, 255, 255], [255, 255, 255], [240, 242, 248]);
  const VIOLET = M([110, 40, 160], 'epaules', [255, 210, 60], [110, 40, 160], [24, 26, 34]);

  const coureurs: Coureur[] = [
    [VIOLET, 0.08, 0.06, 0.004],
    [CIEL, 0.12, 0.34, -0.006],
    [ROUGE, 0.16, 0.6, 0.008],
    [TURQUOISE, 0.28, 0.18, -0.003],
    [NUIT, 0.32, 0.47, 0.005],
    [MARINE, 0.42, 0.3, 0.011],
    [VERT, 0.5, 0.62, -0.004],
    [CIEL, 0.58, 0.04, 0.007],
    [POIS, 0.66, 0.42, 0.006],
    [ROUGE, 0.74, 0.16, -0.008],
    [JAUNE, 0.82, 0.52, 0.003],
    [MARINE, 0.9, 0.27, 0.009],
    [TURQUOISE, 0.95, 0.72, -0.005],
  ].map(([m, prof, x, derive], i) => ({
    ...(m as ReturnType<typeof M>),
    prof: prof as number,
    x: x as number,
    derive: derive as number,
    peau: PEAUX[i % PEAUX.length],
    phase: i * 1.7,
    cadence: 0.92 + ((i * 37) % 11) / 60,
    dossard: 11 + ((i * 53) % 180),
  }));

  /* ---------- relief : somme de sinus, déterministe ---------- */
  const relief = (x: number, graine: number, ampl: number) =>
    ampl *
    (0.55 * Math.sin(x * 0.0021 + graine) +
      0.28 * Math.sin(x * 0.0053 + graine * 2.3) +
      0.12 * Math.sin(x * 0.013 + graine * 4.1) +
      0.05 * Math.sin(x * 0.031 + graine * 7.7));

  // étoiles, foule et banderoles : positions tirées une fois pour toutes
  let germe = 7;
  const alea = () => ((germe = (germe * 16807) % 2147483647) - 1) / 2147483646;
  const etoiles = Array.from({ length: 90 }, () => [alea(), alea() * 0.42, 0.4 + alea() * 1.2, alea() * 6.28]);
  const DRAPEAUX: RGB[] = [
    [255, 206, 0],
    [255, 255, 255],
    [214, 22, 40],
    [0, 85, 200],
    [22, 160, 80],
    [255, 98, 26],
  ];

  /* ---------- géométrie du vélo et du coureur (mètres, vue de profil, vers la droite) ---------- */
  const R = 0.335;
  const BB: P = [0, 0.27];
  const HANCHE: P = [-0.15, 0.97];
  const EPAULE: P = [0.34, 1.2];
  const MAIN: P = [0.6, 0.86];
  const CUISSE = 0.44,
    TIBIA = 0.43,
    BRAS = 0.3,
    AVANT_BRAS = 0.29,
    MANIVELLE = 0.17;

  /** Genou ou coude : intersection de deux cercles, du côté choisi. */
  function articulation(a: P, b: P, l1: number, l2: number, versAvant: boolean): P {
    const dx = b[0] - a[0],
      dy = b[1] - a[1];
    let d = Math.hypot(dx, dy);
    d = Math.min(d, (l1 + l2) * 0.999);
    const u = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - u * u));
    const n = Math.hypot(dx, dy) || 1;
    const mx = a[0] + (u * dx) / n,
      my = a[1] + (u * dy) / n;
    const p1: P = [mx - (h * dy) / n, my + (h * dx) / n];
    const p2: P = [mx + (h * dy) / n, my - (h * dx) / n];
    if (versAvant) return p1[0] > p2[0] ? p1 : p2;
    return p1[1] < p2[1] ? p1 : p2; // coude : vers le bas
  }

  /* ---------- état ---------- */
  let L = 0,
    H = 0,
    dpr = 1,
    unite = 100,
    horizon = 0,
    routeHaut = 0,
    routeBas = 0;

  function taille() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    L = window.innerWidth;
    H = window.innerHeight;
    canvas!.width = Math.round(L * dpr);
    canvas!.height = Math.round(H * dpr);
    unite = Math.min(H * 1.05, L * 1.25) * 0.125;
    // sur un écran étroit, le formulaire occupe le bas : la route remonte au milieu
    const etroit = L < 832;
    horizon = H * (etroit ? 0.28 : 0.6);
    routeHaut = H * (etroit ? 0.32 : 0.69);
    routeBas = etroit ? H * 0.47 : H;
  }

  /* ---------- décor ---------- */
  function ciel(t: number) {
    const g = c.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, '#040a1f');
    g.addColorStop(0.45, '#0b1a4a');
    g.addColorStop(0.78, '#3b2a63');
    g.addColorStop(0.93, '#b8486a');
    g.addColorStop(1, '#ff7a33');
    c.fillStyle = g;
    c.fillRect(0, 0, L, horizon + 2);
    for (const [ex, ey, er, ep] of etoiles) {
      const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.3 + ep));
      c.fillStyle = `rgba(220,228,255,${a * (1 - ey * 1.6)})`;
      c.beginPath();
      c.arc(ex * L, ey * H, er, 0, 6.283);
      c.fill();
    }
    // soleil couchant
    const sx = L * 0.3,
      sy = horizon * 0.67;
    const halo = c.createRadialGradient(sx, sy, 0, sx, sy, H * 0.55);
    halo.addColorStop(0, 'rgba(255,170,90,0.55)');
    halo.addColorStop(0.25, 'rgba(255,98,26,0.22)');
    halo.addColorStop(1, 'rgba(255,98,26,0)');
    c.fillStyle = halo;
    c.fillRect(0, 0, L, horizon + 2);
    const disque = c.createLinearGradient(0, sy - H * 0.08, 0, sy + H * 0.08);
    disque.addColorStop(0, '#ffe2a8');
    disque.addColorStop(1, '#ff8a3d');
    c.fillStyle = disque;
    c.beginPath();
    c.arc(sx, sy, H * 0.075, 0, 6.283);
    c.fill();
  }

  function montagnes(defile: number) {
    const e = horizon / 0.6; // hauteur de référence : l'horizon est à 60 % sur grand écran
    const couches: [number, number, number, number, string, number][] = [
      // vitesse, graine, amplitude, base (fraction de H), couleur, neige
      [0.04, 1.3, e * 0.2, 0.5, '#2a2a5e', 1],
      [0.09, 4.2, e * 0.14, 0.56, '#1c1d48', 0],
      [0.17, 2.7, e * 0.08, 0.63, '#111536', 0],
    ];
    const pas = Math.max(4, Math.round(L / 240));
    for (const [v, graine, ampl, base, coul, neige] of couches) {
      const dx = defile * v;
      const pied = (horizon * base) / 0.6;
      const y = (x: number) => pied - Math.abs(relief(x + dx, graine, ampl)) - ampl * 0.15;
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= L + pas; x += pas) c.lineTo(x, y(x));
      c.lineTo(L, H);
      c.closePath();
      c.fillStyle = coul;
      c.fill();
      if (neige) {
        // crêtes enneigées, éclairées par le couchant
        c.save();
        c.clip();
        c.beginPath();
        for (let x = 0; x <= L + pas; x += pas) {
          const h = y(x);
          x ? c.lineTo(x, h) : c.moveTo(x, h);
        }
        c.lineWidth = Math.max(2, H * 0.006);
        c.strokeStyle = 'rgba(255,190,150,0.35)';
        c.stroke();
        c.restore();
      }
      // voile de brume au pied de chaque couche
      const voile = c.createLinearGradient(0, pied - ampl * 0.6, 0, pied + H * 0.05);
      voile.addColorStop(0, 'rgba(120,80,140,0)');
      voile.addColorStop(1, 'rgba(120,80,140,0.18)');
      c.fillStyle = voile;
      c.fillRect(0, pied - ampl * 0.6, L, ampl * 0.6 + H * 0.05);
    }
    // sapins au bord du col
    const v = 0.3,
      ecart = H * 0.045,
      dx = (defile * v) % ecart;
    c.fillStyle = '#0a0d26';
    for (let i = -1, x = -dx; x < L + ecart; i++, x += ecart) {
      const k = Math.floor((defile * v) / ecart) + i;
      const h = H * (0.03 + 0.025 * Math.abs(Math.sin(k * 12.9898)));
      const b = routeHaut - H * 0.012;
      c.beginPath();
      c.moveTo(x - h * 0.28, b);
      c.lineTo(x, b - h);
      c.lineTo(x + h * 0.28, b);
      c.fill();
    }
  }

  function bordDeRoute(defile: number, t: number) {
    // talus
    c.fillStyle = '#0a0e24';
    c.fillRect(0, routeHaut - H * 0.014, L, H * 0.02);
    // foule et drapeaux, à la vitesse des coureurs du fond
    const v = 0.55,
      ecart = Math.max(16, unite * 0.32),
      dx = (defile * v) % ecart,
      sol = routeHaut - H * 0.004;
    for (let i = -1, x = -dx; x < L + ecart; i++, x += ecart) {
      const k = Math.floor((defile * v) / ecart) + i;
      const r = Math.abs(Math.sin(k * 78.233) * 43758.5453) % 1;
      if (r < 0.35) continue; // trous dans la foule
      const h = unite * (0.42 + 0.12 * r);
      c.fillStyle = r > 0.8 ? '#1b1f3e' : '#12152e';
      c.beginPath();
      c.ellipse(x, sol - h * 0.55, h * 0.13, h * 0.45, 0, 0, 6.283);
      c.fill();
      c.beginPath();
      c.arc(x, sol - h * 1.05, h * 0.1, 0, 6.283);
      c.fill();
      if (r > 0.72) {
        // un bras levé qui agite un drapeau
        const coul = DRAPEAUX[Math.abs(k) % DRAPEAUX.length];
        const bx = x + h * 0.1,
          by = sol - h * 0.9,
          hx = bx + h * 0.18,
          hy = by - h * 0.55;
        c.strokeStyle = '#12152e';
        c.lineWidth = Math.max(1.5, h * 0.06);
        c.beginPath();
        c.moveTo(bx, by);
        c.lineTo(hx, hy);
        c.stroke();
        const ond = Math.sin(t * 7 + k) * h * 0.06;
        c.fillStyle = rgb(mix(coul, BRUME, 0.25));
        c.beginPath();
        c.moveTo(hx, hy);
        c.quadraticCurveTo(hx + h * 0.2, hy - h * 0.05 + ond, hx + h * 0.42, hy + ond * 0.6);
        c.lineTo(hx + h * 0.42, hy + h * 0.26 + ond * 0.6);
        c.quadraticCurveTo(hx + h * 0.2, hy + h * 0.2 + ond, hx, hy + h * 0.28);
        c.closePath();
        c.fill();
      }
    }
    // barrières
    c.fillStyle = 'rgba(200,210,235,0.16)';
    c.fillRect(0, routeHaut - H * 0.012, L, Math.max(1, H * 0.0025));
    c.fillRect(0, routeHaut - H * 0.004, L, Math.max(1, H * 0.002));
  }

  function route(defile: number) {
    const g = c.createLinearGradient(0, routeHaut, 0, routeBas);
    g.addColorStop(0, '#2a2640');
    g.addColorStop(0.3, '#1a1b2e');
    g.addColorStop(1, '#0b0d18');
    c.fillStyle = g;
    c.fillRect(0, routeHaut, L, H - routeHaut);
    // reflet du couchant sur l'asphalte
    const reflet = c.createRadialGradient(L * 0.36, routeHaut, 0, L * 0.36, routeHaut, H * 0.4);
    reflet.addColorStop(0, 'rgba(255,122,51,0.22)');
    reflet.addColorStop(1, 'rgba(255,122,51,0)');
    c.fillStyle = reflet;
    c.fillRect(0, routeHaut, L, H - routeHaut);
    // ligne de rive
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.fillRect(0, routeHaut + H * 0.012, L, Math.max(1, H * 0.003));
    // ligne médiane, en tirets, à mi-profondeur
    const v = 0.8,
      long = unite * 1.4,
      dx = (defile * v) % (long * 2),
      y = routeHaut + (routeBas - routeHaut) * 0.46;
    c.fillStyle = 'rgba(255,255,255,0.22)';
    for (let x = -dx; x < L; x += long * 2) c.fillRect(x, y, long, Math.max(1.5, H * 0.004));
    // inscriptions peintes sur la chaussée, au premier plan
    const ecart = L * 1.15 + 400,
      v2 = 1.05,
      base = (defile * v2) % ecart;
    const mots = ['ALLEZ !', 'REMCO'];
    const tour = Math.floor((defile * v2) / ecart);
    c.save();
    c.font = `900 ${Math.round(unite * 0.95)}px system-ui,-apple-system,"Segoe UI",sans-serif`;
    c.textBaseline = 'middle';
    c.fillStyle = 'rgba(255,255,255,0.08)';
    for (let k = 0; k < 2; k++) {
      const x = L - base + k * ecart;
      const mot = mots[Math.abs(tour - k) % 2];
      c.save();
      c.translate(x, routeHaut + (routeBas - routeHaut) * 0.8);
      c.scale(1, 0.32);
      c.fillText(mot, 0, 0);
      c.restore();
    }
    c.restore();
  }

  /* ---------- un coureur ---------- */
  function coureur(k: Coureur, sx: number, sol: number, s: number, t: number) {
    const u = unite * s;
    const brume = (1 - k.prof) * 0.62;
    const col = (q: RGB, sombre = 0, a = 1) => rgb(mix(mix(q, NOIR, sombre), BRUME, brume), a);
    const Q = (p: P): P => [sx + p[0] * u, sol - p[1] * u];
    const trait = (pts: P[], w: number, q: RGB, sombre = 0) => {
      c.strokeStyle = col(q, sombre);
      c.lineWidth = Math.max(0.8, w * u);
      c.beginPath();
      pts.forEach((p, i) => {
        const [x, y] = Q(p);
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      });
      c.stroke();
    };
    const pedale = t * 6.283 * k.cadence + k.phase;
    const roueA = -(t * 7.5 + k.phase);
    const rebond = Math.sin(pedale * 2) * 0.006;
    const ep: P = [EPAULE[0], EPAULE[1] + rebond];
    const hc: P = [HANCHE[0], HANCHE[1] + rebond * 0.5];

    // ombre portée
    c.fillStyle = `rgba(0,0,0,${0.35 * (0.4 + k.prof * 0.6)})`;
    c.beginPath();
    c.ellipse(sx, sol + u * 0.01, u * 0.78, u * 0.06, 0, 0, 6.283);
    c.fill();

    c.lineCap = 'round';
    c.lineJoin = 'round';

    // jambe et bras du côté opposé, plus sombres
    jambe(pedale + Math.PI, 0.45);
    bras(0.45);

    // roues
    for (const cx of [-0.5, 0.5]) {
      const [x, y] = Q([cx, R]);
      c.fillStyle = col(NOIR, 0, 0.25);
      c.beginPath();
      c.arc(x, y, (R - 0.06) * u, 0, 6.283);
      c.fill();
      c.strokeStyle = col(ACIER, 0.2);
      c.lineWidth = Math.max(0.5, 0.006 * u);
      c.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = roueA + (i / 16) * 6.283;
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(a) * (R - 0.07) * u, y + Math.sin(a) * (R - 0.07) * u);
      }
      c.stroke();
      // jante haute en carbone, avec un liseré de couleur
      c.strokeStyle = col([40, 44, 56]);
      c.lineWidth = Math.max(1, 0.06 * u);
      c.beginPath();
      c.arc(x, y, (R - 0.045) * u, 0, 6.283);
      c.stroke();
      c.strokeStyle = col(k.cadre === BLANC ? ORANGE : k.cadre);
      c.lineWidth = Math.max(0.6, 0.008 * u);
      c.beginPath();
      c.arc(x, y, (R - 0.05) * u, roueA, roueA + 4.2);
      c.stroke();
      // pneu
      c.strokeStyle = col(NOIR);
      c.lineWidth = Math.max(1, 0.028 * u);
      c.beginPath();
      c.arc(x, y, (R - 0.008) * u, 0, 6.283);
      c.stroke();
      // moyeu
      c.fillStyle = col(ACIER);
      c.beginPath();
      c.arc(x, y, 0.025 * u, 0, 6.283);
      c.fill();
    }

    // transmission
    trait([[0, 0.37], [-0.5, R + 0.04]], 0.008, ACIER, 0.3);
    trait([[0, 0.17], [-0.5, R - 0.04]], 0.008, ACIER, 0.3);
    {
      const [x, y] = Q(BB);
      c.strokeStyle = col(ACIER, 0.1);
      c.lineWidth = Math.max(1, 0.018 * u);
      c.beginPath();
      c.arc(x, y, 0.1 * u, 0, 6.283);
      c.stroke();
    }

    // cadre
    const selle: P = [-0.15, 0.79],
      hautDir: P = [0.4, 0.8],
      basDir: P = [0.43, 0.65];
    trait([[-0.5, R], BB], 0.024, k.cadre); // base
    trait([[-0.5, R], [-0.13, 0.75]], 0.02, k.cadre); // hauban
    trait([BB, basDir], 0.05, k.cadre); // tube oblique
    trait([BB, selle], 0.04, k.cadre); // tube de selle
    trait([selle, hautDir], 0.034, k.cadre); // tube horizontal
    trait([basDir, hautDir], 0.046, NOIR); // douille
    trait([[0.435, 0.64], [0.475, 0.48], [0.5, R]], 0.028, k.cadre); // fourche
    // reflet sur le tube oblique
    c.strokeStyle = 'rgba(255,255,255,' + (0.28 * (1 - brume)).toFixed(2) + ')';
    c.lineWidth = Math.max(0.5, 0.012 * u);
    c.beginPath();
    c.moveTo(...Q([0.06, 0.34]));
    c.lineTo(...Q([0.38, 0.63]));
    c.stroke();
    // selle, potence, cintre
    trait([selle, [-0.18, 0.93]], 0.024, NOIR);
    trait([[-0.3, 0.955], [-0.06, 0.95]], 0.045, NOIR);
    trait([hautDir, [0.52, 0.84]], 0.035, NOIR);
    trait([[0.52, 0.84], [0.6, 0.845], [0.64, 0.78], [0.62, 0.7], [0.56, 0.68]], 0.026, NOIR);
    trait([[0.6, 0.845], [0.61, 0.89]], 0.03, NOIR); // cocotte

    // buste
    c.save();
    c.beginPath();
    const buste: P[] = [
      [hc[0] - 0.08, hc[1] - 0.07],
      [hc[0] - 0.06, hc[1] + 0.1],
    ];
    c.moveTo(...Q(buste[0]));
    c.lineTo(...Q(buste[1]));
    c.quadraticCurveTo(...Q([0.05, 1.31 + rebond]), ...Q([ep[0] + 0.02, ep[1] + 0.09]));
    c.quadraticCurveTo(...Q([ep[0] + 0.12, ep[1] + 0.04]), ...Q([ep[0] + 0.07, ep[1] - 0.08]));
    c.quadraticCurveTo(...Q([0.15, 1.02 + rebond]), ...Q([hc[0] + 0.12, hc[1] - 0.06]));
    c.closePath();
    c.fillStyle = col(k.maillot);
    c.fill();
    c.clip();
    if (k.motif === 'pois') {
      c.fillStyle = col(k.deco);
      for (let i = -3; i <= 7; i++)
        for (let j = 0; j < 5; j++) {
          const [x, y] = Q([-0.25 + i * 0.075 + (j % 2) * 0.037, 0.88 + j * 0.09]);
          c.beginPath();
          c.arc(x, y, 0.02 * u, 0, 6.283);
          c.fill();
        }
    } else if (k.motif === 'bande') {
      c.strokeStyle = col(k.deco);
      c.lineWidth = 0.05 * u;
      c.beginPath();
      c.moveTo(...Q([-0.3, 0.92]));
      c.lineTo(...Q([0.5, 1.32]));
      c.stroke();
    } else if (k.motif === 'epaules') {
      c.fillStyle = col(k.deco);
      c.beginPath();
      c.arc(...Q([ep[0] + 0.02, ep[1]]), 0.17 * u, 0, 6.283);
      c.fill();
    }
    // ombre sous le buste
    const ombre = c.createLinearGradient(0, Q([0, 1.3])[1], 0, Q([0, 0.95])[1]);
    ombre.addColorStop(0, 'rgba(255,255,255,0.12)');
    ombre.addColorStop(1, 'rgba(0,0,0,0.3)');
    c.fillStyle = ombre;
    c.fillRect(Q([-0.4, 0])[0], Q([0, 1.4])[1], 0.9 * u, 0.55 * u);
    // dossard
    c.fillStyle = col(BLANC);
    c.save();
    c.translate(...Q([-0.12, 1.1 + rebond]));
    c.rotate(-0.35);
    c.fillRect(-0.06 * u, -0.045 * u, 0.12 * u, 0.09 * u);
    if (u > 70) {
      c.fillStyle = col(NOIR);
      c.font = `700 ${Math.round(0.06 * u)}px system-ui,sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(k.dossard), 0, 0.004 * u);
    }
    c.restore();
    c.restore();
    // cuissard
    trait([[hc[0] - 0.05, hc[1] - 0.02], [hc[0] + 0.05, hc[1] - 0.04]], 0.16, NOIR);

    // tête : cou, visage, casque profilé, lunettes
    trait([ep, [ep[0] + 0.07, ep[1] + 0.07]], 0.08, k.peau, 0.1);
    const tete: P = [ep[0] + 0.13, ep[1] + 0.12];
    {
      const [x, y] = Q(tete);
      c.fillStyle = col(k.peau);
      c.beginPath();
      c.ellipse(x, y, 0.085 * u, 0.095 * u, 0.2, 0, 6.283);
      c.fill();
      c.fillStyle = col(k.casque);
      c.beginPath();
      c.ellipse(x - 0.02 * u, y - 0.04 * u, 0.13 * u, 0.075 * u, -0.25, Math.PI, 2 * Math.PI);
      c.lineTo(x - 0.16 * u, y - 0.0 * u);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,' + (0.35 * (1 - brume)).toFixed(2) + ')';
      c.beginPath();
      c.ellipse(x - 0.03 * u, y - 0.075 * u, 0.07 * u, 0.018 * u, -0.25, 0, 6.283);
      c.fill();
      c.strokeStyle = col([20, 22, 30]);
      c.lineWidth = Math.max(1, 0.03 * u);
      c.beginPath();
      c.moveTo(x + 0.02 * u, y - 0.005 * u);
      c.lineTo(x + 0.09 * u, y + 0.005 * u);
      c.stroke();
      c.strokeStyle = 'rgba(255,150,80,' + (0.7 * (1 - brume)).toFixed(2) + ')';
      c.lineWidth = Math.max(0.5, 0.01 * u);
      c.stroke();
    }

    // jambe et bras du côté visible
    jambe(pedale, 0);
    bras(0);

    function jambe(a: number, sombre: number) {
      const pied: P = [BB[0] + MANIVELLE * Math.cos(a), BB[1] + MANIVELLE * Math.sin(a)];
      const cheville: P = [pied[0] - 0.035, pied[1] + 0.055];
      const genou = articulation(hc, cheville, CUISSE, TIBIA, true);
      // manivelle et pédale
      trait([BB, pied], 0.026, NOIR, sombre * 0.5);
      // cuisse (cuissard puis peau), tibia, chaussette, chaussure
      const mi: P = [hc[0] + (genou[0] - hc[0]) * 0.62, hc[1] + (genou[1] - hc[1]) * 0.62];
      trait([genou, cheville], 0.085, k.peau, sombre);
      trait([mi, genou], 0.11, k.peau, sombre);
      trait([hc, mi], 0.14, NOIR, sombre * 0.5);
      trait([cheville, [cheville[0] + 0.01, cheville[1] + 0.05]], 0.07, BLANC, sombre);
      trait([[cheville[0] - 0.03, cheville[1] - 0.02], [pied[0] + 0.09, pied[1] - 0.005]], 0.06, k.casque === BLANC ? NOIR : BLANC, sombre + 0.15);
    }
    function bras(sombre: number) {
      const coude = articulation(ep, MAIN, BRAS, AVANT_BRAS, false);
      const manche: P = [ep[0] + (coude[0] - ep[0]) * 0.55, ep[1] + (coude[1] - ep[1]) * 0.55];
      trait([ep, manche], 0.1, k.maillot, sombre);
      trait([manche, coude, MAIN], 0.07, k.peau, sombre);
      trait([MAIN, [MAIN[0] + 0.02, MAIN[1] - 0.005]], 0.075, NOIR, sombre);
    }
  }

  /* ---------- traînées de vitesse ---------- */
  const trainees = Array.from({ length: 26 }, () => [alea(), 0.62 + alea() * 0.36, 0.3 + alea() * 0.7]);
  function vitesse(t: number) {
    for (const [tx, ty, tv] of trainees) {
      const x = L - ((tx * L * 1.4 + t * L * 0.9 * tv) % (L * 1.4)) + L * 0.2;
      const y = ty * H;
      const long = L * 0.08 * tv;
      const g = c.createLinearGradient(x, y, x + long, y);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(1, `rgba(255,220,190,${0.1 * tv})`);
      c.fillStyle = g;
      c.fillRect(x, y, long, 1);
    }
  }

  /* ---------- image complète ---------- */
  const VITESSE = 2.4; // mètres par seconde « à l'écran », au premier plan
  function dessiner(t: number) {
    if (!L || !H) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const defile = t * VITESSE * unite;
    ciel(t);
    montagnes(defile);
    bordDeRoute(defile, t);
    route(defile);

    const ordre = coureurs.slice().sort((a, b) => a.prof - b.prof);
    for (const k of ordre) {
      const s = 0.5 + k.prof * 0.62;
      const sol = routeHaut + (routeBas - routeHaut) * (0.18 + k.prof * 0.7);
      const tour = 1.5; // la piste fait 1,5 largeur d'écran : les coureurs ressortent d'un côté et reviennent de l'autre
      let x = (k.x + k.derive * t + 0.02 * Math.sin(t * 0.3 + k.phase)) % tour;
      if (x < 0) x += tour;
      const sx = (x - 0.25) * L;
      if (sx < -unite * 2 || sx > L + unite * 2) continue;
      coureur(k, sx, sol, s, t);
    }
    if (!calme) vitesse(t);

    // vignette
    const v = c.createRadialGradient(L * 0.45, H * 0.55, Math.min(L, H) * 0.3, L * 0.5, H * 0.5, Math.max(L, H) * 0.85);
    v.addColorStop(0, 'rgba(2,6,20,0)');
    v.addColorStop(1, 'rgba(2,6,20,0.6)');
    c.fillStyle = v;
    c.fillRect(0, 0, L, H);
  }

  taille();
  window.addEventListener('resize', () => {
    taille();
    if (calme) dessiner(4);
  });
  if (calme) {
    dessiner(4);
    return;
  }
  let avant = performance.now(),
    temps = 4;
  function boucle(maintenant: number) {
    temps += Math.min(0.05, (maintenant - avant) / 1000);
    avant = maintenant;
    if (!document.hidden) dessiner(temps);
    requestAnimationFrame(boucle);
  }
  requestAnimationFrame(boucle);
}
