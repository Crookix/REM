import { useEffect, useRef, useState } from 'react';
import { CommitInput } from '../components/CommitInput';
import { EnvStrip, Gauge, Meter } from '../components/Gauge';
import { Icon } from '../components/Icon';
import { MotSelect, PlageField, PriSelect } from '../components/MesureSelects';
import { Stepper } from '../components/Stepper';
import { fD, fE, fL, fP, frDec, ini, num, plural as s } from '../domain/format';
import type { Employee, Measure, MType } from '../domain/types';
import {
  alertOpen,
  ANC,
  ancGF,
  ancK,
  ancNR,
  camp,
  canEdit,
  E,
  ENTITE,
  env,
  gm,
  gOf,
  hints,
  measuresOf,
  motOf,
  primeA1,
  Y,
  myTeams,
  newSit,
  nrCost,
  phase,
  progress,
  rate,
  primeBase,
  baseLib,
  type RowKey,
  S,
  scopeEmps,
  scopeTeams,
  setVal,
  stEmp,
  TEAM,
  toSend,
  transmit,
  TYPES,
  user,
  vv,
} from '../state/model';
import { emit, notify, openFiche, saisieLabel, ui } from '../state/ui';

const ROWS: [RowKey | '', string][] = [
  ['', 'Tous'],
  ['todo', 'À examiner'],
  ['none', 'Sans mesure'],
  ['draft', 'Brouillon'],
  ['sent', 'En arbitrage'],
  ['back', 'Renvoyé'],
  ['mod', 'Modifié après envoi'],
  ['val', 'Validé'],
];

/** Le tableau est modifiable par le manager de l'équipe et par la direction. */
const typer = () => ['manager', 'dir'].includes(user().role);
const anc = (y: number) => (y < 1 ? '< 1 an' : `${Math.floor(y)} an${s(Math.floor(y))}`);

const commit = (n: string, t: MType, v: number | boolean) => {
  setVal(n, t, v, notify);
  emit();
};

/* ---------- descente direction › regroupement › équipe ---------- */

function drillUI(all: string[]) {
  const F = ui.F;
  const gs = [...new Set(all.map(gOf))].sort((a, b) => a.localeCompare(b));
  const lvl = F.team ? 'team' : F.grp ? 'grp' : 'top';
  const go = (k: string) => {
    if (k === 'top') {
      F.grp = '';
      F.team = '';
    } else if (k.startsWith('g:')) {
      F.grp = k.slice(2);
      F.team = '';
    } else {
      F.team = k.slice(2);
      F.grp = gOf(F.team);
    }
    emit();
    window.scrollTo(0, 0);
  };
  const card = (k: string, nom: string, sub: string, ids: string[]) => {
    const d = env(ids, 'nr'),
      p = progress(ids);
    return (
      <button key={k} className="dcard" onClick={() => go(k)}>
        <b>{nom}</b>
        <span className="sub">{sub}</span>
        <Meter
          parts={[{ v: p.exam, c: 'v' }]}
          total={p.n}
          label={`${p.exam} salariés examinés sur ${p.n}`}
          text={
            <span>
              <b>{p.exam}</b> sur {p.n} examinés
            </span>
          }
        />
        <span className="dk">
          <span>
            <b className={d.prop > d.dot ? 'ov' : ''}>{d.prop}</b> NR sur {d.dot}
          </span>
          {p.sent > 0 && (
            <span>
              {p.sent} en arbitrage
            </span>
          )}
          {p.back > 0 && <span>{p.back} renvoyée{s(p.back)}</span>}
        </span>
        <Gauge d={d} u="nr" sm />
      </button>
    );
  };
  let kids: React.ReactNode[] = [];
  if (lvl === 'top' && gs.length > 1)
    kids = gs.map((g) => {
      const ids = all.filter((t) => gOf(t) === g);
      return card('g:' + g, g, `${ids.length} équipe${s(ids.length)}`, ids);
    });
  else if (lvl !== 'team') {
    const ids = all.filter((t) => !F.grp || gOf(t) === F.grp);
    if (ids.length > 1) kids = ids.map((t) => card('t:' + t, TEAM[t].nom, 'Manager : ' + TEAM[t].mgr, [t]));
  }
  const crumb = [
    <button key="top" className="lnk" onClick={() => go('top')} aria-current={lvl === 'top' ? 'page' : undefined}>
      {ENTITE}
    </button>,
  ];
  if (F.grp && gs.length > 1)
    crumb.push(
      <button key="g" className="lnk" onClick={() => go('g:' + F.grp)} aria-current={lvl === 'grp' ? 'page' : undefined}>
        {F.grp}
      </button>,
    );
  if (F.team) crumb.push(<span key="t" aria-current="page">{TEAM[F.team].nom}</span>);
  return {
    crumb:
      all.length > 1 ? (
        <nav className="crumb" aria-label="Niveau affiché">
          {crumb.flatMap((c, i) =>
            i
              ? [
                  <span key={'s' + i} className="sep" aria-hidden="true">
                    ›
                  </span>,
                  c,
                ]
              : [c],
          )}
        </nav>
      ) : null,
    kids: kids.length ? (
      <section aria-labelledby="h-drill">
        <h2 className="dh2" id="h-drill">
          {lvl === 'top' && gs.length > 1 ? 'Par regroupement' : 'Par équipe'}
        </h2>
        <div className="drill">{kids}</div>
      </section>
    ) : null,
  };
}

