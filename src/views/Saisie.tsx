import { useEffect, useRef, useState } from 'react';
import { CommitInput } from '../components/CommitInput';
import { Gauge, StatLine } from '../components/Gauge';
import { Icon } from '../components/Icon';
import { fAn, fD, fE, fL, fP, ini, num } from '../domain/format';
import type { Employee, MType } from '../domain/types';
import {
  alertOpen,
  alerts,
  ANC,
  ancGF,
  ancK,
  ancNR,
  camp,
  canEdit,
  E,
  EMP,
  ENTITE,
  env,
  masse,
  envKeys,
  ENVS,
  gm,
  gOf,
  hasNS,
  measuresOf,
  myTeams,
  newSit,
  nrCost,
  rate,
  S,
  scopeEmps,
  scopeTeams,
  setDate,
  setVal,
  stEmp,
  TEAM,
  transmit,
  TYPES,
  user,
  vv,
  Y,
} from '../state/model';
import { emit, notify, openFiche, ui } from '../state/ui';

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
      n = E.filter((e) => ids.includes(e.team)).length,
      tr = Object.values(S.m).filter((m) => ids.includes(EMP[m.nni]?.team) && m.st === 'transmise').length,
      over = d.prop > d.dot;
    return (
      <button key={k} className="dcard" onClick={() => go(k)}>
        <b>{nom}</b>
        <span className="sub">{sub}</span>
        <span className="dk">
          <span>
            <b className={over ? 'ov' : ''}>{d.prop}</b> NR sur {d.dot}
          </span>
          <span>{n} salariés</span>
          {tr > 0 && (
            <span>
              {tr} mesure{tr > 1 ? 's' : ''} à valider
            </span>
          )}
        </span>
        <span className="dbar">
          <i style={{ width: Math.min(100, d.dot ? (d.prop / d.dot) * 100 : 0) + '%' }} className={over ? 'ov' : ''} />
        </span>
      </button>
    );
  };
  let kids: React.ReactNode[] = [];
  if (lvl === 'top' && gs.length > 1)
    kids = gs.map((g) => {
      const ids = all.filter((t) => gOf(t) === g);
      return card('g:' + g, g, `${ids.length} équipe${ids.length > 1 ? 's' : ''}`, ids);
    });
  else if (lvl !== 'team') {
    const ids = all.filter((t) => !F.grp || gOf(t) === F.grp);
    kids = ids.map((t) => card('t:' + t, TEAM[t].nom, 'Manager : ' + TEAM[t].mgr, [t]));
  }
  const crumb = [
    <button key="top" className="lnk" onClick={() => go('top')} aria-current={lvl === 'top' ? 'page' : undefined}>
      {ENTITE}
    </button>,
  ];
  if (F.grp)
    crumb.push(
      <button key="g" className="lnk" onClick={() => go('g:' + F.grp)} aria-current={lvl === 'grp' ? 'page' : undefined}>
        {F.grp}
      </button>,
    );
  if (F.team) crumb.push(<span key="t" aria-current="page">{TEAM[F.team].nom}</span>);
  return {
    crumb: (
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
    ),
    kids: kids.length ? (
      <>
        <h2 className="dh2">{lvl === 'top' ? 'Par regroupement' : 'Par équipe'}</h2>
        <div className="drill">{kids}</div>
      </>
    ) : null,
  };
}

/** Recherche avec un léger délai, comme dans la maquette. */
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

function AlertCell({ n }: { n: string }) {
  const al = measuresOf(n).filter((m) => alerts(m).length),
    op = al.filter(alertOpen);
  if (op.length)
    return (
      <span className="al">
        <Icon n="alert" s={14} />
        {op.length} alerte{op.length > 1 ? 's' : ''}
      </span>
    );
  if (al.length) return <span className="al off">Alerte outrepassée</span>;
  return <span className="mut">–</span>;
}

function Cell({
  e,
  f,
  t,
  val,
  cls,
  label,
  onCommit,
}: {
  e: Employee;
  f: string;
  t: MType;
  val: string | number;
  cls: string;
  label?: string;
  onCommit: (v: string) => void;
}) {
  const n = e.nni,
    m = gm(n, t);
  if (!['manager', 'dir'].includes(user().role)) return <span className="num">{val || '–'}</span>;
  return (
    <CommitInput
      className={'cell ' + cls}
      id={`c-${n}-${f}`}
      value={val}
      disabled={!canEdit(n, t)}
      inputMode="decimal"
      aria-label={`${e.nom}, ${label || TYPES[t].lib}${m && m.st === 'validee' ? ', validée' : ''}`}
      onCommit={onCommit}
    />
  );
}

