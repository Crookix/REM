import { changeScope, ScopePicker } from './components/ScopePicker';
import { selectPath, selectedPath, teamPath } from './state/model';
import { ReviewFlow } from './components/ReviewFlow';
import { scopeTeams, canDecide, dossier, pendingFor, TEAMS } from './state/model';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from './components/Icon';
import { MiniRuler } from './components/Ruler';
import { openSearch, Search } from './components/Search';
import { useFocusTrap } from './components/useFocusTrap';
import { roleLabel, dumOwner, grps, isDum, supervisorId } from './state/model';
import { ini } from './domain/format';
import {
  announced,
  camp,
  canSee,
  EMP,
  inScope,
  liveMeasures,
  myTeams,
  resetDemo,
  restoreUndo,
  rhTodo,
  S,
  scopeEmps,
  scopeMeasures,
  setUser,
  STATUTS,
  switchCamp,
  TEAM,
  user,
  USERS,
} from './state/model';
import { closeModal, emit, navFor, notify, ui, useApp, VIEWS, type View } from './state/ui';
import { connecte, seDeconnecter } from './state/session';
import { Accueil } from './views/Accueil';
import { Admin } from './views/Admin';
import { Aide } from './views/Aide';
import { Annonces } from './views/Annonces';
import { Arbitrage } from './views/Arbitrage';
import { Bilan } from './views/Bilan';
import { Enveloppes } from './views/Enveloppes';
import { Fiche } from './views/Fiche';
import { Orga } from './views/Orga';
import { Saisie } from './views/Saisie';

const PAGES: Record<View, () => React.ReactNode> = {
  accueil: Accueil,
  saisie: Saisie,
  arbitrage: Arbitrage,
  annonces: Annonces,
  enveloppes: Enveloppes,
  bilan: Bilan,
  orga: Orga,
  admin: Admin,
};

/* ---------- navigation par ancre (#accueil, #fiche-H40218…) ---------- */

function route() {
  const h = location.hash.slice(1);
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
  const nb = (VIEWS.includes(h as View) ? h : 'accueil') as View;
  const changed = nb !== ui.base;
  if (nb === 'admin' || (nb === 'accueil' && changed)) {
    selectPath([]);
    ui.F.team = ui.F.grp = ui.AT2 = ui.OF.t = '';
  }
  ui.base = nb;
  ui.sel.clear();
  if (ui.drawer === 'fiche') ui.drawer = null;
  emit();
  if (changed) {
    window.scrollTo(0, 0);
    setTimeout(() => document.getElementById('main')?.focus({ preventScroll: true }), 0);
  }
}

export function closeDrawer() {
  if (ui.drawer === 'fiche' && location.hash.startsWith('#fiche-')) history.replaceState(null, '', '#' + ui.base);
  ui.drawer = null;
  emit();
}

function openHelp() {
  ui.drawer = 'aide';
  emit();
}

/* ---------- badges : ce qui attend la personne ---------- */

function badge(id: View): number {
  const u = user();
  if (id === 'accueil' && camp().statut === 'ouverte')
    return u.role === 'manager' ? myTeams(u).filter(t => dossier(t)?.reason).length
      : TEAMS.filter(t => pendingFor(t.id) === u.id).length;
  if (id === 'arbitrage') {
    const ms = scopeMeasures();
    if (u.role === 'dir') return ms.filter(canDecide).length;
    if (u.role === 'rh' || u.role === 'coord') return ms.filter(rhTodo).length;
    if (u.role === 'manager') return ms.filter((m) => m.st === 'renvoyee' && myTeams(u).includes(EMP[m.nni].team)).length;
  }
  if (id === 'annonces' && u.role === 'manager')
    return scopeEmps().filter(
      (e) => myTeams(u).includes(e.team) && liveMeasures(e.nni).some((m) => m.st === 'validee') && !announced(e.nni),
    ).length;
  return 0;
}
const BADGE_TXT: Partial<Record<View, string>> = {
  accueil: 'dossiers à traiter',
  arbitrage: 'en attente de vous',
  annonces: 'à faire',
};

/* ---------- cadre ---------- */

