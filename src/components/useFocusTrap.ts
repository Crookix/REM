import { useEffect, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Garde le focus clavier dans une fenêtre (tiroir, modale, recherche) tant qu'elle est ouverte,
 * rend le reste de la page inerte, et rend le focus à l'élément d'origine à la fermeture.
 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean, initial?: string) {
  useEffect(() => {
    if (!active) return;
    const el = ref.current;
    if (!el) return;
    const prev = document.activeElement as HTMLElement | null;
    const app = document.querySelector<HTMLElement>('.app');
    // la modale peut s'ouvrir par-dessus le tiroir : on n'inertise que la page
    const wasInert = app?.inert;
    if (app) app.inert = true;
    const t = window.setTimeout(() => {
      const first = (initial && el.querySelector<HTMLElement>(initial)) || el.querySelector<HTMLElement>(FOCUSABLE);
      first?.focus();
    }, 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const f = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const a = f[0],
        b = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) {
        e.preventDefault();
        b.focus();
      } else if (!e.shiftKey && document.activeElement === b) {
        e.preventDefault();
        a.focus();
      }
    };
    el.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      el.removeEventListener('keydown', onKey);
      if (app) app.inert = !!wasInert;
      if (prev && document.contains(prev)) prev.focus();
    };
  }, [ref, active, initial]);
}
