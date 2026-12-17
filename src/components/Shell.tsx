/*
 * Cadre de l'application (façon Panorama) : un menu à gauche qui porte la marque, la campagne et
 * son calendrier, le sommaire des écrans et, sous l'écran ouvert, le sommaire de sa page.
 * Sur un écran étroit, le menu devient un panneau qui s'ouvre depuis une barre haute.
 */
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
  grps,
  inScope,
  isDum,
  liveMeasures,
  myTeams,
  pendingFor,
  phase,
  resetDemo,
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
} from "../state/model";
import { choisirRole, connecte, seDeconnecter, session } from "../state/session";
import { habLibelle } from "../state/habilitations";
import { emit, goAdmin, navFor, notify, setMenuEpingle, ui, type AdminTab, type View } from "../state/ui";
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

const STEPS: [keyof Campaign, string][] = [
  ["ouv", "Ouverture de la saisie"],
  ["trans", "Transmission"],
  ["arb", "Validation finale"],
  ["clo", "Clôture"],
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
  const next = closed ? -1 : STEPS.findIndex(([k]) => (c[k] as string) >= t);
  return (
    <ol className="cal" aria-label={`Calendrier de ${c.nom}`}>
      {STEPS.map(([k, l], i) => {
        const d = c[k] as string;
        const st =
          closed || (!prep && (next === -1 || i < next))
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
            <span>{l}</span>
            <time dateTime={d}>
              {st === "next" ? inDays(daysBetween(t, d)) : shortD(d)}
            </time>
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
function usePageSections(): [Sec[], string] {
  const [secs, setSecs] = useState<Sec[]>([]);
  const [on, setOn] = useState("");
  useEffect(() => {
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
  }, []);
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
    // un titre de catégorie n'apparaît que s'il apporte quelque chose : pas pour un item seul,
    // ni quand il répète son premier item. Les items sans titre passent en tête.
    const titled = (g: (typeof ADMIN_GROUPS)[number]) =>
      g.keys.length > 1 && g.title !== ADMIN_LABEL[g.keys[0]];
    const lead = ADMIN_GROUPS.filter((g) => !titled(g)).flatMap((g) => g.keys);
    const groups = ADMIN_GROUPS.filter(titled);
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
      <div className="sub">
        <ul>{lead.map(item)}</ul>
        {groups.map((g) => (
          <div key={g.title} role="group" aria-label={g.title}>
            <span className="sub-h">{g.title}</span>
            <ul>{g.keys.map(item)}</ul>
          </div>
        ))}
      </div>
    );
  }
  if (id === "bilan") return null;
  if (secs.length < 2) return null;
  return (
    <ul className="sub">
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

function Ident() {
  const u = user();
  const roleTxt = roleLabel(u);
  const groups = grps();
  const box = useRef<HTMLDetailsElement>(null);
  const profiles = [
    "Direction",
    "CODIR",
    "Chef de service",
    "Manager",
    "Saisie sur un périmètre",
    "Vue sur un périmètre",
    "RH",
    "Administrateur",
  ];
  const area = (x: typeof u) =>
    S.imp && isDum(x)
      ? ""
      : isDum(x)
        ? groups.filter((g) => dumOwner(g) === x.id).join(", ")
        : x.role === "mdm"
          ? [
              ...new Set(
                TEAMS.filter((t) => supervisorId(t.id) === x.id).map(
                  (t) => t.service || t.grp,
                ),
              ),
            ].join(", ")
          : x.team && TEAM[x.team]
            ? teamPath(x.team)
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
              {roleTxt}
              {area(u) && <small className="active-area">{area(u)}</small>}
            </span>
          </div>
        </div>
        {connecte() && session.k === "connecte" && (session.moi.roles?.length || 0) > 1 && (
          <>
            <label className="profile-label" htmlFor="role-actif">
              Rôle actif
            </label>
            <select
              id="role-actif"
              value={session.moi.actif}
              onChange={(e) => void choisirRole(Number(e.target.value))}
            >
              {session.moi.roles!.map((r) => (
                <option key={r.id} value={r.id}>
                  {habLibelle(r)}
                  {r.equipe ? " · " + r.equipe : ""}
                </option>
              ))}
            </select>
          </>
        )}
        {connecte() ? (
          <p>
            Connecté par le SSO de l’entreprise.{" "}
            {S.imp
              ? `Données importées le ${S.imp.date}, gardées dans ce navigateur.`
              : "Données de démonstration."}{" "}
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
                ui.F = {
                  q: "",
                  team: "",
                  grp: "",
                  st: "",
                  al: '',
                  gf: "",
                  anc: "",
                };
                ui.HP = ui.AT2 = ui.OF.t = "";
                ui.AT = isDum(user()) ? "env" : "campagne";
                ui.sel.clear();
                if (ui.drawer === "fiche" && ui.ficheN && !inScope(ui.ficheN))
                  closeDrawer();
                notify(`Vous consultez maintenant en tant que ${user().nom}.`);
                if (
                  !navFor(user().role, isDum(user())).some((s) =>
                    s.items.some((i) => i.id === ui.base),
                  )
                )
                  location.hash = "accueil";
              }}
            >
              {profiles.map((role) => {
                const members = USERS.filter((x) => roleLabel(x) === role);
                return (
                  members.length > 0 && (
                    <optgroup
                      key={role}
                      label={role}
                    >
                      {members.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.nom}
                          {area(x) ? " · " + area(x) : ""}
                        </option>
                      ))}
                    </optgroup>
                  )
                );
              })}
            </select>
            <p>
              {S.imp
                ? `Données importées le ${S.imp.date}, gardées dans ce navigateur.`
                : "Démonstration avec des données fictives, gardées dans ce navigateur."}{" "}
              {__RECETTE__
                ? `Version de recette du ${__RECETTE__.date.split("-").reverse().join("/")} (${__RECETTE__.commit}). `
                : ""}
              <button
                className="linkbtn"
                onClick={() => {
                  resetDemo();
                  ui.sel.clear();
                  if (ui.drawer) closeDrawer();
                  notify("Démonstration remise à zéro.");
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
      aria-label="REM, accueil"
    >
      <span className="logo" aria-hidden="true">
        EDF
      </span>
      <span className="brand-name">
        <b>REM</b>
        <span>Suivi de la reconnaissance</span>
      </span>
    </a>
  );
}

export function Side() {
  const u = user(),
    c = camp();
  const [secs, on] = usePageSections();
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
          <button className="side-act" onClick={openHelp}>
            <Icon n="help" s={17} />
            <span>Aide</span>
          </button>
          <button
            className="side-act side-pin"
            title={ui.pin ? "Replier le menu" : "Afficher les libellés"}
            onClick={() => setMenuEpingle(!ui.pin)}
          >
            <Icon n="panneau" s={17} />
            <span>{ui.pin ? "Replier le menu" : "Afficher les libellés"}</span>
          </button>
          <Ident />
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
export function MobileBar() {
  const cur = navFor(user().role, isDum(user()))
    .flatMap((s) => s.items)
    .find((i) => i.id === ui.base);
  const b = navFor(user().role, isDum(user()))
    .flatMap((s) => s.items)
    .reduce((n, i) => n + badge(i.id), 0);
  return (
    <header className="mbar">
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
    </header>
  );
}
