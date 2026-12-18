/*
 * Cadre de l'application (façon Panorama) : un menu à gauche qui porte la marque, la campagne et
 * son calendrier, le sommaire des écrans et, sous l'écran ouvert, le sommaire de sa page.
 * Sur un écran étroit, le menu devient un panneau qui s'ouvre depuis une barre haute.
 */
import { EdfWord, Turbine } from "./EdfLogo";
import { useEffect, useRef, useState } from "react";
import { daysBetween, today } from "../domain/calendar";
import { ini, pd } from "../domain/format";
import type { Campaign } from "../domain/types";
import {
  announced,
  camp,
  dossier,
  dumOwner,
  EMP,
  gOf,
  grps,
  inScope,
  isDum,
  liveMeasures,
  myTeams,
  pendingFor,
  phase,
  aAffecter,
  dirGroups,
  directorId,
  profilLibelle,
  profilPrincipal,
  profilsDe,
  roleLabel,
  S,
  scopeEmps,
  scopeMeasures,
  setUser,
  STATUTS,
  supervisorId,
  switchCamp,
  TEAM,
  teamPath,
  TEAMS,
  user,
  USERS,
  etapeLib,
  type CampDate,
} from "../state/model";
import { choisirRole, connecte, DEMO_PUBLIQUE, seDeconnecter, session } from "../state/session";
import { habLibelle } from "../state/habilitations";
import { confirmDemoReset, emit, goAdmin, navFor, notify, setMenuEpingle, ui, type AdminTab, type View } from "../state/ui";
import { ADMIN_GROUPS, ADMIN_LABEL } from "../views/Admin";
import { Icon } from "./Icon";
import { changeScope } from "./ScopePicker";
import { openSearch } from "./Search";

const mac =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform);

export function closeDrawer() {
  if (ui.drawer === "fiche" && location.hash.startsWith("#fiche-"))
    history.replaceState(null, "", "#" + ui.base);
  ui.drawer = null;
  emit();
}
function openHelp() {
  ui.nav = false;
  ui.drawer = "aide";
  emit();
}
function search() {
  ui.nav = false;
  emit();
  openSearch();
}

/* ---------- badges : ce qui attend la personne ---------- */

function badge(id: View): number {
  const u = user();
  if (id === "accueil" && camp().statut === "ouverte")
    return u.role === "manager"
      ? myTeams(u).filter((t) => dossier(t)?.reason).length
      : TEAMS.filter((t) => pendingFor(t.id) === u.id).length;
  if (id === "saisie" && u.role === "manager")
    return scopeMeasures().filter(
      (m) => m.st === "renvoyee" && myTeams(u).includes(EMP[m.nni].team),
    ).length;
  if (id === "annonces" && u.role === "manager")
    return scopeEmps().filter(
      (e) =>
        myTeams(u).includes(e.team) &&
        liveMeasures(e.nni).some((m) => m.st === "validee") &&
        !announced(e.nni),
    ).length;
  return 0;
}
/** Texte lu après le nombre de la pastille, accordé au nombre. */
const badgeTxt = (id: View, n: number) =>
  id === "accueil" ? (n > 1 ? "dossiers à traiter" : "dossier à traiter")
  : id === "saisie" ? "à corriger"
  : id === "annonces" ? "à faire"
  : "";

/* ---------- campagne : choix et calendrier en étapes ---------- */

function CampSelect() {
  return (
    <div className="camp-sel">
      <label htmlFor="camp" className="sr">
        Campagne affichée
      </label>
      <select
        id="camp"
        value={S.cur}
        onChange={(e) => {
          switchCamp(e.target.value);
          ui.F.team = ui.F.grp = ui.HP = ui.OF.t = ui.AT2 = "";
          if (ui.drawer === "fiche" && ui.ficheN && !inScope(ui.ficheN))
            closeDrawer();
          ui.sel.clear();
          notify(`Vous consultez ${camp().nom}.`);
        }}
      >
        {S.camps.map((x) => (
          <option key={x.id} value={x.id}>
            {x.nom}
          </option>
        ))}
      </select>
      <Icon n="chev" s={14} />
    </div>
  );
}

const STEPS: [CampDate, string][] = [
  ["ouv", "Ouverture de la saisie"],
  ["trans", "Transmission"],
  ["arb", "Validation finale"],
  ["clo", "Clôture indicative"],
];
const shortD = (s: string) =>
  pd(s).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
const inDays = (n: number) =>
  n === 0 ? "aujourd’hui" : n === 1 ? "demain" : `dans ${n} j`;

