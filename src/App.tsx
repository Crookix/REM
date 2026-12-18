import { ScopePicker } from './components/ScopePicker';
import { selectPath, selectedPath } from './state/model';
import { ReviewFlow } from './components/ReviewFlow';
import { scopeTeams } from './state/model';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { closeDrawer, AccountBar, Side } from './components/Shell';
import { openSearch, Search } from './components/Search';
import { useFocusTrap } from './components/useFocusTrap';
import { isDum } from './state/model';
import { canSee, EMP, restoreUndo, S, user } from './state/model';
import { closeModal, emit, menuEpingle, notify, tabOfSlug, ui, useApp, VIEWS, type View } from './state/ui';
import { suivreZonesDefilantes } from './components/scrollRegions';
import { Accueil } from './views/Accueil';
import { Admin } from './views/Admin';
import { Aide } from './views/Aide';
import { Annonces } from './views/Annonces';
import { Bilan } from './views/Bilan';
import { Enveloppes } from './views/Enveloppes';
import { Fiche } from './views/Fiche';
import { Orga } from './views/Orga';
import { Saisie } from './views/Saisie';

const PAGES: Record<View, () => React.ReactNode> = {
  accueil: Accueil,
  saisie: Saisie,
  annonces: Annonces,
  enveloppes: Enveloppes,
  bilan: Bilan,
  orga: Orga,
  admin: Admin,
};

/* ---------- navigation par ancre (#accueil, #fiche-H40218…) ---------- */

function route() {
  let h = location.hash.slice(1);
  if (h === 'validation') h = 'saisie';
  if (h.startsWith('fiche-') && EMP[h.slice(6)]) {
    if (!canSee(h.slice(6))) {
      history.replaceState(null, '', '#' + ui.base);
      notify('Ce salarié n’est pas dans votre périmètre.');
      return;
    }
    ui.drawer = 'fiche';
    ui.ficheN = h.slice(6);
    emit();
    return;
  }
  const [vue, rub] = h.split('/');
  const nb = (VIEWS.includes(vue as View) ? vue : 'accueil') as View;
  const at0 = ui.AT;
  if (nb === 'admin') ui.AT = (rub && tabOfSlug(rub)) || 'campagne';
  const changed = nb !== ui.base || (nb === 'admin' && ui.AT !== at0);
  if (nb === 'admin' || (nb === 'accueil' && changed)) {
    selectPath([]);
    ui.F.team = ui.F.grp = ui.AT2 = ui.OF.t = '';
  }
  ui.base = nb;
  ui.nav = false;
  ui.sel.clear();
  if (ui.drawer === 'fiche') ui.drawer = null;
  emit();
  if (changed) {
    window.scrollTo(0, 0);
    setTimeout(() => document.getElementById('main')?.focus({ preventScroll: true }), 0);
  }
}

function Drawer() {
  const ref = useRef<HTMLElement>(null);
  const kind = ui.drawer,
    n = ui.ficheN;
  useFocusTrap(ref, !!kind, '#dtitle');
  if (!kind) return null;
  return (
    <>
      <div className="scrim" onClick={closeDrawer} />
      <aside
        id="drawer"
        ref={ref}
        className={'drawer' + (kind === 'aide' ? ' narrow' : '')}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dtitle"
      >
        {kind === 'fiche' && n ? <Fiche n={n} onClose={closeDrawer} /> : null}
        {kind === 'aide' ? <Aide onClose={closeDrawer} /> : null}
      </aside>
    </>
  );
}

