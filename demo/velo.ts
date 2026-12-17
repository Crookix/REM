/*
 * Vélo de course en 3D pour la page de mot de passe de la démo (middleware.ts).
 * Rendu maison en canvas 2D : chaque pièce est un segment 3D, projeté en perspective,
 * trié par profondeur et ombré. Pas de bibliothèque ni d'image : le script tient dans la page.
 * La fonction est envoyée telle quelle au navigateur (velo.toString()) : elle ne doit
 * dépendre de rien d'extérieur.
 */
export function velo() {
  const canvas = document.getElementById('velo') as HTMLCanvasElement | null;
  const ctx = canvas && canvas.getContext('2d');
  if (!canvas || !ctx) return;

  type V = [number, number, number];
  type C = [number, number, number];
  interface Seg {
    a: V;
    b: V;
    w: number; // largeur en unités du monde (mètres)
    c: C;
    brillant?: boolean;
  }

  const BLANC: C = [236, 240, 247];
  const ORANGE: C = [255, 98, 26];
  const NOIR: C = [22, 24, 30];
  const CARBONE: C = [42, 46, 58];
  const ACIER: C = [170, 178, 192];
  const R = 0.335; // rayon de roue (700C)


  /** Pièces fixes du cadre. */
  function cadre(): Seg[] {
    const s: Seg[] = [];
    const tube = (a: V, b: V, w: number, c: C = BLANC, brillant = true) => s.push({ a, b, w, c, brillant });
    const BB: V = [0, 0.27, 0];
    const selle: V = [-0.15, 0.79, 0];
    const hautDir: V = [0.4, 0.8, 0];
    const basDir: V = [0.43, 0.65, 0];
    tube(BB, basDir, 0.05); // tube oblique
    tube(selle, hautDir, 0.034); // tube horizontal
    tube(BB, selle, 0.038); // tube de selle
    tube(basDir, hautDir, 0.046, NOIR); // douille de direction
    tube([0.41, 0.76, 0], [0.425, 0.69, 0], 0.048, ORANGE, false); // bague de couleur
    for (const z of [-1, 1]) {
      tube([0, 0.27, 0.035 * z], [-0.5, R, 0.062 * z], 0.022); // bases
      tube([-0.135, 0.74, 0.018 * z], [-0.5, R, 0.062 * z], 0.018); // haubans
      // fourche, légèrement cintrée vers l'avant
      const tete: V = [0.435, 0.63, 0.03 * z];
      const milieu: V = [0.475, 0.48, 0.05 * z];
      tube(tete, milieu, 0.03, ORANGE);
      tube(milieu, [0.5, R, 0.055 * z], 0.024, ORANGE);
    }
    // tige de selle et selle
    tube(selle, [-0.19, 0.94, 0], 0.026, NOIR);
    tube([-0.3, 0.958, 0], [-0.07, 0.95, 0], 0.05, NOIR);
    tube([-0.29, 0.962, 0], [-0.12, 0.957, 0], 0.012, ORANGE, false);
    // potence et cintre
    tube(hautDir, [0.395, 0.83, 0], 0.044, NOIR);
    tube([0.395, 0.825, 0], [0.51, 0.835, 0], 0.03, NOIR);
    tube([0.51, 0.835, -0.21], [0.51, 0.835, 0.21], 0.026, NOIR);
    for (const z of [-1, 1]) {
      const p: V[] = [
        [0.51, 0.835, 0.21 * z],
        [0.585, 0.83, 0.21 * z],
        [0.625, 0.79, 0.21 * z],
        [0.63, 0.72, 0.21 * z],
        [0.6, 0.675, 0.21 * z],
        [0.54, 0.67, 0.21 * z],
      ];
      for (let i = 0; i < p.length - 1; i++) tube(p[i], p[i + 1], 0.026, NOIR, false);
      tube([0.585, 0.83, 0.21 * z], [0.6, 0.875, 0.21 * z], 0.03, NOIR, false); // cocottes
    }
    // moyeux
    tube([-0.5, R, -0.065], [-0.5, R, 0.065], 0.04, ACIER);
    tube([0.5, R, -0.055], [0.5, R, 0.055], 0.04, ACIER);
    return s;
  }

  /** Roue : pneu, jante haute, filet orange et rayons ; a = angle de rotation. */
  function roue(cx: number, a: number, s: Seg[]) {
    const N = 44;
    const pt = (r: number, t: number, z = 0): V => [cx + r * Math.cos(t), R + r * Math.sin(t), z];
    for (let i = 0; i < N; i++) {
      const t0 = (i / N) * Math.PI * 2;
      const t1 = ((i + 1) / N) * Math.PI * 2;
      s.push({ a: pt(R - 0.012, t0), b: pt(R - 0.012, t1), w: 0.028, c: NOIR });
      s.push({ a: pt(R - 0.05, t0), b: pt(R - 0.05, t1), w: 0.05, c: CARBONE });
      s.push({ a: pt(R - 0.05, t0, 0.0001), b: pt(R - 0.05, t1, 0.0001), w: 0.006, c: ORANGE });
    }
    const n = 20;
    for (let i = 0; i < n; i++) {
      const t = a + (i / n) * Math.PI * 2;
      const z = i % 2 ? 0.03 : -0.03;
      s.push({ a: [cx, R, z], b: pt(R - 0.075, t), w: 0.004, c: ACIER });
    }
  }

  /** Pédalier : plateau, manivelles, pédales ; a = angle de pédalage. */
  function pedalier(a: number, s: Seg[]) {
    const N = 32;
    for (let i = 0; i < N; i++) {
      const t0 = (i / N) * Math.PI * 2;
      const t1 = ((i + 1) / N) * Math.PI * 2;
      s.push({ a: [0.105 * Math.cos(t0), 0.27 + 0.105 * Math.sin(t0), 0.075], b: [0.105 * Math.cos(t1), 0.27 + 0.105 * Math.sin(t1), 0.075], w: 0.014, c: ACIER, brillant: true });
    }
    for (const [k, z] of [
      [0, 0.095],
      [Math.PI, -0.095],
    ]) {
      const bout: V = [0.17 * Math.cos(a + k), 0.27 + 0.17 * Math.sin(a + k), z];
      s.push({ a: [0, 0.27, z], b: bout, w: 0.024, c: NOIR, brillant: true });
      s.push({ a: bout, b: [bout[0], bout[1], z + Math.sign(z) * 0.08], w: 0.03, c: ORANGE });
    }
    s.push({ a: [0, 0.27, -0.095], b: [0, 0.27, 0.095], w: 0.03, c: ACIER });
    // chaîne
    s.push({ a: [0, 0.375, 0.07], b: [-0.5, R + 0.045, 0.07], w: 0.007, c: ACIER });
    s.push({ a: [0, 0.165, 0.07], b: [-0.5, R - 0.045, 0.07], w: 0.007, c: ACIER });
  }

  const fixe = cadre();
  const calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lacet = -0.6,
    tangage = 0.2,
    cibleX = 0,
    cibleY = 0,
    sourisX = 0,
    sourisY = 0,
    dpr = 1,
    L = 0,
    H = 0;

  function taille() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas!.getBoundingClientRect();
    L = r.width;
    H = r.height;
    canvas!.width = Math.round(L * dpr);
    canvas!.height = Math.round(H * dpr);
  }

  function dessiner(t: number) {
    if (!L || !H) return;
    const c = ctx!;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, L, H);
    const y0 = lacet + sourisX * 0.55;
    const p0 = tangage + sourisY * 0.12;
    const cy = Math.cos(y0),
      sy = Math.sin(y0),
      cp = Math.cos(p0),
      sp = Math.sin(p0);
    const D = 3.1;
    const f = Math.min(L * 1.3, H * 2.1);
    const ox = L / 2,
      oy = H * 0.56;
    const vue = (p: V): V => {
      const x = p[0],
        y = p[1] - 0.52,
        z = p[2];
      const x1 = x * cy + z * sy;
      const z1 = -x * sy + z * cy;
      const y2 = y * cp - z1 * sp;
      const z2 = y * sp + z1 * cp;
      return [x1, y2, z2];
    };
    const proj = (v: V): [number, number, number] => {
      const k = f / (D + v[2]);
      return [ox + v[0] * k, oy - v[1] * k, k];
    };

    // socle lumineux et ombre portée
    const sol: [number, number][] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const q = proj(vue([Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85]));
      sol.push([q[0], q[1]]);
    }
    const centre = proj(vue([0, 0, 0]));
    const g = c.createRadialGradient(centre[0], centre[1], 0, centre[0], centre[1], f * 0.32);
    g.addColorStop(0, 'rgba(255,98,26,0.22)');
    g.addColorStop(0.6, 'rgba(16,87,200,0.10)');
    g.addColorStop(1, 'rgba(16,87,200,0)');
    c.beginPath();
    sol.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 1.2;
    c.strokeStyle = 'rgba(255,255,255,0.14)';
    c.stroke();
    c.save();
    c.filter = 'blur(10px)';
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const q = proj(vue([Math.cos(a) * 0.72, 0, Math.sin(a) * 0.12]));
      i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]);
    }
    c.fillStyle = 'rgba(0,0,0,0.55)';
    c.fill();
    c.restore();

    // pièces mobiles
    const segs = fixe.slice();
    const tour = t * 2.4;
    roue(-0.5, -tour, segs);
    roue(0.5, -tour, segs);
    pedalier(-tour * 0.55, segs);

    const liste = segs.map((s) => {
      const a = vue(s.a),
        b = vue(s.b);
      return { s, a, b, z: (a[2] + b[2]) / 2 };
    });
    liste.sort((m, n) => n.z - m.z);
    c.lineCap = 'round';
    for (const { s, a, b, z } of liste) {
      const pa = proj(a),
        pb = proj(b);
      const lum = Math.max(0.45, Math.min(1.1, 0.82 - z * 0.75));
      const [r, v, bl] = s.c.map((x) => Math.round(Math.min(255, x * lum)));
      const w = Math.max(0.6, s.w * (pa[2] + pb[2]) * 0.5);
      c.strokeStyle = `rgb(${r},${v},${bl})`;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(pa[0], pa[1]);
      c.lineTo(pb[0], pb[1]);
      c.stroke();
      if (s.brillant && w > 2.5) {
        c.strokeStyle = `rgba(255,255,255,${0.35 * Math.min(1, lum)})`;
        c.lineWidth = w * 0.28;
        c.beginPath();
        c.moveTo(pa[0], pa[1] - w * 0.22);
        c.lineTo(pb[0], pb[1] - w * 0.22);
        c.stroke();
      }
    }
  }

  taille();
  window.addEventListener('resize', () => {
    taille();
    if (calme) dessiner(0);
  });
  if (calme) {
    dessiner(0);
    return;
  }
  window.addEventListener('pointermove', (e) => {
    cibleX = (e.clientX / window.innerWidth) * 2 - 1;
    cibleY = (e.clientY / window.innerHeight) * 2 - 1;
  });
  let avant = performance.now(),
    temps = 0;
  function boucle(maintenant: number) {
    const dt = Math.min(0.05, (maintenant - avant) / 1000);
    avant = maintenant;
    temps += dt;
    lacet += dt * 0.32;
    sourisX += (cibleX - sourisX) * 0.06;
    sourisY += (cibleY - sourisY) * 0.06;
    dessiner(temps);
    requestAnimationFrame(boucle);
  }
  requestAnimationFrame(boucle);
}