/** Les quatre jalons de la campagne : passés, prochain (avec le compte à rebours), à venir. */
function CampSteps({ c }: { c: Campaign }) {
  const t = today();
  const closed = c.statut === "cloturee",
    prep = c.statut === "preparation";
  const next = closed ? -1 : STEPS.findIndex(([k]) => k !== "clo" && (c[k] as string) >= t);
  return (
    <ol className="cal" aria-label={`Calendrier de ${c.nom}`}>
      {STEPS.map(([k, l], i) => {
        const d = c[k] as string;
        const st =
          closed || (k !== "clo" && !prep && (next === -1 || i < next))
            ? "done"
            : i === next
              ? "next"
              : "todo";
        return (
          <li
            key={k}
            className={"c-" + st}
            aria-current={st === "next" ? "step" : undefined}
          >
            <i aria-hidden="true" />
            <span>{etapeLib(k, c, l)}</span>
            {d ? <time dateTime={d}>
              {st === "next" ? inDays(daysBetween(t, d)) : shortD(d)}
            </time> : <span className="mut">À définir</span>}
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- sommaire de la page ouverte ---------- */

interface Sec {
  id: string;
  l: string;
}
const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

/** Lit les titres de section (h2) de la page et suit celui qu'on est en train de lire. */
function usePageSections(view: View): [Sec[], string] {
  const [secs, setSecs] = useState<Sec[]>([]);
  const [on, setOn] = useState("");
  useEffect(() => {
    if (view === "accueil" || view === "saisie") return;
    const main = document.getElementById("main");
    if (!main) return;
    let raf = 0;
    const read = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const hs = [...main.querySelectorAll<HTMLHeadingElement>("h2")].filter(
          (h) =>
            !h.classList.contains("sr") &&
            h.offsetParent !== null &&
            !h.closest(".head, .hello, .modal"),
        );
        const used = new Set<string>();
        const list = hs.map((h, i) => {
          if (!h.id || !h.id.startsWith("s-")) {
            let id = "s-" + (slug(h.textContent || "") || String(i));
            while (used.has(id)) id += "-" + i;
            h.id = id;
          }
          used.add(h.id);
          return { id: h.id, l: (h.textContent || "").trim() };
        });
        setSecs((old) =>
          JSON.stringify(old) === JSON.stringify(list) ? old : list,
        );
      });
    };
    const spy = () => {
      const hs = [...main.querySelectorAll<HTMLElement>('h2[id^="s-"]')];
      let cur = "";
      for (const h of hs) if (h.getBoundingClientRect().top < 140) cur = h.id;
      if (!cur && hs.length) cur = hs[0].id;
      if (
        innerHeight + scrollY >= document.documentElement.scrollHeight - 4 &&
        hs.length
      )
        cur = hs[hs.length - 1].id;
      setOn(cur);
    };
    read();
    const mo = new MutationObserver(() => {
      read();
      spy();
    });
    mo.observe(main, { childList: true, subtree: true, characterData: true });
    addEventListener("scroll", spy, { passive: true });
    spy();
    return () => {
      mo.disconnect();
      cancelAnimationFrame(raf);
      removeEventListener("scroll", spy);
    };
  }, [view]);
  return [secs, on];
}

function goSection(id: string) {
  const h = document.getElementById(id);
  if (!h) return;
  ui.nav = false;
  emit();
  const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  h.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  h.setAttribute("tabindex", "-1");
  h.focus({ preventScroll: true });
}

/** Sous l'écran ouvert : les rubriques des paramètres, ou les sections de la page. */
function SubNav({ id, secs, on }: { id: View; secs: Sec[]; on: string }) {
  const u = user();
  if (id === "admin" && ["rh", "dir"].includes(u.role) && !isDum(u)) {
    const item = (k: AdminTab) => (
      <li key={k}>
        <button
          type="button"
          aria-current={ui.AT === k ? "true" : undefined}
          onClick={() => {
            ui.nav = false;
            goAdmin(k);
          }}
        >
          {ADMIN_LABEL[k]}
        </button>
      </li>
    );
    return (
      <div className="menu-subnav">
        {ADMIN_GROUPS.map((g) => {
          const active = g.keys.includes(ui.AT);
          return (
            <details key={g.title} className="menu-subnav-group" open={active}>
              <summary className="menu-subnav-heading">{g.title}</summary>
              <ul>{g.keys.map(item)}</ul>
            </details>
          );
        })}
      </div>
    );
  }
  if (id === "accueil" || id === "saisie" || id === "bilan") return null;
  if (secs.length < 2) return null;
  return (
    <ul className="menu-subnav">
      {secs.map((s) => (
        <li key={s.id}>
          <button
            type="button"
            aria-current={on === s.id ? "true" : undefined}
            onClick={() => goSection(s.id)}
          >
            {s.l}
          </button>
        </li>
      ))}
    </ul>
  );
}

/* ---------- profil ---------- */

const switchUser = (id: string) => {
  setUser(id);
  ui.F = { q: "", team: "", grp: "", st: "", al: '', gf: "", anc: "", age: "" };
  ui.HP = ui.AT2 = ui.OF.t = "";
  ui.AT = isDum(user()) ? "env" : "campagne";
  ui.sel.clear();
  if (ui.drawer === "fiche" && ui.ficheN && !inScope(ui.ficheN)) closeDrawer();
  notify(`Vous consultez maintenant en tant que ${user().nom}.`);
  if (!navFor(user().role, isDum(user())).some((s) => s.items.some((i) => i.id === ui.base)))
    location.hash = "accueil";
};

function userDir(x: { role: string; id: string; team?: string; perim?: string }): string {
  if (x.role === 'dir') {
    if (isDum(x as any)) {
      return grps().find((g) => dumOwner(g) === x.id) || '';
    }
    return '';
  }
  if (x.role === 'mdm') {
    const t = TEAMS.find((t) => supervisorId(t.id) === x.id);
    return t ? gOf(t.id) : '';
  }
  if (x.team && TEAM[x.team]) return gOf(x.team);
  if (x.perim) {
    const t = TEAMS.find((t) => t.grp === x.perim || t.sdum === x.perim || t.service === x.perim || t.id === x.perim);
    return t ? gOf(t.id) : '';
  }
  return '';
}

/** Rôle et périmètres de toutes les fonctions d'une personne : « Manager · COPM, Maintenance, Expatriés ». */
function libellePersonne(x: (typeof USERS)[number]) {
  const l = profilsDe(x).map(profilLibelle);
  if (l.length < 2) return l[0];
  const m = 'Manager · ';
  return l.every((t) => t.startsWith(m)) ? m + [...new Set(l.flatMap((t) => t.slice(m.length).split(', ')))].join(', ') : l.join(' + ');
}

function DemoBar() {
  if (connecte()) return null;
  const dirs = grps();
  const byDir = new Map<string, typeof USERS>();
  for (const d of dirs) byDir.set(d, []);
  byDir.set('', []);
  for (const x of USERS) {
    // profil provisoire d'une unité dont le poste est désormais tenu par un salarié nommé
    if (aAffecter(x) && x.id !== S.user && (x.id === 'pa' ? directorId() !== 'pa' : x.id.startsWith('dum:') ? !dirGroups().includes(x.id.slice(4)) || dumOwner(x.id.slice(4)) !== x.id : x.role === 'mdm' && !TEAMS.some((t) => supervisorId(t.id) === x.id))) continue;
    // une personne à plusieurs périmètres n'apparaît qu'une fois, sous son profil principal
    if (profilPrincipal(x) !== x) continue;
    const d = userDir(x);
    if (!byDir.has(d)) byDir.set(d, []);
    byDir.get(d)!.push(x);
  }
  const actif = profilPrincipal(user()).id;
  return (
    <div className="demo-bar">
      <span className="demo-note">
        <b>Démonstration</b> · {S.imp ? "données importées" : "données fictives"} · saisies locales
      </span>
      <select value={actif} aria-label="Profil" onChange={(e) => switchUser(e.target.value)}>
        {dirs.map((d) => {
          const members = byDir.get(d)!;
          return members.length > 0 && (
            <optgroup key={d} label={d}>
              {members.map((x) => (
                <option key={x.id} value={x.id}>{x.nom} · {libellePersonne(x)}</option>
              ))}
            </optgroup>
          );
        })}
        {(byDir.get('')?.length || 0) > 0 && (
          <optgroup label="Toute l’unité">
            {byDir.get('')!.map((x) => (
              <option key={x.id} value={x.id}>{x.nom} · {libellePersonne(x)}</option>
            ))}
          </optgroup>
        )}
      </select>
      <button className="demo-raz" title="Réinitialiser la démo" onClick={confirmDemoReset}>
        ↺
      </button>
    </div>
  );
}

function LogoutButton() {
  const [busy, setBusy] = useState(false);
  if (!connecte() && !DEMO_PUBLIQUE) return null;
  return (
    <button className="side-act" aria-label="Se déconnecter" type="button" disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await seDeconnecter();
        } catch {
          setBusy(false);
          notify("Déconnexion impossible. Réessayez.");
        }
      }}>
      <Icon n="logout" s={17} />
      <span>{busy ? "Déconnexion…" : "Se déconnecter"}</span>
    </button>
  );
}