const commit = (n: string, t: MType, v: number | boolean) => {
  setVal(n, t, v, notify);
  emit();
};
const commitDate = (n: string, types: MType[], d: string) => {
  setDate(n, types, d, notify);
  emit();
};

function DateCell({ e, types, label }: { e: Employee; types: MType[]; label: string }) {
  const n = e.nni,
    av = types.map((t) => gm(n, t)).find(Boolean);
  const ro = !['manager', 'dir'].includes(user().role);
  if (ro) return <span className="num">{av ? fD(av.date) : '–'}</span>;
  const ed = !!av && types.some((t) => canEdit(n, t));
  return (
    <input
      type="date"
      className="cell d"
      id={`c-${n}-date`}
      value={av ? av.date : ''}
      min={`${Y()}-01-01`}
      max={`${Y()}-12-31`}
      disabled={!ed}
      aria-label={`${e.nom}, ${label}`}
      onChange={(ev) => commitDate(n, types, ev.target.value)}
    />
  );
}

function Who({ e }: { e: Employee }) {
  return (
    <td className="stk">
      <div className="who2">
        <span className="av" aria-hidden="true">
          {ini(e.nom)}
        </span>
        <div>
          <button className="nm" onClick={() => openFiche(e.nni)}>
            {e.nom}
          </button>
          <span className="sub">
            {e.nni}, {e.poste}
          </span>
        </div>
      </div>
    </td>
  );
}

function PrimeCells({ e }: { e: Employee }) {
  const n = e.nni,
    pp = +vv(n, 'pp');
  return (
    <>
      <td className="grp r">
        <Cell e={e} f="ppE" t="pp" val={pp || ''} cls="w" onCommit={(v) => commit(n, 'pp', Math.max(0, Math.round(num(v))))} />
      </td>
      <td className="r">
        <Cell
          e={e}
          f="ppP"
          t="pp"
          val={pp ? String(Math.round(rate(n, pp) * 100) / 100).replace('.', ',') : ''}
          cls=""
          label="taux de prime de performance"
          onCommit={(v) => commit(n, 'pp', Math.max(0, Math.round((e.fixe * num(v)) / 100)))}
        />
      </td>
      <td className="r">
        <Cell
          e={e}
          f="peE"
          t="pe"
          val={+vv(n, 'pe') || ''}
          cls="w"
          onCommit={(v) => commit(n, 'pe', Math.max(0, Math.round(num(v))))}
        />
      </td>
      <td className="grp">
        <span className={'pill ' + stEmp(n).c}>{stEmp(n).l}</span>
      </td>
      <td>
        <AlertCell n={n} />
      </td>
    </>
  );
}

function Row({ e }: { e: Employee }) {
  if (e.ns) return <RowNS e={e} />;
  const n = e.nni,
    ns = newSit(n),
    ro = !['manager', 'dir'].includes(user().role),
    gfv = !!vv(n, 'gf');
  const ag = ancGF(n)!,
    an = ancNR(n)!;
  return (
    <tr>
      <Who e={e} />
      <td className="r num">
        {e.gf}
        <span className="sub" title="Ancienneté dans le GF">
          {ag < 1 ? '< 1 an' : fAn(ag)}
        </span>
      </td>
      <td className="r num">
        {e.nr}
        <span className="sub" title="Ancienneté dans le NR">
          {an < 1 ? '< 1 an' : fAn(an)}
        </span>
      </td>
      <td className="r num">{fE(e.fixe)}</td>
      <td className="grp r">
        <Cell
          e={e}
          f="nr"
          t="nr"
          val={+vv(n, 'nr') || 0}
          cls=""
          onCommit={(v) => commit(n, 'nr', Math.max(0, Math.min(5, Math.round(num(v)))))}
        />
      </td>
      <td>
        {ro ? (
          gfv ? (
            `GF ${e.gf + 1}`
          ) : (
            '–'
          )
        ) : (
          <label className="gfc">
            <input
              type="checkbox"
              id={`c-${n}-gf`}
              checked={gfv}
              disabled={!canEdit(n, 'gf')}
              onChange={(ev) => commit(n, 'gf', ev.target.checked)}
            />
            GF {e.gf + 1}
          </label>
        )}
      </td>
      <td>
        <DateCell e={e} types={['nr', 'gf']} label="date d’effet de l’avancement" />
      </td>
      <td className={'r num ' + (ns.u ? 'chg' : '')}>
        {ns.nr}
        {ns.u > 0 && <span className="delta">+{ns.u} NR</span>}
      </td>
      <td className={'r num ' + (ns.u ? 'chg' : '')}>
        {fE(ns.fixe)}
        {ns.u > 0 && <span className="delta">+{fE(ns.fixe - e.fixe)}</span>}
      </td>
      <PrimeCells e={e} />
    </tr>
  );
}