/** Recherche avec un léger délai, pour ne pas redessiner à chaque lettre. */
function SearchField() {
  const [q, setQ] = useState(ui.F.q);
  const t = useRef<number | undefined>(undefined);
  useEffect(() => setQ(ui.F.q), []);
  return (
    <label className="field" htmlFor="fq">
      Rechercher
      <input
        id="fq"
        type="search"
        placeholder="Nom ou NNI"
        value={q}
        onChange={(e) => {
          const v = e.target.value;
          setQ(v);
          ui.F.q = v;
          clearTimeout(t.current);
          t.current = window.setTimeout(emit, 180);
        }}
      />
    </label>
  );
}

/* ---------- cellules ---------- */

function Who({ e, list, team }: { e: Employee; list: string[]; team: boolean }) {
  return (
    <td className="stk">
      <div className="who2">
        <span className="av" aria-hidden="true">
          {ini(e.nom)}
        </span>
        <div>
          <button className="nm" onClick={() => openFiche(e.nni, list)}>
            {e.nom}
          </button>
          <span className="sub">
            {team ? TEAM[e.team].nom : e.poste}
          </span>
        </div>
      </div>
    </td>
  );
}

function Status({ n }: { n: string }) {
  const st = stEmp(n),
    op = measuresOf(n).filter(alertOpen).length;
  return (
    <div className="stcell">
      <span className={'pill ' + st.c}>{st.l}</span>
      {op > 0 && (
        <span className="al">
          <Icon n="alert" s={14} />
          {op} alerte{s(op)} RH
        </span>
      )}
    </div>
  );
}

/** Type et priorité d'une mesure, en lecture. */
const sub = (m: Measure) => `${motOf(m)!.l}${m.pri ? ', ' + m.pri : ''}${m.pri && m.pri !== 'P1' ? ' hors enveloppe' : ''}`;

function Hints({ n }: { n: string }) {
  const h = hints(n);
  if (!h.length) return <span className="mut">–</span>;
  return (
    <div className="hints">
      {h.map((x) => (
        <span key={x.t} className={'hint' + (x.k === 'w' ? ' w' : '')}>
          {x.t}
        </span>
      ))}
    </div>
  );
}

/** Montant en euros saisi dans le tableau. */
function Euro({ e, t, label }: { e: Employee; t: MType; label: string }) {
  const n = e.nni,
    v = +vv(n, t) || 0;
  if (!typer()) return <span className="num">{v ? fE(v) : '–'}</span>;
  return (
    <CommitInput
      className={'cell w' + (v ? ' on' : '')}
      id={`c-${n}-${t}`}
      value={v || ''}
      disabled={!canEdit(n, t)}
      inputMode="decimal"
      aria-label={`${e.nom}, ${label}, en euros`}
      onCommit={(x) => commit(n, t, Math.max(0, Math.round(num(x))))}
    />
  );
}

