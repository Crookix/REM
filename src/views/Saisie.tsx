import { useEffect, useRef, useState } from 'react';
import { CommitInput } from '../components/CommitInput';
import { RevSelect, canRev } from '../components/RevSelect';
import { hierarchy, selectedPath } from '../state/model';
import { changeScope, HomePath } from '../components/ScopePicker';
import { EnvStrip, Gauge } from '../components/Gauge';
import { Icon } from '../components/Icon';
import { DateField, ProfilBadge, MotSelect, PlageField, PriSelect } from '../components/MesureSelects';
import { Stepper } from '../components/Stepper';
import { fD, fE, fL, fP, frDec, ini, lc, num, plural as s } from '../domain/format';
import type { Employee, Measure, MontantType, MType } from '../domain/types';
import {
  alerteATraiter,
  alertOpen,
  disp,
  liveMeasures,
  enSaisie,
  libVerif,
  libMaternite,
  baisseMaternite,
  saisirMontant,
  verifMontant,
  ANC,
  ancGF,
  ancK,
  ancNR,
  camp,
  canEdit,
  E,
  env,
  gm,
  dateBloquee,
  dateMois,
  dateVide,
  gOf,
  hints,
  empAlerts,
  jddEur,
  jddOk,
  measuresOf,
  motifsRH,
  primeOk,
  motOf,
  refC,
  trancheEmp,
  voitMotifs,
  primeA1,
  Y,
  myTeams,
  newSit,
  dossier,
  phase,
  saisieFermee,
  saisieBloquee,
  progress,
  rate,
  baseLib,
  type RowKey,
  scopeEmps,
  scopeTeams,
  setVal,
  stEmp,
  TEAM,
  TYPES,
  libMesure,
  user,
  vv,
} from '../state/model';
import { emit, notify, openFiche, saisieLabel, ui } from '../state/ui';

const ROWS: [RowKey | '', string][] = [
  ['', 'Tous'],
  ['todo', 'À examiner'],
  ['none', 'Sans mesure'],
  ['draft', 'Brouillon'],
  ['sent', 'En validation'],
  ['back', 'À corriger'],
  ['mod', 'Modifié après envoi'],
  ['val', 'Validé'],
];

/** Le tableau est modifiable par le manager de l'équipe et par la direction. */
const EDITABLES: MType[] = ['nr', 'gf', 'ai', 'pp', 'pe', 'jd'];
/** Champs de saisie : managers et direction, et toute personne qui peut ajuster ce salarié
 *  (le chef de service qui a le dossier en main, par exemple). */
const typer = (n: string) => ['manager', 'dir'].includes(user().role) || EDITABLES.some((t) => canEdit(n, t));
const anc = (y: number) => (y < 1 ? '< 1 an' : `${Math.floor(y)} an${s(Math.floor(y))}`);

const commit = (n: string, t: MType, v: number | boolean) => {
  setVal(n, t, v, notify);
  emit();
};

function NextLevel({ids}:{ids:string[]}) {
  const path=selectedPath(), depth=path.length;
  const children=new Map<string,string[]>();
  for(const id of ids) {
    const n=hierarchy(id)[depth];
    if(!n) continue;
    const teams=children.get(n.key)||[];
    teams.push(id);
    children.set(n.key,teams);
  }
  if(!children.size) return null;
  return <div className="drill">{[...children.entries()].map(([key,teams])=>{
    const d=env(teams,'nr'),p=progress(teams),n=hierarchy(teams[0])[depth];
    return <button key={key} className="dcard" onClick={()=>changeScope([...path,key])}>
      <b>{n.name}</b>
      <span className="text-note">{p.exam} / {p.n} examinés · {d.prop} / {d.dot} NR</span>
      <Gauge d={d} u="nr" sm />
    </button>;
  })}</div>;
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
          <span className="text-note">
            {team ? TEAM[e.team].nom : e.poste}
          </span>
          <ProfilBadge n={e.nni} />
        </div>
      </div>
    </td>
  );
}

/** Écran étroit (téléphone) : vrai sous 600 px, suivi au redimensionnement. */
function useEtroit(px = 599) {
  const q = `(max-width: ${px}px)`;
  const [v, setV] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q),
      f = () => setV(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [q]);
  return v;
}