function CampSelect() {
  return (
    <label className="camp-sel" htmlFor="camp">
      <span>Campagne</span>
      <select
        id="camp"
        value={S.cur}
        onChange={(e) => {
          switchCamp(e.target.value);
          ui.F.team = ui.F.grp = ui.HP = ui.OF.t = ui.AT2 = '';
          if (ui.drawer === 'fiche' && ui.ficheN && !inScope(ui.ficheN)) closeDrawer();
          ui.sel.clear();
          notify(`Vous consultez ${camp().nom}.`);
        }}
      >
        {S.camps.map((x) => (
          <option key={x.id} value={x.id}>
            {x.nom}, {STATUTS[x.statut].toLowerCase()}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Profil : bouton de la barre haute qui ouvre la carte d'identité (et le choix du profil en démonstration). */
function Ident() {
  const u = user();
  const roleTxt = roleLabel(u);
  const groups = grps();
  const box = useRef<HTMLDetailsElement>(null);
  const profiles = ['Directrice','Direction','Sous-direction','Chef de service','Manager','DRH','Coordination'];
  const area = (x:typeof u) => S.imp && isDum(x) ? '' : isDum(x) ? groups.filter(g => dumOwner(g) === x.id).join(', ') :
    x.role === 'mdm' ? [...new Set(TEAMS.filter(t => supervisorId(t.id) === x.id).map(t => t.service || t.grp))].join(', ') :
    x.team && TEAM[x.team] ? teamPath(x.team) : '';
  useEffect(() => {
    const out = (ev: MouseEvent) => {
      const d = box.current;
      if (d?.open && !d.contains(ev.target as Node)) d.open = false;
    };
    const esc = (ev: KeyboardEvent) => {
      const d = box.current;
      if (ev.key === 'Escape' && d?.open) {
        d.open = false;
        d.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('mousedown', out);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', out);
      document.removeEventListener('keydown', esc);
    };
  }, []);
  return (
    <details className="ident" ref={box}>
      <summary aria-label={`${u.nom}, ${roleTxt}. Profil et session`}>
        <span className="av" aria-hidden="true">
          {ini(u.nom)}
        </span>
        <span className="ident-short">
          <b>{u.nom}</b>
          <span>{roleTxt}</span>
        </span>
        <Icon n="chev" s={14} />
      </summary>
      <div className="ident-pop">
        <div className="ident-who">
          <span className="av" aria-hidden="true">
            {ini(u.nom)}
          </span>
          <div>
            <b>{u.nom}</b>
            <span>
              {roleTxt}{u.role === 'dir' ? ' · CODIR' : ''}
              {area(u) && <small className="active-area">{area(u)}</small>}
            </span>
          </div>
        </div>
        {connecte() ? (
          <p>
            Connecté par le SSO de l’entreprise.{' '}
            {S.imp ? `Données importées le ${S.imp.date}, gardées dans ce navigateur.` : 'Données de démonstration.'}{' '}
            <button className="linkbtn" onClick={() => void seDeconnecter()}>
              Se déconnecter
            </button>
          </p>
        ) : (
          <>
            <label className="profile-label" htmlFor="user">
              Profil de démonstration
            </label>
            <select
              id="user"
              value={S.user}
              onChange={(e) => {
                setUser(e.target.value);
                ui.F = {q:'',team:'',grp:'',st:'',al:false,gf:'',anc:''};
                ui.HP = ui.AT2 = ui.OF.t = '';
                ui.AT = isDum(user()) ? 'env' : 'campagne';
                ui.AF = '';
                ui.sel.clear();
                if (ui.drawer === 'fiche' && ui.ficheN && !inScope(ui.ficheN)) closeDrawer();
                notify(`Vous consultez maintenant en tant que ${user().nom}.`);
                if (!navFor(user().role).some((s) => s.items.some((i) => i.id === ui.base))) location.hash = 'accueil';
              }}
            >
              {profiles.map(role => {
                const members=USERS.filter(x => roleLabel(x) === role);
                return members.length > 0 && <optgroup key={role} label={role === 'Direction' ? 'CODIR · Directions' : role === 'Directrice' ? 'CODIR · Directrice' : role}>
                  {members.map(x => <option key={x.id} value={x.id}>{x.nom}{area(x) ? ' · '+area(x) : ''}</option>)}
                </optgroup>;
              })}
            </select>
            <p>
              {S.imp
                ? `Données importées le ${S.imp.date}, gardées dans ce navigateur.`
                : 'Démonstration avec des données fictives, gardées dans ce navigateur.'}{' '}
              {__RECETTE__ ? `Version de recette du ${__RECETTE__.date.split('-').reverse().join('/')} (${__RECETTE__.commit}). ` : ''}
              <button
                className="linkbtn"
                onClick={() => {
                  resetDemo();
                  ui.sel.clear();
                  if (ui.drawer) closeDrawer();
                  notify('Démonstration remise à zéro.');
                }}
              >
                Réinitialiser
              </button>
            </p>
          </>
        )}
      </div>
    </details>
  );
}

/** Barre haute (façon Panorama) : marque, navigation, recherche, aide et profil. */
function Bar() {
  const u = user();
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  return (
    <header className="topbar">
      <div className="bar-in">
        <a className="brand" href="#accueil" onClick={() => changeScope([])} aria-label="REM, accueil">
          <span className="logo" aria-hidden="true">EDF</span>
          <span className="brand-name">
            <b>REM</b>
            <span>Suivi de la reconnaissance</span>
          </span>
        </a>
        <nav className="nav" aria-label="Navigation principale">
          {navFor(u.role).map((s, k) => (
            <div className="nav-sec" key={s.l} role="group" aria-label={s.l}>
              {k > 0 && <span className="nav-sep" aria-hidden="true" />}
              {s.items.map(({ id, l }) => {
                const b = badge(id);
                return (
                  <a key={id} href={'#' + id} onClick={id==='accueil' ? ()=>changeScope([]) : undefined} aria-current={ui.base === id ? 'page' : undefined}>
                    <span>{isDum(u) && id === 'arbitrage' ? 'Décisions' : isDum(u) && id === 'admin' ? 'Répartition NR' : l}</span>
                    {b > 0 && (
                      <span className="badge">
                        {b}
                        <span className="sr"> {BADGE_TXT[id]}</span>
                      </span>
                    )}
                  </a>
                );
              })}
            </div>
          ))}
        </nav>
        <span className="sp" />
        <div className="bar-acts">
          <button className="btn sm" onClick={openSearch} aria-keyshortcuts="Control+K /">
            <Icon n="search" s={16} />
            <span className="bar-lbl">Rechercher</span>
            <kbd aria-hidden="true">{mac ? '⌘ K' : 'Ctrl K'}</kbd>
          </button>
          <button className="btn sm" onClick={openHelp}>
            <Icon n="help" s={16} />
            <span className="bar-lbl">Aide</span>
          </button>
          <Ident />
        </div>
      </div>
    </header>
  );
}

/** Bandeau marine : la campagne affichée et où elle en est. Le titre de la page vient s'y loger. */
function Band() {
  return (
    <div className="band">
      <div className="band-in">
        <CampSelect />
        <MiniRuler c={camp()} />
      </div>
    </div>
  );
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
  const [v, setV] = useState(o.value || '');
  const [err, setErr] = useState('');
  const ta = useRef<HTMLTextAreaElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useFocusTrap(box, true, o.noInput ? '.btn.pri' : 'textarea');
  const ok = () => {
    const val = o.noInput ? '' : v.trim();
    if (o.min && val.length < o.min) {
      setErr(o.err || '');
      ta.current?.focus();
      return;
    }
    if (o.onOk(val) !== false && ui.modal === o) closeModal();
  };
  return (
    <div className="modal" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
      <div className="mbox" ref={box} role="dialog" aria-modal="true" aria-labelledby="mtitle" aria-describedby={o.text ? 'mtext' : undefined}>
        <h2 id="mtitle">{o.title}</h2>
        {o.text && <p id="mtext">{o.text}</p>}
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
        <div className="err" id="merr" role="alert">
          {err}
        </div>
        <div className="mfoot">
          <button className="btn" type="button" onClick={closeModal}>
            Annuler
          </button>
          <button className="btn pri" type="button" onClick={ok}>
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
      <div className="app">
        <Bar />
        <main>
          <div className="sheet">
            <Band />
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