/** Après campagne : nouveau NR (ou nouveau fixe) et gain annuel, avec la date d'effet si elle diffère. */
function After({ e }: { e: Employee }) {
  const n = e.nni,
    ns = newSit(n),
    gain = ns.fixe - e.fixe;
  if (!gain) return <span className="mut">–</span>;
  const m = gm(n, e.ns ? 'ai' : 'nr') || gm(n, 'gf');
  const late = m && m.date !== camp().effet;
  return (
    <>
      <span className="chg">{e.ns ? fE(ns.fixe) : `NR ${ns.nr}`}</span>
      <span className="delta">
        +{fE(gain)} par an{late ? `, dès le ${fD(m!.date)}` : ''}
      </span>
    </>
  );
}

function RowAv({ e, list, team }: { e: Employee; list: string[]; team: boolean }) {
  const n = e.nni,
    ed = typer();
  if (e.ns) {
    const ai = +vv(n, 'ai') || 0;
    return (
      <tr>
        <Who e={e} list={list} team={team} />
        <td colSpan={2}>
          <span className="tag">Non statutaire</span>
          <span className="sub">hors grille</span>
        </td>
        <td className="r num">{fE(e.fixe)}</td>
        <td className="grp" colSpan={2}>
          <div className="inl">
            <Euro e={e} t="ai" label={TYPES.ai.lib} />
            {(ai > 0 || typer()) && (
              <span className="sub">{ai ? `+${fP(rate(n, ai))} du fixe` : 'Augmentation en € par an'}</span>
            )}
          </div>
          {ai > 0 &&
            (ed ? (
              <div className="inl">
                <MotSelect sm n={n} t="ai" id={`c-${n}-ai-t`} label={`${e.nom}, type d’augmentation`} />
                <PriSelect sm n={n} t="ai" id={`c-${n}-ai-p`} label={`${e.nom}, priorité de l’augmentation`} />
              </div>
            ) : (
              <span className="sub">{sub(gm(n, 'ai')!)}</span>
            ))}
        </td>
        <td>
          <After e={e} />
        </td>
        <td>
          <Hints n={n} />
        </td>
        <td className="grp">
          <Status n={n} />
        </td>
      </tr>
    );
  }
  const nr = +vv(n, 'nr') || 0,
    gfv = !!vv(n, 'gf');
  return (
    <tr>
      <Who e={e} list={list} team={team} />
      <td className="r num">
        {e.gf}
        <span className="sub">{anc(ancGF(n)!)}</span>
      </td>
      <td className="r num">
        {e.nr}
        <span className="sub">{anc(ancNR(n)!)}</span>
      </td>
      <td className="r num">{fE(e.fixe)}</td>
      <td className="grp">
        {ed ? (
          <>
            <Stepper
              id={`c-${n}-nr`}
              value={nr}
              disabled={!canEdit(n, 'nr')}
              label={`${e.nom}, NR individuels`}
              onCommit={(v) => commit(n, 'nr', v)}
            />
            {nr > 0 && (
              <>
                <MotSelect sm n={n} t="nr" id={`c-${n}-nr-t`} label={`${e.nom}, type d’avancement en NR`} />
                <PriSelect sm n={n} t="nr" id={`c-${n}-nr-p`} label={`${e.nom}, priorité des NR`} />
              </>
            )}
          </>
        ) : (
          <span className={'num' + (nr ? ' chg' : ' mut')}>{nr ? `+${nr} NR` : '–'}</span>
        )}
        {!ed && nr > 0 && <span className="sub">{sub(gm(n, 'nr')!)}</span>}
      </td>
      <td>
        {ed ? (
          <label className="chk" htmlFor={`c-${n}-gf`}>
            <input
              type="checkbox"
              id={`c-${n}-gf`}
              checked={gfv}
              disabled={!canEdit(n, 'gf')}
              onChange={(ev) => commit(n, 'gf', ev.target.checked)}
            />
            <span>
              GF {e.gf + 1}
              <span className="sr">, changement de GF pour {e.nom}</span>
            </span>
          </label>
        ) : gfv ? (
          <span className="chg">GF {e.gf + 1}</span>
        ) : (
          <span className="mut">–</span>
        )}
        {gfv &&
          (ed ? (
            <>
              <MotSelect sm n={n} t="gf" id={`c-${n}-gf-t`} label={`${e.nom}, type de changement de GF`} />
              <PriSelect sm n={n} t="gf" id={`c-${n}-gf-p`} label={`${e.nom}, priorité du changement de GF`} />
              <PlageField sm n={n} id={`c-${n}-gf-pl`} />
            </>
          ) : (
            <>
              <span className="sub">{sub(gm(n, 'gf')!)}</span>
              <PlageField sm n={n} id={`c-${n}-gf-pl`} />
            </>
          ))}
      </td>
      <td>
        <After e={e} />
      </td>
      <td>
        <Hints n={n} />
      </td>
      <td className="grp">
        <Status n={n} />
      </td>
    </tr>
  );
}