/** Résumé d'une proposition en une ligne : « +2 NR · RPC 1 500 € (2,4 %) ». */
function resume(n: string): string {
  const ms = liveMeasures(n);
  if (!ms.length) return 'Aucune mesure';
  return ms
    .map((m) => (['nr', 'rs', 'gf', 'jd'].includes(m.t) ? disp(m.t, m.val, n) : `${libMesure(n, m.t)} ${disp(m.t, m.val, n)}`))
    .join(' · ');
}

/** Sur téléphone, un salarié en carte ; la saisie se fait dans la fiche. */
function Carte({ e, list, team }: { e: Employee; list: string[]; team: boolean }) {
  return (
    <li className="carte">
      <div className="carte-h">
        <span className="av" aria-hidden="true">
          {ini(e.nom)}
        </span>
        <div>
          <b>{e.nom}</b>
          <span className="text-note">{team ? TEAM[e.team].nom : e.poste}</span>
          <ProfilBadge n={e.nni} />
        </div>
      </div>
      <Status n={e.nni} />
      <p className="carte-p">{resume(e.nni)}</p>
      <button className="btn sm" onClick={() => openFiche(e.nni, list)} aria-label={`Ouvrir la fiche de ${e.nom}`}>
        Ouvrir la fiche
      </button>
    </li>
  );
}

