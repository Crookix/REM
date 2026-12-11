import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from './components/Icon';
import { ROLES } from './domain/demo';
import {
  camp,
  canSee,

  EMP,
  ENTITE,
  inScope,
  resetDemo,
  restoreUndo,
  S,
  scopeMeasures,
  scopeTeams,
  setUser,
  STATUTS,
  switchCamp,
  TEAM,
  user,
  USERS,
} from './state/model';
import { closeModal, emit, NAV, notify, ui, useApp, type View } from './state/ui';
import { Admin } from './views/Admin';
import { Arbitrage } from './views/Arbitrage';
import { Assistant } from './views/Assistant';
import { Bilan } from './views/Bilan';
import { Enveloppes } from './views/Enveloppes';
import { Fiche } from './views/Fiche';
import { Orga } from './views/Orga';
import { Saisie } from './views/Saisie';

const VIEWS: Record<View, () => React.ReactNode> = {
  saisie: Saisie,
  enveloppes: Enveloppes,
  arbitrage: Arbitrage,
  bilan: Bilan,
  orga: Orga,
  admin: Admin,
};

/* ---------- navigation par ancre (#saisie, #fiche-H40218…) ---------- */

let lastFocus: Element | null = null;

function route() {
  const h = location.hash.slice(1);
  if (h.startsWith('fiche-') && EMP[h.slice(6)]) {
    if (!canSee(h.slice(6))) {
      history.replaceState(null, '', '#' + ui.base);
      notify('Ce salarié n’est pas dans votre périmètre.');
      return;
    }
    lastFocus = lastFocus || document.activeElement;
    ui.drawer = 'fiche';
    ui.ficheN = h.slice(6);
    emit();
    return;
  }
  const nb = (NAV.some((n) => n[0] === h) ? h : 'saisie') as View;
  const changed = nb !== ui.base;
  ui.base = nb;
  if (ui.drawer === 'fiche') ui.drawer = null;
  emit();
  if (changed) setTimeout(() => document.getElementById('main')?.focus({ preventScroll: true }), 0);
}

export function closeDrawer() {
  if (ui.drawer === 'fiche' && location.hash.startsWith('#fiche-')) history.replaceState(null, '', '#' + ui.base);
  ui.drawer = null;
  emit();
  const lf = lastFocus as HTMLElement | null;
  if (lf && document.contains(lf)) lf.focus();
  lastFocus = null;
}

function openAssistant() {
  lastFocus = document.activeElement;
  ui.drawer = 'assist';
  emit();
}

/* ---------- cadre ---------- */

function Rail() {
  const pend = scopeMeasures().filter((m) => m.st === 'transmise').length,
    u = user();
  return (
    <aside className="rail" aria-label="Navigation principale">
      <div className="brand">
        <b>REM</b>
        <span>{camp().nom}</span>
      </div>
      <nav className="nav">
        {NAV.map(([id, l]) => (
          <a key={id} href={'#' + id} aria-current={ui.base === id ? 'page' : undefined}>
            <Icon n={id} s={18} />
            <span>{l}</span>
            {id === 'arbitrage' && pend > 0 && ['rh', 'dir'].includes(u.role) && (
              <span className="badge" aria-label={`${pend} à traiter`}>
                {pend}
              </span>
            )}
          </a>
        ))}
      </nav>
      <div className="foot">
        <p style={{ margin: '0 0 4px' }}>Prototype avec données fictives. Vos modifications restent dans ce navigateur.</p>
        <button
          className="linkbtn"
          onClick={() => {
            resetDemo();
            ui.chat = [];
            if (ui.drawer) closeDrawer();
            notify('Démo réinitialisée.');
          }}
        >
          Réinitialiser la démo
        </button>
      </div>
    </aside>
  );
}

function Top() {
  const t = scopeTeams();
  return (
    <div className="top">
      <label className="who" htmlFor="user">
        Vous êtes
        <select
          id="user"
          value={S.user}
          onChange={(e) => {
            setUser(e.target.value);
            ui.F.team = '';
            ui.F.grp = '';
            if (ui.drawer === 'fiche' && ui.ficheN && !inScope(ui.ficheN)) closeDrawer();
            notify(`Vous consultez maintenant en tant que ${user().nom}.`);
          }}
        >
          {USERS.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nom}, {ROLES[u.role]}
              {u.team && TEAM[u.team] ? ' (' + TEAM[u.team].nom + ')' : ''}
            </option>
          ))}
        </select>
      </label>
      <label className="who" htmlFor="camp">
        Campagne
        <select
          id="camp"
          value={S.cur}
          onChange={(e) => {
            switchCamp(e.target.value);
            notify(`Vous consultez ${camp().nom}.`);
          }}
        >
          {S.camps.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom} ({STATUTS[c.statut].toLowerCase()})
            </option>
          ))}
        </select>
      </label>
      <span className="demo">
        {t.length === 1 ? `Périmètre : ${TEAM[t[0]].nom}` : `Périmètre : ${ENTITE}, ${t.length} équipes`}
      </span>
      <span className="sp" />
      <button className="btn" onClick={openAssistant}>
        <Icon n="chat" s={18} />
        Assistant
      </button>
    </div>
  );
}