/**
 * Habilitations de la personne connectée. Les lignes CODIR de plusieurs directions mènent au
 * même profil : elles ne forment qu'un rôle, avec toutes ses directions.
 */
function rolesActifs() {
  if (session.k !== "connecte") return [];
  const out: { id: number; ids: number[]; lib: string; cle: string; eq: string[] }[] = [];
  for (const r of session.moi.roles || []) {
    const cle = r.role === "dir" && r.equipe ? "codir" : r.role + "|" + (r.equipe || "");
    const o = out.find((x) => x.cle === cle);
    if (o) {
      o.ids.push(r.id);
      if (r.equipe) o.eq.push(r.equipe);
    } else out.push({ id: r.id, ids: [r.id], cle, lib: "", eq: r.equipe ? [r.equipe] : [] });
  }
  const roles = session.moi.roles || [];
  for (const o of out) o.lib = habLibelle(roles.find((r) => r.id === o.id)!) + (o.eq.length ? " · " + o.eq.join(", ") : "");
  return out;
}

function Ident() {
  const u = user();
  const roleTxt = roleLabel(u);

  const groups = grps();
  const box = useRef<HTMLDetailsElement>(null);
  const area =
    isDum(u)
      ? (aAffecter(u) ? "" : groups.filter((g) => dumOwner(g) === u.id).join(", "))
      : u.role === "mdm"
        ? [...new Set(TEAMS.filter((t) => supervisorId(t.id) === u.id).map((t) => t.service || t.grp))].join(", ")
        : u.team && TEAM[u.team]
          ? teamPath(u.team)
          : "";
  useEffect(() => {
    const out = (ev: MouseEvent) => {
      const d = box.current;
      if (d?.open && !d.contains(ev.target as Node)) d.open = false;
    };
    const esc = (ev: KeyboardEvent) => {
      const d = box.current;
      if (ev.key === "Escape" && d?.open) {
        d.open = false;
        d.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("mousedown", out);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", out);
      document.removeEventListener("keydown", esc);
    };
  }, []);
  return (
    <details className="ident" ref={box}>
      <summary aria-label={`Menu du compte de ${u.nom}`} title="Mon compte">
        <span className="av" aria-hidden="true">{ini(u.nom)}</span>
      </summary>
      <div className="ident-pop">
        <b className="profile-label">Profil</b>
        <div className="ident-who">
          <span className="av" aria-hidden="true">{ini(u.nom)}</span>
          <div>
            <b>{u.nom}</b>
            <span>{roleTxt}{area && <small className="active-area">{area}</small>}</span>
          </div>
        </div>
        {!connecte() && profilsDe(u).length > 1 && (
          <>
            <label className="profile-label" htmlFor="role-actif">Rôle actif</label>
            <select id="role-actif" value={u.id} onChange={(e) => switchUser(e.target.value)}>
              {profilsDe(u).map((x) => (
                <option key={x.id} value={x.id}>{profilLibelle(x).replace(/^Manager · /, "")}</option>
              ))}
            </select>
          </>
        )}
        {session.k === "connecte" && rolesActifs().length > 1 && (
          <>
            <label className="profile-label" htmlFor="role-actif">Rôle actif</label>
            <select id="role-actif" value={rolesActifs().find((r) => r.ids.includes(session.k === "connecte" ? session.moi.actif ?? -1 : -1))?.id} onChange={(e) => void choisirRole(Number(e.target.value))}>
              {rolesActifs().map((r) => (
                <option key={r.id} value={r.id}>{r.lib}</option>
              ))}
            </select>
          </>
        )}
        {connecte() && <p>
          Connecté par le SSO de l’entreprise.{" "}
          {S.imp ? `Données importées le ${S.imp.date}, gardées dans ce navigateur.` : "Données de démonstration."}
        </p>}
        <button type="button" className="side-act" onClick={() => {
          if (box.current) {
            box.current.open = false;
            box.current.querySelector("summary")?.focus();
          }
          openHelp();
        }}>
          <Icon n="help" s={17} /><span>Aide</span>
        </button>
        <LogoutButton />
      </div>
    </details>
  );
}

/* ---------- menu à gauche ---------- */

function Brand() {
  return (
    <a
      className="brand"
      href="#accueil"
      onClick={() => {
        changeScope([]);
        ui.nav = false;
      }}
      aria-label="EDF REMCO Suivi de la reconnaissance, accueil"
    >
      <span className="logo">
        <Turbine />
        <EdfWord />
      </span>{' '}
      <span className="brand-name">
        <b>REMCO</b>{' '}
        <span>Suivi de la reconnaissance</span>
      </span>
    </a>
  );
}

export function Side() {
  const u = user(),
    c = camp();
  const [secs, on] = usePageSections(ui.base);
  const ph = phase(c);
  // l'écran ouvert reste visible dans le menu, même quand celui-ci défile
  useEffect(() => {
    document.querySelector(".menu li.on")?.scrollIntoView({ block: "nearest" });
  }, [ui.base]);
  return (
    <>
      <aside
        className={"side" + (ui.nav ? " open" : "")}
        id="side"
        aria-label="Menu"
      >
        <div className="side-scroll">
          <div className="side-top">
            <Brand />
            <button
              type="button"
              className="side-x"
              aria-label="Fermer le menu"
              onClick={() => {
                ui.nav = false;
                emit();
              }}
            >
              <Icon n="x" s={18} />
            </button>
          </div>
          <section className="camp" aria-label="Campagne">
            <CampSelect />
            <span className={"camp-st " + ph}>{STATUTS[c.statut]}</span>
            <CampSteps c={c} />
          </section>
          <nav className="menu" aria-label="Navigation principale">
            {navFor(u.role, isDum(u)).map((s) => (
              <div
                className="menu-sec"
                key={s.l}
                role="group"
                aria-labelledby={"mh-" + s.l}
              >
                <span className="menu-h" id={"mh-" + s.l}>
                  {s.l}
                </span>
                <ul>
                  {s.items.map(({ id, l }) => {
                    const b = badge(id);
                    const cur = ui.base === id;
                    return (
                      <li key={id} className={cur ? "on" : undefined}>
                        <a
                          href={"#" + id}
                          onClick={() => {
                            if (id === "accueil") changeScope([]);
                            ui.nav = false;
                          }}
                          aria-current={cur ? "page" : undefined}
                        >
                          <Icon n={id} s={18} />
                          <span>
                            {l}
                          </span>
                          {b > 0 && (
                            <span className="badge">
                              {b}
                              <span className="sr"> {badgeTxt(id, b)}</span>
                            </span>
                          )}
                        </a>
                        {cur && <SubNav id={id} secs={secs} on={on} />}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="side-foot">
          <button
            className="side-act"
            onClick={search}
            aria-keyshortcuts="Control+K /"
          >
            <Icon n="search" s={17} />
            <span>Rechercher</span>
            <kbd aria-hidden="true">{mac ? "⌘ K" : "Ctrl K"}</kbd>
          </button>
          <button
            className="side-act side-pin"
            title={ui.pin ? "Replier le menu" : "Afficher les libellés"}
            onClick={() => setMenuEpingle(!ui.pin)}
          >
            <Icon n="panneau" s={17} />
            <span>{ui.pin ? "Replier le menu" : "Afficher les libellés"}</span>
          </button>
        </div>
      </aside>
      {ui.nav && (
        <div
          className="side-scrim"
          onClick={() => {
            ui.nav = false;
            emit();
          }}
        />
      )}
    </>
  );
}

/** Écran étroit : barre haute avec le bouton du menu, la marque et la recherche. */
export function AccountBar() {
  const cur = navFor(user().role, isDum(user()))
    .flatMap((s) => s.items)
    .find((i) => i.id === ui.base);
  const b = navFor(user().role, isDum(user()))
    .flatMap((s) => s.items)
    .reduce((n, i) => n + badge(i.id), 0);
  return (
    <header className="mbar">
      <div className="mobile-tools">
        <button
          type="button"
          className="mbar-menu"
          aria-expanded={ui.nav}
          aria-controls="side"
          onClick={() => {
            ui.nav = true;
            emit();
            setTimeout(
              () =>
                document
                  .querySelector<HTMLElement>('#side .menu [aria-current="page"]')
                  ?.focus(),
              50,
            );
          }}
        >
          <span className="burger" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="sr">Ouvrir le menu</span>
          {b > 0 && (
            <span className="badge dot">
              {b}
              <span className="sr"> {b > 1 ? "éléments à traiter" : "élément à traiter"}</span>
            </span>
          )}
        </button>
        <Brand />
        <span className="mbar-cur">{cur?.l}</span>
        <button
          type="button"
          className="mbar-btn"
          onClick={search}
          aria-label="Rechercher"
        >
          <Icon n="search" s={18} />
        </button>
      </div>
      <DemoBar />
      <Ident />
    </header>
  );
}
