import { useEffect, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

type Trap = { el: HTMLElement; prev: HTMLElement | null; initial?: string };
const traps: Trap[] = [];
let page: HTMLElement | null = null;
let pageWasInert = false;

function syncTraps() {
  if (page) page.inert = traps.length > 0 || pageWasInert;
  traps.forEach((trap, i) => { trap.el.inert = i !== traps.length - 1; });
  if (!traps.length) page = null;
}

function first(trap: Trap) {
  return (trap.initial && trap.el.querySelector<HTMLElement>(trap.initial)) ||
    [...trap.el.querySelectorAll<HTMLElement>(FOCUSABLE)].find((x) => x.offsetParent !== null);
}

/**
 * Seule la fenêtre supérieure est interactive. Le verrou de la page appartient
 * à la pile entière : une fermeture simultanée ne peut pas restaurer un ancien verrou.
 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean, initial?: string) {
  useEffect(() => {
    if (!active || !ref.current) return;
    const el = ref.current;
    const trap: Trap = { el, prev: document.activeElement as HTMLElement | null, initial };
    if (!traps.length) {
      page = document.querySelector<HTMLElement>('.app');
      pageWasInert = !!page?.inert;
    }
    traps.push(trap);
    syncTraps();
    const t = window.setTimeout(() => {
      if (traps.at(-1) === trap) first(trap)?.focus();
    }, 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || traps.at(-1) !== trap) return;
      const f = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const a = f[0], b = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === a || !f.includes(document.activeElement as HTMLElement))) {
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
      const wasTop = traps.at(-1) === trap;
      // Si un tiroir disparaît sous une modale, celle-ci hérite de son déclencheur.
      for (const other of traps) {
        if (other !== trap && other.prev && el.contains(other.prev)) other.prev = trap.prev;
      }
      const i = traps.indexOf(trap);
      if (i !== -1) traps.splice(i, 1);
      el.inert = false;
      syncTraps();
      if (!wasTop) return;
      queueMicrotask(() => {
        const top = traps.at(-1);
        if (top) {
          if (trap.prev?.isConnected && top.el.contains(trap.prev)) trap.prev.focus();
          else if (!top.el.contains(document.activeElement)) first(top)?.focus();
        } else if (trap.prev?.isConnected && !trap.prev.closest('[inert]') && trap.prev.offsetParent !== null) {
          trap.prev.focus();
        } else {
          document.getElementById('main')?.focus({ preventScroll: true });
        }
      });
    };
  }, [ref, active, initial]);
}