/** Prime de l'an dernier, en petit sous le champ. */
function A1({ n, t, pct }: { n: string; t: 'pp' | 'pe'; pct?: boolean }) {
  const a = primeA1(n, t);
  return a ? <span className="sub">{Y() - 1} : {pct ? fP(a.pct) : fE(a.eur)}</span> : null;
}

/** Taux d'une prime (sur la masse RVI ou PVPA, sinon le fixe), lié au montant en euros : modifier l'un recalcule l'autre. */
function Pct({ e, t, label }: { e: Employee; t: MType; label: string }) {
  const n = e.nni,
    v = +vv(n, t) || 0;
  if (!typer()) return <span className="num">{v ? fP(rate(n, v, t)) : '–'}</span>;
  return (
    <CommitInput
      className="cell pct"
      id={`c-${n}-${t}P`}
      value={v ? frDec(Math.round(rate(n, v, t) * 100) / 100) : ''}
      disabled={!canEdit(n, t)}
      inputMode="decimal"
      aria-label={`${e.nom}, ${label}, en pourcentage ${baseLib(n, t)}`}
      onCommit={(x) => commit(n, t, Math.max(0, Math.round((primeBase(n, t) * num(x)) / 100)))}
    />
  );
}

function RowPr({ e, list, team }: { e: Employee; list: string[]; team: boolean }) {
  const n = e.nni;
  const dt = (gm(n, 'pp') || gm(n, 'pe'))?.date;
  return (
    <tr>
      <Who e={e} list={list} team={team} />
      <td className="r num">{fE(e.fixe)}</td>
      <td className="grp r">
        <Euro e={e} t="pp" label={TYPES.pp.lib} />
        <A1 n={n} t="pp" />
      </td>
      <td className="r">
        <Pct e={e} t="pp" label={`taux de ${TYPES.pp.lib.toLowerCase()}`} />
        <A1 n={n} t="pp" pct />
      </td>
      <td className="r">
        <Euro e={e} t="pe" label={TYPES.pe.lib} />
        <A1 n={n} t="pe" />
      </td>
      <td className="r">
        <Pct e={e} t="pe" label={`taux de ${TYPES.pe.lib.toLowerCase()}`} />
        <A1 n={n} t="pe" pct />
      </td>
      <td className="num">{dt ? fD(dt) : <span className="mut">–</span>}</td>
      <td className="grp">
        <Status n={n} />
      </td>
    </tr>
  );
}

/* ---------- écran ---------- */