/** Ligne d'un salarié non statutaire : pas de GF ni de NR, une augmentation en €. */
function RowNS({ e }: { e: Employee }) {
  const n = e.nni,
    ns = newSit(n),
    ai = +vv(n, 'ai');
  return (
    <tr className="nsr">
      <Who e={e} />
      <td className="r" colSpan={2}>
        <span className="tag">Non statutaire</span>
        <span className="sub">hors grille</span>
      </td>
      <td className="r num">{fE(e.fixe)}</td>
      <td className="grp r" colSpan={2}>
        <Cell e={e} f="aiE" t="ai" val={ai || ''} cls="w" onCommit={(v) => commit(n, 'ai', Math.max(0, Math.round(num(v)) || 0))} />
        <span className="sub">{ai ? '+' + fP(rate(n, ai)) + ' du fixe' : 'Augmentation individuelle, €/an'}</span>
      </td>
      <td>
        <DateCell e={e} types={['ai']} label="date d’effet de l’augmentation" />
      </td>
      <td className="r mut">–</td>
      <td className={'r num ' + (ai ? 'chg' : '')}>
        {fE(ns.fixe)}
        {ai > 0 && <span className="delta">+{fE(ai)}</span>}
      </td>
      <PrimeCells e={e} />
    </tr>
  );
}

