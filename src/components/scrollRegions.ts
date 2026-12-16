/**
 * Zones de tableau qui défilent (`.scroll`) : quand leur contenu dépasse, elles
 * deviennent atteignables au clavier (Tab, puis flèches) et sont annoncées par
 * leur titre (légende du tableau, sinon titre de la section). Une zone qui tient
 * dans la page ne prend pas de tabulation. Règle axe-core « scrollable-region-focusable ».
 * Classe `ombre-d` tant qu'il reste du contenu à droite (indice de défilement sur téléphone).
 */
const MARK = 'data-sr';

function nom(el: HTMLElement): string {
  const cap = el.querySelector('caption')?.textContent?.trim();
  if (cap) return cap;
  const sec = el.closest('section, .sec, [role=dialog], aside');
  const h = sec?.querySelector('h1, h2, h3')?.textContent?.trim();
  return h ? `${h}, tableau` : 'Tableau';
}

export function majZonesDefilantes(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('.scroll').forEach((el) => {
    const deborde = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
    // ombre au bord droit tant qu'il reste des colonnes à droite
    el.classList.toggle('ombre-d', el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    const gere = el.hasAttribute(MARK);
    if (deborde) {
      if (!gere && el.hasAttribute('tabindex')) return; // réglé à la main ailleurs
      el.setAttribute(MARK, '');
      el.tabIndex = 0;
      el.setAttribute('role', 'region');
      const l = nom(el);
      if (el.getAttribute('aria-label') !== l) el.setAttribute('aria-label', l);
    } else if (gere) {
      el.removeAttribute(MARK);
      el.removeAttribute('tabindex');
      el.removeAttribute('role');
      el.removeAttribute('aria-label');
    }
  });
}

/** Suit les changements de la page et de la fenêtre ; renvoie la fonction d'arrêt. */
export function suivreZonesDefilantes(): () => void {
  let raf = 0;
  const plan = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      majZonesDefilantes();
    });
  };
  const mo = new MutationObserver((ms) => {
    // ignorer nos propres changements d'attributs
    if (ms.every((m) => m.type === 'attributes')) return;
    plan();
  });
  mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  const defile = (ev: Event) => {
    if ((ev.target as HTMLElement)?.classList?.contains('scroll')) plan();
  };
  window.addEventListener('resize', plan);
  document.addEventListener('scroll', defile, { capture: true, passive: true });
  plan();
  return () => {
    mo.disconnect();
    window.removeEventListener('resize', plan);
    document.removeEventListener('scroll', defile, { capture: true });
    cancelAnimationFrame(raf);
  };
}