function ModalBox() {
  const o = ui.modal!;
  const [accepted, setAccepted] = useState(false);
  const [v, setV] = useState(o.value || '');
  const [err, setErr] = useState('');
  const [choice, setChoice] = useState('');
  const ta = useRef<HTMLTextAreaElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useFocusTrap(box, true, o.acknowledgement ? 'input[type="checkbox"]' : o.noInput ? '.btn.pri'  : 'textarea');
  const ok = () => {
    if (o.acknowledgement && !accepted) return;
    const val = o.noInput ? '' : v.trim();
    if (o.min && val.length < o.min && !choice) {
      setErr(o.err || '');
      ta.current?.focus();
      return;
    }
    if (o.onOk(val, choice || undefined) !== false && ui.modal === o) closeModal();
  };
  return (
    <div className="modal" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
      <div className="mbox" ref={box} role="dialog" aria-modal="true" aria-labelledby="mtitle" aria-describedby={o.text || o.items?.length ? 'mtext' : undefined}>
        <h2 id="mtitle">{o.title}</h2>
        {(o.text || !!o.items?.length) && (
          <div id="mtext">
            {o.text && <p>{o.text}</p>}
            {!!o.items?.length && (
              <ul className="mlist">
                {o.items.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {!!o.choices?.length && (
          <label className="field" htmlFor="mchoice" style={{ marginBottom: 10 }}>
            {o.choiceLabel}
            <select id="mchoice" value={choice} onChange={(e) => setChoice(e.target.value)}>
              <option value="">Choisir…</option>
              {o.choices.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        )}
        {!o.noInput && (
          <>
            <label htmlFor="mt">{o.label}</label>
            <textarea
              id="mt"
              ref={ta}
              style={o.tall || (o.value && o.value.length > 200) ? { minHeight: 280 } : undefined}
              value={v}
              aria-invalid={!!err}
              aria-describedby={err ? 'merr' : undefined}
              onChange={(e) => setV(e.target.value)}
            />
          </>
        )}
        {o.acknowledgement && (
          <label className="acknowledgement">
            <input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />
            {o.acknowledgement}
          </label>
        )}
        <div className="err" id="merr" role="alert">
          {err}
        </div>
        <div className="mfoot">
          <button className="btn" type="button" onClick={closeModal}>
            Annuler
          </button>
          <button className="btn pri" type="button" disabled={!!o.acknowledgement && !accepted} onClick={ok}>
            {o.ok}
          </button>
        </div>
      </div>
    </div>
  );
}
function Modal() {
  return ui.modal ? <ModalBox key={ui.modal.title + (ui.modal.text || '')} /> : null;
}

function Toast() {
  const t = ui.toast;
  const hold = useRef(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!t.on) return;
    const id = t.id;
    // plus de temps quand on peut annuler ; le minuteur s'arrête au survol et au focus
    const h = setTimeout(
      () => {
        if (hold.current) return setTick((x) => x + 1);
        if (ui.toast.id === id) {
          ui.toast = { ...ui.toast, on: false };
          emit();
        }
      },
      t.undo ? 8000 : 5000,
    );
    return () => clearTimeout(h);
  }, [t.id, t.on, t.undo, tick]);
  return (
    <div
      className={'toast' + (t.on ? ' on' : '') + (ui.drawer === 'fiche' ? ' up' : '')}
      role="status"
      aria-live="polite"
      onMouseEnter={() => (hold.current = true)}
      onMouseLeave={() => (hold.current = false)}
      onFocus={() => (hold.current = true)}
      onBlur={() => (hold.current = false)}
    >
      <span>{t.msg}</span>
      {t.undo && t.on && (
        <button
          type="button"
          onClick={() => {
            if (!restoreUndo()) return;
            ui.sel.clear();
            notify('Modification annulée.');
          }}
        >
          Annuler
        </button>
      )}
    </div>
  );
}

/** Infobulle partagée : tout élément portant data-tip l'affiche au survol et au focus. */
function Tip() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tip = ref.current!;
    const show = (d: HTMLElement | null) => {
      if (!d) {
        tip.style.display = 'none';
        return;
      }
      tip.textContent = d.dataset.tip || '';
      tip.style.display = 'block';
      const r = d.getBoundingClientRect();
      tip.style.left = Math.min(innerWidth - 290, Math.max(8, r.left)) + 'px';
      const top = r.top - tip.offsetHeight - 8;
      tip.style.top = (top < 8 ? r.bottom + 8 : top) + 'px';
    };
    const over = (ev: Event) => show((ev.target as Element).closest?.('[data-tip]') as HTMLElement | null);
    const hide = () => (tip.style.display = 'none');
    const key = (e: KeyboardEvent) => e.key === 'Escape' && hide();
    document.addEventListener('mouseover', over);
    document.addEventListener('focusin', over);
    document.addEventListener('keydown', key);
    window.addEventListener('scroll', hide, { passive: true });
    return () => {
      document.removeEventListener('mouseover', over);
      document.removeEventListener('focusin', over);
      document.removeEventListener('keydown', key);
      window.removeEventListener('scroll', hide);
    };
  }, []);
  return <div id="tip" ref={ref} aria-hidden="true" />;
}

export function App() {
  useApp();
  useEffect(() => suivreZonesDefilantes(), []);
  useEffect(() => {
    ui.pin = menuEpingle();
    emit();
  }, []);
  // un changement de périmètre recrée la vue : on reste à la même hauteur de page
  useLayoutEffect(() => {
    if (ui.keepY == null) return;
    window.scrollTo(0, ui.keepY);
    ui.keepY = null;
  });
  const onKey = useCallback((ev: KeyboardEvent) => {
    const tg = ev.target as HTMLElement;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName) || tg.isContentEditable;
    if ((ev.key === 'k' && (ev.ctrlKey || ev.metaKey)) || (ev.key === '/' && !typing && !ui.modal)) {
      ev.preventDefault();
      if (!ui.pal) openSearch();
      return;
    }
    if (ev.key !== 'Escape') return;
    if (ui.pal) {
      ui.pal = false;
      emit();
    } else if (ui.modal) closeModal();
    else if (ui.drawer) closeDrawer();
    else if (ui.nav) {
      ui.nav = false;
      emit();
    }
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
  const V = PAGES[ui.base] || Accueil;
  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Aller au contenu
      </a>
      <div className={'app' + (ui.pin ? ' pin' : '')}>
        <Side />
        <main>
          <AccountBar />
          <div className="sheet">
            <div className="view" id="main" tabIndex={-1}>
              <ScopePicker />
              <ReviewFlow />
              {!scopeTeams().length && (isDum(user()) || user().role === 'mdm')
                ? <div className="empty"><b>Aucune équipe rattachée</b><p>La DRH peut affecter votre périmètre dans les paramètres de la campagne.</p></div>
                : <V key={S.user + S.cur + JSON.stringify(selectedPath())} />}
            </div>
          </div>
        </main>
      </div>
      <Drawer />
      <Modal />
      {ui.pal && <Search />}
      <Toast />
      <Tip />
    </>
  );
}