export function Saisie() {
  const u = user(),
    F = ui.F,
    c = camp(),
    all = scopeTeams(),
    tids = all.filter((t) => (F.team ? t === F.team : !F.grp || gOf(t) === F.grp)),
    emps = scopeEmps().filter((e) => tids.includes(e.team));
  const fl = emps.filter(
    (e) =>
      (!F.q || (e.nom + ' ' + e.nni).toLowerCase().includes(F.q.toLowerCase())) &&
      (!F.team || e.team === F.team) &&
      (!F.gf || (F.gf === 'NS' ? e.ns : String(e.gf) === F.gf && !e.ns)) &&
      (!F.anc || (!e.ns && ancK(ancGF(e.nni)!) === F.anc)) &&
      (!F.st || stEmp(e.nni).l === F.st) &&
      (!F.al || measuresOf(e.nni).some(alertOpen)),
  );
  const toSend =
    u.role === 'manager'
      ? Object.values(S.m).filter(
          (m) => myTeams(u).includes(EMP[m.nni]?.team) && (m.st === 'brouillon' || m.st === 'renvoyee') && m.val,
        ).length
      : 0;
  const nrE = env(tids, 'nr');
  const title = u.role === 'manager' ? `Bonjour ${u.nom.split(' ')[0]}` : F.team ? TEAM[F.team].nom : F.grp || c.nom;
  const lede =
    c.statut !== 'ouverte'
      ? `${emps.length} salariés${tids.length > 1 ? ` sur ${tids.length} équipes` : u.role === 'manager' ? ' dans votre équipe' : ' dans cette équipe'}.`
      : u.role === 'manager'
        ? `${emps.length} salariés dans votre équipe. Transmettez vos propositions avant le ${fL(c.trans)} ; vous pourrez encore les ajuster jusqu’à leur validation.`
        : `${tids.length > 1 ? `${emps.length} salariés sur ${tids.length} équipes` : `${emps.length} salariés dans cette équipe, managée par ${(TEAM[tids[0]] || { mgr: '' }).mgr}`}. Les propositions se transmettent jusqu’au ${fL(c.trans)}.`;
  const gfs: string[] = [...new Set(emps.filter((e) => !e.ns).map((e) => e.gf))]
    .sort((a, b) => a - b)
    .map(String)
    .concat(emps.some((e) => e.ns) ? ['NS'] : []);
  const sts = [...new Set(emps.map((e) => stEmp(e.nni).l))];
  const DR = u.role === 'manager' ? { crumb: null, kids: null } : drillUI(all);
  const setF = (k: keyof typeof F, v: string | boolean) => {
    (F as Record<string, string | boolean>)[k] = v;
    if (k === 'team') F.grp = F.team ? gOf(F.team) : '';
    emit();
  };
  return (
    <>
      {DR.crumb}
      <div className="head">
        <div>
          <h1>{title}</h1>
          <p className="lede">{lede}</p>
        </div>
        {u.role === 'manager' && c.statut === 'ouverte' && (
          <div style={{ textAlign: 'right' }}>
            <button
              className="btn pri"
              disabled={!toSend}
              onClick={() => {
                transmit(notify);
                emit();
              }}
            >
              Transmettre à la direction{toSend ? ` (${toSend})` : ''}
            </button>
            <div className="mut" style={{ fontSize: 13, marginTop: 4 }}>
              {toSend ? 'Brouillons et mesures renvoyées' : 'Tout est transmis'}
            </div>
          </div>
        )}
      </div>
      {DR.kids}
      {c.statut !== 'ouverte' && (
        <div className="callout b">
          <Icon n="info" s={18} />
          <div>
            {c.statut === 'preparation'
              ? `${c.nom} est en préparation : les RH fixent le calendrier et les enveloppes. La saisie ouvrira le ${fL(c.ouv)}.`
              : `${c.nom} est clôturée : les données sont consultables en lecture seule.`}
          </div>
        </div>
      )}
      {nrE.prop > nrE.dot && u.role === 'manager' && c.statut === 'ouverte' && (
        <div className="callout">
          <Icon n="alert" s={18} />
          <div>
            Vous proposez {nrE.prop} NR pour une enveloppe de {nrE.dot}. Vous pouvez transmettre quand même : la
            direction verra le dépassement au moment de l’arbitrage.
          </div>
        </div>
      )}
      {(() => {
        const d = env(tids, 'gl'),
          M = tids.reduce((a, t) => a + masse(t), 0);
        return (
          <div className="glob">
            <div>
              <div className="ilab">{ENVS.gl.lib}</div>
              <div className="ifig">
                {fE(d.prop)}
                <small> sur {fE(d.dot)}</small>
              </div>
              <p className="gsub">
                {fP((d.prop / (M || 1)) * 100)} de la masse salariale proposés, pour {fP((d.dot / (M || 1)) * 100)} prévus.
                Regroupe en année pleine les NR et GF des statutaires et les augmentations des non statutaires.
              </p>
              <StatLine d={d} u="eur" />
            </div>
            <div className="gg">
              <Gauge d={d} u="eur" />
            </div>
          </div>
        );
      })()}
      <div className={'inst ' + (hasNS(tids) ? 'i4' : '')}>
        {envKeys(tids).map((k) => {
          const d = env(tids, k),
            u2 = ENVS[k].u;
          return (
            <div key={k}>
              <div className="ilab">{ENVS[k].lib}</div>
              <div className="ifig">
                {u2 === 'nr' ? (
                  <>
                    {d.prop}
                    <small> sur {d.dot} NR</small>
                  </>
                ) : (
                  <>
                    {fE(d.prop)}
                    <small> sur {fE(d.dot)}</small>
                  </>
                )}
              </div>
              <StatLine d={d} u={u2} />
              <Gauge d={d} u={u2} />
            </div>
          );
        })}
      </div>
      <div className="bar" role="search">
        <SearchField />
        {tids.length > 1 && (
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
        <label className="field" htmlFor="fs">
          Statut
          <select id="fs" value={F.st} onChange={(e) => setF('st', e.target.value)}>
            <option value="">Tous</option>
            {sts.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="chk" htmlFor="fa">
          <input id="fa" type="checkbox" checked={F.al} onChange={(e) => setF('al', e.target.checked)} />
          Avec une alerte RH
        </label>
        <span className="count">
          {fl.length} sur {emps.length} salariés
        </span>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th className="stk">Salarié</th>
              <th className="r">GF</th>
              <th className="r">NR</th>
              <th className="r">Fixe annuel brut</th>
              <th className="grp r">NR individuels</th>
              <th>Chgt de GF</th>
              <th>Effet avancement</th>
              <th className="r">Nouveau NR</th>
              <th className="r">Nouveau fixe</th>
              <th className="grp r">Prime perf. €</th>
              <th className="r">Taux</th>
              <th className="r">Prime except. €</th>
              <th className="grp">Statut</th>
              <th>Contrôle RH</th>
            </tr>
          </thead>
          <tbody>
            {fl.length ? (
              fl.map((e) => <Row key={e.nni} e={e} />)
            ) : (
              <tr>
                <td colSpan={14}>
                  <div className="empty">
                    <b>Aucun salarié ne correspond à ces filtres.</b>Retirez un filtre pour revoir toute l’équipe.
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="note">
        Un changement de GF ajoute automatiquement 2 NR et consomme 2 unités. Les primes se calculent sur le fixe annuel
        brut avant les mesures de la campagne : un avancement ne change pas leur assiette. Grille IEG au 1er janvier
        2027, sur 13 mois : 1 NR vaut en moyenne {fE(nrCost())} brut annuel.
      </p>
    </>
  );
}