function Drawer() {
  const on = !!ui.drawer;
  const ref = useRef<HTMLElement>(null);
  const kind = ui.drawer,
    n = ui.ficheN;
  useEffect(() => {
    if (on) setTimeout(() => ref.current?.querySelector<HTMLElement>('.x')?.focus(), 30);
  }, [on, kind, n]);
  return (
    <>
      <div className={'scrim' + (on ? ' on' : '')} onClick={closeDrawer} />
      <aside id="drawer" ref={ref} className={'drawer' + (on ? ' on' : '')} aria-modal="true" role="dialog" aria-labelledby="dtitle">
        {kind === 'fiche' && n ? <Fiche key={n} n={n} onClose={closeDrawer} /> : null}
        {kind === 'assist' ? <Assistant onClose={closeDrawer} /> : null}
      </aside>
    </>
  );
}

function Modal() {
  const o = ui.modal;
  const [v, setV] = useState('');
  const [err, setErr] = useState('');
  const ta = useRef<HTMLTextAreaElement>(null);
  const okBtn = useRef<HTMLButtonElement>(null);
  const prev = useRef<Element | null>(null);
  useEffect(() => {
    if (!o) return;
    prev.current = document.activeElement;
    setV(o.value || '');
    setErr('');
    setTimeout(() => (ta.current || okBtn.current)?.focus(), 20);
    return () => {
      const p = prev.current as HTMLElement | null;
      if (p && document.contains(p)) p.focus();
    };
  }, [o]);
  return (
    <div className={'modal' + (o ? ' on' : '')} role="dialog" aria-modal="true" aria-labelledby="mtitle">
      {o && (
        <div className="mbox">
          <h2 id="mtitle">{o.title}</h2>
          {o.text && <p>{o.text}</p>}
          {!o.noInput && (
            <>
              <label htmlFor="mt">{o.label}</label>
              <textarea
                id="mt"
                ref={ta}
                style={o.value ? { minHeight: 260 } : undefined}
                value={v}
                onChange={(e) => setV(e.target.value)}
              />
            </>
          )}
          <div className="err" role="alert">
            {err}
          </div>
          <div className="mfoot">
            <button className="btn" type="button" onClick={closeModal}>
              Annuler
            </button>
            <button
              className="btn pri"
              type="button"
              ref={okBtn}
              onClick={() => {
                const val = o.noInput ? '' : v.trim();
                if (o.min && val.length < o.min) {
                  setErr(o.err || '');
                  ta.current?.focus();
                  return;
                }
                if (o.onOk(val) !== false && ui.modal === o) closeModal();
              }}
            >
              {o.ok}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Toast() {
  const t = ui.toast;
  useEffect(() => {
    if (!t.on) return;
    const id = t.id;
    const h = setTimeout(() => {
      if (ui.toast.id === id) {
        ui.toast = { ...ui.toast, on: false };
        emit();
      }
    }, 5000);
    return () => clearTimeout(h);
  }, [t.id, t.on]);
  return (
    <div className={'toast' + (t.on ? ' on' : '')} role="status" aria-live="polite">
      <span>{t.msg}</span>
      <button
        type="button"
        style={{ display: t.undo ? undefined : 'none' }}
        onClick={() => {
          if (!restoreUndo()) return;
          notify('Modification annulée.');
        }}
      >
        Annuler
      </button>
    </div>
  );
}

/** Infobulle partagée : tout élément portant data-tip l'affiche au survol. */
function Tip() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tip = ref.current!;
    const over = (ev: MouseEvent) => {
      const d = (ev.target as Element).closest?.('[data-tip]') as HTMLElement | null;
      if (!d) {
        tip.style.display = 'none';
        return;
      }
      tip.textContent = d.dataset.tip || '';
      tip.style.display = 'block';
      const r = d.getBoundingClientRect();
      tip.style.left = Math.min(innerWidth - 270, Math.max(8, r.left)) + 'px';
      tip.style.top = r.top - tip.offsetHeight - 8 + 'px';
    };
    const hide = () => (tip.style.display = 'none');
    document.addEventListener('mouseover', over);
    window.addEventListener('scroll', hide, { passive: true });
    return () => {
      document.removeEventListener('mouseover', over);
      window.removeEventListener('scroll', hide);
    };
  }, []);
  return <div id="tip" ref={ref} role="tooltip" />;
}

export function App() {
  useApp();
  const onKey = useCallback((ev: KeyboardEvent) => {
    if (ev.key !== 'Escape') return;
    if (ui.modal) closeModal();
    else if (ui.drawer) closeDrawer();
  }, []);
  useEffect(() => {
    window.addEventListener('hashchange', route);
    document.addEventListener('keydown', onKey);
    route();
    return () => {
      window.removeEventListener('hashchange', route);
      document.removeEventListener('keydown', onKey);
    };
  }, [onKey]);
  const V = VIEWS[ui.base] || Saisie;
  return (
    <>
      <a className="skip" href="#main" onClick={(e) => (e.preventDefault(), document.getElementById('main')?.focus())}>
        Aller au contenu
      </a>
      <div className="app">
        <Rail />
        <main>
          <div className="sheet">
            <Top />
            <div className="view" id="main" tabIndex={-1}>
              <V />
            </div>
          </div>
        </main>
      </div>
      <Drawer />
      <Modal />
      <Toast />
      <Tip />
    </>
  );
}