export function Saisie() {
  const u = user(),
    F = ui.F,
    c = camp(),
    ph = phase(),
    isMgr = u.role === 'manager',
    all = scopeTeams(),
    tids = all.filter((t) => (F.team ? t === F.team : !F.grp || gOf(t) === F.grp)),
    emps = scopeEmps()
      .filter((e) => tids.includes(e.team))
      .sort((a, b) => a.nom.localeCompare(b.nom));
  const q = F.q
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
  const fl = emps.filter(
    (e) =>
      (!q ||
        (e.nom + ' ' + e.nni)
          .normalize('NFD')
          .replace(/[̀-ͯ]/g, '')
          .toLowerCase()
          .includes(q)) &&
      (!F.gf || (F.gf === 'NS' ? e.ns : String(e.gf) === F.gf && !e.ns)) &&
      (!F.anc || (!e.ns && ancK(ancGF(e.nni)!) === F.anc)) &&
      (!F.st || stEmp(e.nni).k === F.st) &&
      (!F.al || measuresOf(e.nni).some(alertOpen)),
  );
  const ids = fl.map((e) => e.nni);
  const p = progress(tids),
    send = toSend().length,
    open = c.statut === 'ouverte';
  const back = isMgr ? E.filter((e) => myTeams(u).includes(e.team) && stEmp(e.nni).k === 'back').length : 0;
  const filtered = !!(F.q || F.gf || F.anc || F.st || F.al);
  const multi = tids.length > 1;
  const PR = ui.ST === 'pr';

  const title = isMgr ? saisieLabel(u.role) : F.team ? TEAM[F.team].nom : F.grp || saisieLabel(u.role);
  const lede = isMgr
    ? open
      ? `${p.exam} salarié${s(p.exam)} examiné${s(p.exam)} sur ${p.n}. ${
          ph === 'saisie'
            ? `Transmettez avant le ${fL(c.trans)} ; vous pourrez encore ajuster jusqu’à la validation.`
            : 'Vous pouvez encore ajuster ce qui n’est pas validé.'
        }`
      : `${p.n} salariés dans votre équipe.`
    : `${p.n} salariés${multi ? ` sur ${tids.length} équipes` : `, équipe managée par ${TEAM[tids[0]]?.mgr || ''}`}. ${p.exam} examiné${s(p.exam)}, ${p.sent} mesure${s(p.sent)} en arbitrage, ${p.val} validée${s(p.val)}.`;

  const gfs: string[] = [...new Set(emps.filter((e) => !e.ns).map((e) => e.gf))]
    .sort((a, b) => a - b)
    .map(String)
    .concat(emps.some((e) => e.ns) ? ['NS'] : []);
  const cnt = (k: RowKey | '') => (k ? emps.filter((e) => stEmp(e.nni).k === k).length : emps.length);
  const DR = isMgr ? { crumb: null, kids: null } : drillUI(all);
  const setF = (k: keyof typeof F, v: string | boolean) => {
    (F as Record<string, string | boolean>)[k] = v;
    if (k === 'team') F.grp = F.team ? gOf(F.team) : '';
    emit();
  };
  const clear = () => {
    Object.assign(F, { q: '', gf: '', anc: '', st: '', al: false });
    emit();
  };
  const firstTodo = fl.find((e) => stEmp(e.nni).k === 'todo') || fl[0];
  // revue en cours : il reste des salariés à examiner pendant la saisie
  const review = isMgr && open && cnt('todo') > 0;

  return (
    <>
      {DR.crumb}
      <div className="head">
        <div>
          <h1>{title}</h1>
          <p className="lede">{lede}</p>
        </div>
        <div className="head-acts">
          {fl.length > 0 && (
            <button className={'btn' + (review && !send ? ' pri' : '')} onClick={() => openFiche(firstTodo.nni, ids)}>
              <Icon n="eye" s={18} />
              {review
                ? p.exam
                  ? 'Continuer la revue'
                  : 'Commencer la revue'
                : isMgr
                  ? 'Revoir salarié par salarié'
                  : 'Parcourir les fiches'}
            </button>
          )}
          {isMgr && open && send > 0 && (
            <button
              className="btn pri"
              onClick={() => {
                transmit(notify);
                emit();
              }}
            >
              <Icon n="send" s={18} />
              Transmettre {send} mesure{s(send)}
            </button>
          )}
          {isMgr && open && !send && p.sent + p.val + p.back > 0 && (
            <span className="ck">
              <Icon n="check" s={16} />
              Tout est transmis
            </span>
          )}
        </div>
      </div>

      {!open && (
        <div className="callout b">
          <Icon n="info" s={18} />
          <div>
            {c.statut === 'preparation'
              ? `${c.nom} est en préparation : les RH fixent le calendrier et les enveloppes. La saisie ouvrira le ${fL(c.ouv)}.`
              : `${c.nom} est clôturée : les données restent consultables, sans modification possible.`}
          </div>
        </div>
      )}
      {back > 0 && open && F.st !== 'back' && (
        <div className="callout w">
          <Icon n="back" s={18} />
          <div>
            {back === 1 ? 'Un salarié a une mesure renvoyée' : `${back} salariés ont une mesure renvoyée`} par la direction.
            Corrigez puis transmettez de nouveau.
          </div>
          <button className="btn sm" onClick={() => setF('st', 'back')}>
            Afficher
          </button>
        </div>
      )}

      {DR.kids}

      <EnvStrip ids={tids} sticky />

      <div className="bar" role="search" aria-label="Filtrer les salariés">
        <SearchField />
        {multi && (
          <label className="field" htmlFor="ft">
            Équipe
            <select id="ft" value={F.team} onChange={(e) => setF('team', e.target.value)}>
              <option value="">Toutes</option>
              {tids.map((id) => (
                <option key={id} value={id}>
                  {TEAM[id].nom}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field" htmlFor="fs">
          Où en est le salarié
          <select id="fs" value={F.st} onChange={(e) => setF('st', e.target.value)}>
            {ROWS.map(([k, l]) => (
              <option key={k} value={k} disabled={!!k && !cnt(k)}>
                {l} ({cnt(k)})
              </option>
            ))}
          </select>
        </label>
        <label className="field" htmlFor="fg">
          GF
          <select id="fg" value={F.gf} onChange={(e) => setF('gf', e.target.value)}>
            <option value="">Tous</option>
            {gfs.map((g) => (
              <option key={g} value={g}>
                {g === 'NS' ? 'Non statutaires' : g}
              </option>
            ))}
          </select>
        </label>
        <label className="field" htmlFor="fan">
          Ancienneté dans le GF
          <select id="fan" value={F.anc} onChange={(e) => setF('anc', e.target.value)}>
            {ANC.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="chk" htmlFor="fa">
          <input id="fa" type="checkbox" checked={F.al} onChange={(e) => setF('al', e.target.checked)} />
          Avec une alerte RH
        </label>
        {filtered && (
          <button className="btn quiet sm" onClick={clear}>
            Effacer les filtres
          </button>
        )}
      </div>

      <div className="tbl-h">
        <div className="seg" role="group" aria-label="Mesures affichées">
          <button
            aria-pressed={!PR}
            onClick={() => {
              ui.ST = 'av';
              emit();
            }}
          >
            Avancements
          </button>
          <button
            aria-pressed={PR}
            onClick={() => {
              ui.ST = 'pr';
              emit();
            }}
          >
            Primes
          </button>
        </div>
        <span className="count" aria-live="polite">
          {fl.length === emps.length ? `${emps.length} salariés` : `${fl.length} sur ${emps.length} salariés`}
        </span>
      </div>

      <div className="scroll">
        <table className="sai">
          <caption className="sr">
            {PR ? 'Primes proposées' : 'Avancements proposés'}, {fl.length} salariés
          </caption>
          <thead>
            {PR ? (
              <tr>
                <th className="stk">Salarié</th>
                <th className="r">
                  Fixe<span className="sub">annuel brut</span>
                </th>
                <th className="grp r">{TYPES.pp.lib}</th>
                <th className="r">Taux</th>
                <th className="r">{TYPES.pe.lib}</th>
                <th className="r">Taux</th>
                <th>Versement</th>
                <th className="grp">Où en est-il</th>
              </tr>
            ) : (
              <tr>
                <th className="stk">Salarié</th>
                <th className="r">
                  GF<span className="sub">ancienneté</span>
                </th>
                <th className="r">
                  NR<span className="sub">ancienneté</span>
                </th>
                <th className="r">
                  Fixe<span className="sub">annuel brut</span>
                </th>
                <th className="grp">NR individuels</th>
                <th>Changement de GF</th>
                <th>Après campagne</th>
                <th>Repères</th>
                <th className="grp">Où en est-il</th>
              </tr>
            )}
          </thead>
          <tbody>
            {fl.length ? (
              fl.map((e) =>
                PR ? (
                  <RowPr key={e.nni} e={e} list={ids} team={multi} />
                ) : (
                  <RowAv key={e.nni} e={e} list={ids} team={multi} />
                ),
              )
            ) : (
              <tr>
                <td colSpan={PR ? 7 : 9}>
                  <div className="empty">
                    <b>Aucun salarié ne correspond à ces filtres.</b>
                    <button className="btn sm" onClick={clear}>
                      Effacer les filtres
                    </button>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="note">
        {PR
          ? 'Les primes se calculent sur le fixe annuel brut avant les mesures de la campagne : saisir le montant recalcule le taux, et l’inverse. Les dates de versement se changent dans la fiche du salarié.'
          : `Un changement de GF ajoute 2 NR et consomme 2 unités de l’enveloppe NR. 1 NR vaut en moyenne ${fE(nrCost())} brut par an (${S.grid ? 'barème importé' : 'grille IEG au 1er janvier 2027'}, 13 mois). Les repères aident à décider, ils ne proposent rien d’eux-mêmes ; la date d’effet se change dans la fiche.`}
      </p>
    </>
  );
}