function Status({ n }: { n: string }) {
  const st = stEmp(n),
    op = measuresOf(n).filter(alertOpen).length;
  return (
    <div className="stcell">
      {canRev(n) && ['todo', 'none'].includes(st.k) ? (
        <RevSelect n={n} />
      ) : (
        <span className={'pill ' + st.c}>{st.l}</span>
      )}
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
function Euro({ e, t, label }: { e: Employee; t: MontantType; label: string }) {
  const n = e.nni,
    v = +vv(n, t) || 0,
    chk = verifMontant(n, t, v),
    mat = chk.niveau === 'ok' ? baisseMaternite(n, t, v) : null,
    id = `c-${n}-${t}`;
  if ((t === 'pp' || t === 'pe') && !primeOk(n, t) && !v)
    return (
      <span className="mut" title="Prime absente du profil du salarié">
        Hors profil
      </span>
    );
  const hint = (chk.niveau !== 'ok' || mat) && (
    <span className="hint w" id={id + '-chk'}>
      {chk.niveau !== 'ok' ? libVerif(n, t, chk) : libMaternite(n, t, mat!)}
    </span>
  );
  if (!typer(n))
    return (
      <>
        <span className="num">{v ? fE(v) : '–'}</span>
        {hint}
      </>
    );
  return (
    <>
      <CommitInput
        className={'cell w' + (v ? ' on' : '') + (hint ? ' chk' : '')}
        id={id}
        value={v || ''}
        disabled={!canEdit(n, t)}
        inputMode="decimal"
        aria-label={`${e.nom}, ${label}, en euros`}
        aria-describedby={hint ? id + '-chk' : undefined}
        onCommit={(x) => {
          saisirMontant(n, t, x, notify);
          emit();
        }}
      />
      {hint}
    </>
  );
}

/** JDD à verser, en jours (par demi-journée), pour les salariés dont le profil donne droit aux JDD. */
function Jdd({ e }: { e: Employee }) {
  const n = e.nni,
    v = +vv(n, 'jd') || 0;
  if (!jddOk(n) && !v)
    return (
      <span className="mut" title="Les JDD ne sont pas dans le profil du salarié">
        Hors profil
      </span>
    );
  const eur = v ? <span className="text-note">{fE(jddEur(n, v))}</span> : null;
  if (!typer(n))
    return (
      <>
        <span className="num">{v ? frDec(v) + ' j' : '–'}</span>
        {eur}
      </>
    );
  return (
    <>
      <CommitInput
        className={'cell w' + (v ? ' on' : '')}
        id={`c-${n}-jd`}
        value={v ? frDec(v) : ''}
        disabled={!canEdit(n, 'jd')}
        inputMode="decimal"
        aria-label={`${e.nom}, JDD à verser, en jours`}
        onCommit={(x) => commit(n, 'jd', Math.max(0, Math.round(num(x) * 2) / 2))}
      />
      {eur}
    </>
  );
}

/** Après campagne : nouveau NR (ou nouveau fixe) et gain annuel, avec la date d'effet si elle diffère. */
function After({ e }: { e: Employee }) {
  const n = e.nni,
    ns = newSit(n),
    gain = ns.fixe - e.fixe;
  if (!gain) return <span className="mut">–</span>;
  const m = gm(n, e.ns ? 'ai' : 'nr') || gm(n, 'gf');
  const late = m && m.date && m.date !== camp().effet;
  return (
    <>
      <span className="chg">{e.ns ? fE(ns.fixe) : `NR ${ns.nr}`}</span>
      <span className="delta">
        +{fE(gain)} par an{late ? `, dès le ${fD(m!.date)}` : m && !m.date ? ', date à saisir' : ''}
      </span>
    </>
  );
}

function RowAv({ e, list, team }: { e: Employee; list: string[]; team: boolean }) {
  const n = e.nni,
    ed = typer(n);
  if (e.ns) {
    const ai = +vv(n, 'ai') || 0;
    return (
      <tr>
        <Who e={e} list={list} team={team} />
        <td colSpan={2}>
          <span className="tag">Non statutaire</span>
          <span className="text-note">hors grille</span>
        </td>
        <td className="r num">{fE(e.fixe)}</td>
        <td className="grp" colSpan={2}>
          <div className="inl">
            <Euro e={e} t="ai" label={TYPES.ai.lib} />
            {(ai > 0 || typer(n)) && (
              <span className="text-note">{ai ? `+${fP(rate(n, ai))} du fixe` : 'Augmentation en € par an'}</span>
            )}
          </div>
          {ai > 0 &&
            (ed ? (
              <div className="inl">
                <MotSelect sm n={n} t="ai" id={`c-${n}-ai-t`} label={`${e.nom}, type d’augmentation`} />
                <PriSelect sm n={n} t="ai" id={`c-${n}-ai-p`} label={`${e.nom}, priorité de l’augmentation`} />
              </div>
            ) : (
              <span className="text-note">{sub(gm(n, 'ai')!)}</span>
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
        <span className="text-note">{anc(ancGF(n)!)}</span>
      </td>
      <td className="r num">
        {e.nr}
        <span className="text-note">{anc(ancNR(n)!)}</span>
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
                {(dateMois(gm(n, 'nr')) || dateVide(gm(n, 'nr'))) && (
                  <DateField
                    sm
                    mois={dateMois(gm(n, 'nr'))}
                    n={n}
                    types={['nr']}
                    id={`c-${n}-nr-d`}
                    label={`${e.nom}, date d’effet des NR`}
                    value={gm(n, 'nr')!.date}
                    disabled={!canEdit(n, 'nr') || dateBloquee(gm(n, 'nr'))}
                  />
                )}
              </>
            )}
          </>
        ) : (
          <span className={'num' + (nr ? ' chg' : ' mut')}>{nr ? `+${nr} NR` : '–'}</span>
        )}
        {!ed && nr > 0 && <span className="text-note">{sub(gm(n, 'nr')!)}</span>}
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
              <DateField
                sm
                mois={dateMois(gm(n, 'gf'))}
                n={n}
                types={['gf']}
                id={`c-${n}-gf-d`}
                label={`${e.nom}, date d’effet du changement de GF`}
                value={gm(n, 'gf')?.date || ''}
                disabled={!canEdit(n, 'gf') || dateBloquee(gm(n, 'gf'))}
              />
              <PlageField sm n={n} id={`c-${n}-gf-pl`} />
            </>
          ) : (
            <>
              <span className="text-note">{sub(gm(n, 'gf')!)}</span>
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
  const a = primeA1(n, t),
    d = !pct && gm(n, t)?.def;
  if (!a && !d) return null;
  return (
    <span className="text-note">
      {a ? `${Y() - 1} : ${pct ? fP(a.pct) : fE(a.eur)}` : ''}
      {d ? `${a ? ' · ' : ''}pré-remplie RH` : ''}
    </span>
  );
}

/** Taux d'une prime (sur la masse RVI ou PVPA, sinon le fixe), lié au montant en euros : modifier l'un recalcule l'autre. */
function Pct({ e, t, label }: { e: Employee; t: MontantType; label: string }) {
  const n = e.nni,
    v = +vv(n, t) || 0;
  if ((t === 'pp' || t === 'pe') && !primeOk(n, t) && !v) return <span className="mut">–</span>;
  if (!typer(n)) return <span className="num">{v ? fP(rate(n, v, t)) : '–'}</span>;
  return (
    <CommitInput
      className="cell pct"
      id={`c-${n}-${t}P`}
      value={v ? frDec(Math.round(rate(n, v, t) * 100) / 100) : ''}
      disabled={!canEdit(n, t)}
      inputMode="decimal"
      aria-label={`${e.nom}, ${label}, en pourcentage ${baseLib(n, t)}`}
      onCommit={(x) => {
        saisirMontant(n, t, x, notify, true);
        emit();
      }}
    />
  );
}

function RowPr({ e, list, team }: { e: Employee; list: string[]; team: boolean }) {
  const n = e.nni;
  const dt = (gm(n, 'pp') || gm(n, 'pe') || gm(n, 'jd'))?.date;
  return (
    <tr>
      <Who e={e} list={list} team={team} />
      <td className="r num">{fE(e.fixe)}</td>
      <td className="grp r">
        <Euro e={e} t="pp" label={libMesure(n, 'pp')} />
        {libMesure(n, 'pp') !== TYPES.pp.lib && <span className="text-note">{libMesure(n, 'pp')}</span>}
        <A1 n={n} t="pp" />
      </td>
      <td className="r">
        <Pct e={e} t="pp" label={`taux de ${lc(libMesure(n, 'pp'))}`} />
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
      <td className="grp r">
        <Jdd e={e} />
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
  const etroit = useEtroit();
  const u = user(),
    F = ui.F,
    c = camp(),
    ph = phase(),
    all = scopeTeams(),
    isMgr = enSaisie(u, all),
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
      (!F.age || trancheEmp(e.nni)?.code === F.age) &&
      (!F.al ||
        (F.al === 'rh'
          ? measuresOf(e.nni).some(alerteATraiter)
          : F.al === 'motif'
            ? motifsRH(e.nni).length > 0
            : empAlerts(e.nni).length > 0)),
  );
  const ids = fl.map((e) => e.nni);
  const p = progress(tids),
    open = c.statut === 'ouverte';
  const back = isMgr ? E.filter((e) => myTeams(u).includes(e.team) && stEmp(e.nni).k === 'back').length : 0;
  const filtered = !!(F.q || F.gf || F.anc || F.st || F.al || F.age);
  const multi = tids.length > 1;
  const drill = multi && !ui.SA && !filtered && !F.team && hierarchy(tids[0])[selectedPath().length] !== undefined;
  const PR = ui.ST === 'pr';

  const title = isMgr ? saisieLabel('manager') : F.team ? TEAM[F.team].nom : F.grp || saisieLabel(u.role);
  const lede = isMgr
    ? open
      ? `${p.exam} salarié${s(p.exam)} examiné${s(p.exam)} sur ${p.n}. ${
          tids.length && tids.every((t) => saisieFermee(t) && !dossier(t)?.reason)
            ? 'Saisie fermée.'
            : ph === 'saisie'
              ? `Transmission avant le ${fL(c.trans)}.`
              : 'Validation par équipe.'
        }`
      : `${p.n} salarié${s(p.n)} concerné${s(p.n)} par la campagne.`
    : `${p.n} salarié${s(p.n)} concerné${s(p.n)} par la campagne${multi ? ` sur ${tids.length} équipes` : `, équipe managée par ${TEAM[tids[0]]?.mgr || ''}`}. ${p.exam} examiné${s(p.exam)}, ${p.sent} mesure${s(p.sent)} en validation, ${p.val} validée${s(p.val)}.`;

  const gfs: string[] = [...new Set(emps.filter((e) => !e.ns).map((e) => e.gf))]
    .sort((a, b) => a - b)
    .map(String)
    .concat(emps.some((e) => e.ns) ? ['NS'] : []);
  const cnt = (k: RowKey | '') => (k ? emps.filter((e) => stEmp(e.nni).k === k).length : emps.length);

  const rh = voitMotifs();
  const setF = (k: keyof typeof F, v: string | boolean) => {
    (F as Record<string, string | boolean>)[k] = v;
    if (k === 'team') F.grp = F.team ? gOf(F.team) : '';
    emit();
  };
  const clear = () => {
    Object.assign(F, { q: '', gf: '', anc: '', st: '', al: '', age: '' });
    emit();
  };
  const todo = isMgr && open ? fl.find((e) => stEmp(e.nni).k === 'todo' && !saisieBloquee(e.team)) : undefined;
  const firstTodo = todo ?? fl[0];
  const review = !!todo;

  return (
    <>

      <div className="head">
        <div>
          <h1>{title}</h1>
          <p className="lede">{lede}</p>
        </div>
        <div className="head-acts">
          {fl.length > 0 && (
            <button className={'btn' + (review ? ' pri' : '')} onClick={() => openFiche(firstTodo.nni, ids)}>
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
            {back === 1 ? 'Un salarié a une mesure à corriger' : `${back} salariés ont une mesure à corriger`}.
            Corrigez les propositions puis transmettez à nouveau le dossier.
          </div>
          <button className="btn sm" onClick={() => setF('st', 'back')}>
            Voir les salariés concernés
          </button>
        </div>
      )}



      {(multi || selectedPath().length > 0) && <HomePath />}
      {multi && <NextLevel ids={tids} />}
      {drill && (
        <div className="callout b">
          <div>{emps.length} salariés dans ce périmètre.</div>
          <button
            className="btn sm"
            onClick={() => {
              ui.SA = true;
              emit();
            }}
          >
            Afficher tous les salariés
          </button>
        </div>
      )}
      <EnvStrip ids={tids} sticky />

      <div className="bar" role="search" aria-label="Filtrer les salariés">
        <SearchField />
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
        <label className="field" htmlFor="fa">
          Alertes
          <select id="fa" value={F.al} onChange={(e) => setF('al', e.target.value)}>
            <option value="">Toutes les situations</option>
            <option value="rh">Alerte RH à traiter</option>
            <option value="anc">Ancienneté à surveiller</option>
            {rh && <option value="motif">Signalement RH (bas salaire, butée…)</option>}
          </select>
        </label>
        {rh && (
          <label className="field" htmlFor="fage">
            Tranche d’âge
            <select id="fage" value={F.age} onChange={(e) => setF('age', e.target.value)}>
              <option value="">Toutes</option>
              {refC().ages.map((a) => (
                <option key={a.code} value={a.code}>
                  {a.lib}
                </option>
              ))}
            </select>
          </label>
        )}
        {filtered && (
          <button className="btn quiet sm" onClick={clear}>
            Effacer les filtres
          </button>
        )}
      </div>

      {!drill && etroit ? (
        <>
          <div className="tbl-h">
            <span className="count" aria-live="polite">
              {fl.length === emps.length ? `${emps.length} salariés` : `${fl.length} sur ${emps.length} salariés`}
            </span>
          </div>
          {fl.length ? (
            <ul className="cartes" aria-label="Salariés">
              {fl.map((e) => (
                <Carte key={e.nni} e={e} list={ids} team={multi} />
              ))}
            </ul>
          ) : (
            <div className="empty">
              <b>Aucun salarié ne correspond à ces filtres.</b>
              <button className="btn sm" onClick={clear}>
                Effacer les filtres
              </button>
            </div>
          )}
        </>
      ) : !drill && (
        <>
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
                  Fixe<span className="text-note">annuel brut</span>
                </th>
                <th className="grp r">{TYPES.pp.lib}</th>
                <th className="r">Taux</th>
                <th className="r">{TYPES.pe.lib}</th>
                <th className="r">Taux</th>
                <th className="grp r">
                  JDD<span className="text-note">en jours</span>
                </th>
                <th>Versement</th>
                <th className="grp">Où en est-il</th>
              </tr>
            ) : (
              <tr>
                <th className="stk">Salarié</th>
                <th className="r">
                  GF<span className="text-note">ancienneté</span>
                </th>
                <th className="r">
                  NR<span className="text-note">ancienneté</span>
                </th>
                <th className="r">
                  Fixe<span className="text-note">annuel brut</span>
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
                <td colSpan={9}>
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
        </>
      )}
    </>
  );
}
