import { useEffect, useRef, useState } from 'react';
import { Actions, hasActions } from '../components/Actions';
import { AgeChart, EvoChart } from '../components/Charts';
import { CommitInput } from '../components/CommitInput';
import { Icon } from '../components/Icon';
import { Stepper } from '../components/Stepper';
import { fAn, fD, fE, fP, frDec, ini, num, plural as s, lc } from '../domain/format';
import { ECHL, MOIS, mens } from '../domain/grille';
import type { Employee, Measure, MType } from '../domain/types';
import {
  age,
  alerts,
  ancGF,
  ancNR,
  anonPts,
  camp,
  canEdit,
  E,
  EMP,
  ENVS,
  examined,
  gm,
  hints,
  hist5,
  inScope,
  isMod,
  isRev,
  liveMeasures,
  measuresOf,
  myTeams,
  newSit,
  progress,
  rate,
  S,
  scopeEmps,
  setComment,
  setDate,
  setRev,
  setVal,
  stEmp,
  stM,
  TEAM,
  toSend,
  transmit,
  TYPES,
  user,
  vv,
  Y,
} from '../state/model';
import { emit, notify, openFiche, ui } from '../state/ui';
import { prepareAnnonce } from './annonce';

const first = (nom: string) => nom.split(' ')[0];
const commit = (n: string, t: MType, v: number | boolean) => {
  setVal(n, t, v, notify);
  emit();
};
/** Peut saisir : le manager de l'équipe, ou la direction. */
const editorOf = (e: Employee) => {
  const u = user();
  return (u.role === 'manager' && myTeams(u).includes(e.team)) || u.role === 'dir';
};

/* ---------- situation ---------- */

function AncNote({ n }: { n: string }) {
  const e = EMP[n];
  if (e.ns) return null;
  const p = scopeEmps()
    .filter((x) => !x.ns && x.gf === e.gf && x.nni !== n)
    .map((x) => ancGF(x.nni)!)
    .sort((a, b) => a - b);
  if (p.length < 2) return null;
  const med = p[Math.floor((p.length - 1) / 2)],
    a = ancGF(n)!,
    d = a - med;
  return (
    <p className="note mt0">
      {first(e.nom)} est en GF {e.gf} depuis {fAn(a)}. Les {p.length} autres salariés du périmètre en GF {e.gf} y sont
      depuis {fAn(med)} en médiane
      {Math.abs(d) >= 2 ? `, soit ${d > 0 ? 'plus longtemps' : 'moins longtemps'} de ${fAn(Math.abs(d))}` : ''}.
    </p>
  );
}

function Situation({ e }: { e: Employee }) {
  const n = e.nni;
  const mensuel = e.ns || e.masse ? e.fixe / MOIS : mens(e.nr, e.ech) * (e.coeff || 1);
  const mStr = (Math.round(mensuel * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €';
  if (e.ns)
    return (
      <dl className="kv">
        <div>
          <dt>Statut</dt>
          <dd>
            Non statutaire<span className="delta">hors grille, sans GF ni NR</span>
          </dd>
        </div>
        <div>
          <dt>Âge</dt>
          <dd>{age(n)} ans</dd>
        </div>
        <div>
          <dt>Mensuel brut</dt>
          <dd>{mStr}</dd>
        </div>
        <div>
          <dt>Fixe annuel brut</dt>
          <dd>{fE(e.fixe)}</dd>
        </div>
      </dl>
    );
  return (
    <dl className="kv">
      <div>
        <dt>GF</dt>
        <dd>
          {e.gf}
          <span className="delta">depuis {fAn(ancGF(n)!)}</span>
        </dd>
      </div>
      <div>
        <dt>NR</dt>
        <dd>
          {e.nr}
          <span className="delta">depuis {fAn(ancNR(n)!)}</span>
        </dd>
      </div>
      <div>
        <dt>Âge</dt>
        <dd>
          {age(n)} ans<span className="delta">échelon {e.ech}, {ECHL[e.ech - 4]}</span>
        </dd>
      </div>
      <div>
        <dt>Mensuel brut</dt>
        <dd>{mStr}</dd>
      </div>
      <div>
        <dt>Fixe annuel brut</dt>
        <dd>
          {fE(e.fixe)}
          <span className="delta">sur 13 mois</span>
        </dd>
      </div>
    </dl>
  );
}

function FicheRH({ e }: { e: Employee }) {
  if (!S.imp) return null;
  const pc = (v: number | null | undefined) =>
    v == null ? null : (Math.round(v * 1000) / 10).toLocaleString('fr-FR') + ' %';
  const it = (
    [
      ['Position M3E', e.m3e],
      ['Collège', e.college],
      ['Temps de travail', e.coeff && e.coeff !== 1 ? pc(e.coeff) : null],
      ['Dispositif de RVI', e.rvid],
      ['RVI A-1', e.rvim != null ? fE(e.rvim) + (e.rvit != null ? ' (' + pc(e.rvit) + ')' : '') : null],
      ['PVPA A-1', e.pvm != null ? fE(e.pvm) + (e.pvt != null ? ' (' + pc(e.pvt) + ')' : '') : null],
      ['Absences', e.abs],
      ['Commentaire RH', e.com],
    ] as [string, string | null | undefined][]
  ).filter((x) => x[1]);
  if (!it.length) return null;
  return (
    <section aria-labelledby="h-rh">
      <h3 id="h-rh">Dans l’extraction RH</h3>
      <dl className="kv">
        {it.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{String(v)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ---------- proposition ---------- */

/** Date enregistrée à la sortie du champ : la saisie au clavier passe par des dates partielles. */
function DateField({
  id,
  value,
  types,
  n,
  disabled,
}: {
  id: string;
  value: string;
  types: MType[];
  n: string;
  disabled: boolean;
}) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const lo = `${Y()}-01-01`,
    hi = `${Y()}-12-31`;
  const save = () => {
    if (v === value) return;
    if (!v || v < lo || v > hi) {
      setV(value);
      notify(`Choisissez une date en ${Y()}.`);
      return;
    }
    setDate(n, types, v, notify);
    emit();
  };
  return (
    <input
      type="date"
      className="cell d"
      id={id}
      value={v}
      min={lo}
      max={hi}
      disabled={disabled}
      onChange={(e) => setV(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === 'Enter' && save()}
    />
  );
}

function EuroField({ e, t, id, label }: { e: Employee; t: MType; id: string; label: string }) {
  const n = e.nni,
    v = +vv(n, t) || 0;
  return (
    <span className="row">
      <CommitInput
        className={'cell w' + (v ? ' on' : '')}
        id={id}
        value={v || ''}
        disabled={!canEdit(n, t)}
        inputMode="decimal"
        aria-label={`${label} pour ${e.nom}, en euros`}
        onCommit={(x) => commit(n, t, Math.max(0, Math.round(num(x))))}
      />
      <span className="unit">€</span>
    </span>
  );
}

function Proposition({ e }: { e: Employee }) {
  const n = e.nni,
    u = user(),
    c = camp(),
    open = c.statut === 'ouverte',
    own = u.role === 'manager' && myTeams(u).includes(e.team),
    ed = editorOf(e),
    ns = newSit(n),
    st = stEmp(n),
    live = liveMeasures(n);
  const back = live.filter((m) => m.st === 'renvoyee' && m.ret);
  const nr = +vv(n, 'nr') || 0,
    gfv = !!vv(n, 'gf'),
    pp = +vv(n, 'pp') || 0,
    pe = +vv(n, 'pe') || 0,
    ai = +vv(n, 'ai') || 0;
  const avT: MType[] = e.ns ? ['ai'] : ['nr', 'gf'];
  const avM = avT.map((t) => gm(n, t)).find(Boolean),
    prM = gm(n, 'pp') || gm(n, 'pe');
  const gain = ns.fixe - e.fixe;
  const val = live.filter((m) => m.st === 'validee').length;

  const res = (
    <div className="res" aria-live="polite">
      <span className="mut">Après campagne</span>
      {gain ? (
        <>
          {!e.ns && (
            <span>
              {ns.gf !== e.gf && (
                <>
                  GF <b>{e.gf} à {ns.gf}</b>,{' '}
                </>
              )}
              NR <b>{e.nr} à {ns.nr}</b>
            </span>
          )}
          <span>
            Fixe <b>{fE(ns.fixe)}</b> <span className="mut">(+{fE(gain)}, +{fP((gain / e.fixe) * 100)})</span>
          </span>
        </>
      ) : (
        <span>Fixe inchangé</span>
      )}
      {pp + pe > 0 && (
        <span>
          Primes <b>{fE(pp + pe)}</b>
        </span>
      )}
    </div>
  );

  if (!ed)
    return (
      <section className="prop" aria-labelledby="h-prop">
        <div className="prop-h">
          <h3 id="h-prop">Proposition du manager</h3>
          <span className={'pill ' + st.c}>{st.l}</span>
        </div>
        {live.length ? (
          <dl className="kv mt0">
            {live.map((m) => (
              <div key={m.t}>
                <dt>{TYPES[m.t].lib}</dt>
                <dd>
                  {m.t === 'gf' ? `GF ${e.gf} à ${e.gf + 1}` : m.t === 'nr' ? `+${m.val} NR` : fE(+m.val)}
                  <span className="delta">effet le {fD(m.date)}</span>
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mut mt0">
            {isRev(n) ? 'Examiné par le manager : pas de mesure cette année.' : 'Le manager n’a pas encore examiné ce salarié.'}
          </p>
        )}
        {res}
      </section>
    );

  return (
    <section className="prop" aria-labelledby="h-prop">
      <div className="prop-h">
        <h3 id="h-prop">{own ? 'Votre proposition' : 'Proposition'}</h3>
        <span className={'pill ' + st.c}>{st.l}</span>
      </div>
      {back.map((m) => (
        <div className="callout w" key={m.t}>
          <Icon n="back" s={18} />
          <div>
            <b>La direction demande une correction</b> sur {lc(TYPES[m.t].lib)} : « {m.ret} »
          </div>
        </div>
      ))}
      {!open && (
        <p className="note mt0 lockn">
          <Icon n="lock" s={14} />
          La saisie n’est pas ouverte : rien n’est modifiable.
        </p>
      )}
      {open && val > 0 && (
        <p className="note mt0 lockn">
          <Icon n="lock" s={14} />
          {val === live.length ? 'Toutes les mesures sont validées' : `${val} mesure${s(val)} validée${s(val)}`} : plus
          modifiable{val > 1 ? 's' : ''} par le manager.
        </p>
      )}

      <div className="prop-g">
        {e.ns ? (
          <div className="pf">
            <label htmlFor="p-ai">{TYPES.ai.lib}</label>
            <EuroField e={e} t="ai" id="p-ai" label={TYPES.ai.lib} />
            <span className="sub">{ai ? `+${fP(rate(n, ai))} du fixe, par an` : 'Montant annuel brut, hors grille'}</span>
          </div>
        ) : (
          <>
            <div className="pf">
              <label htmlFor="p-nr">NR individuels</label>
              <Stepper
                id="p-nr"
                big
                value={nr}
                disabled={!canEdit(n, 'nr')}
                label={`NR individuels pour ${e.nom}`}
                onCommit={(v) => commit(n, 'nr', v)}
              />
              <span className="sub">de 0 à 5, 1 unité d’enveloppe par NR</span>
            </div>
            <div className="pf">
              <span>Changement de GF</span>
              <label className="chk" htmlFor="p-gf">
                <input
                  type="checkbox"
                  id="p-gf"
                  checked={gfv}
                  disabled={!canEdit(n, 'gf')}
                  onChange={(ev) => commit(n, 'gf', ev.target.checked)}
                />
                Passer en GF {e.gf + 1}
              </label>
              <span className="sub">ajoute 2 NR, soit 2 unités</span>
            </div>
          </>
        )}
        <div className="pf">
          <label htmlFor="p-d1">Date d’effet</label>
          <DateField
            id="p-d1"
            n={n}
            types={avT}
            value={avM ? avM.date : c.effet}
            disabled={!avM || !avT.some((t) => canEdit(n, t))}
          />
          <span className="sub">{avM ? 'proratisée au jour dans l’année' : 'après une proposition'}</span>
        </div>
      </div>

      <h4 className="prop-sub">Primes</h4>
      <div className="prop-g">
        <div className="pf">
          <label htmlFor="p-pp">{TYPES.pp.lib}</label>
          <EuroField e={e} t="pp" id="p-pp" label={TYPES.pp.lib} />
        </div>
        <div className="pf">
          <label htmlFor="p-ppt">Taux</label>
          <span className="row">
            <CommitInput
              className="cell pct"
              id="p-ppt"
              value={pp ? frDec(Math.round(rate(n, pp) * 100) / 100) : ''}
              disabled={!canEdit(n, 'pp')}
              inputMode="decimal"
              aria-label={`Taux de prime de performance pour ${e.nom}, en pourcentage du fixe`}
              onCommit={(v) => commit(n, 'pp', Math.max(0, Math.round((e.fixe * num(v)) / 100)))}
            />
            <span className="unit">% du fixe</span>
          </span>
        </div>
        <div className="pf">
          <label htmlFor="p-pe">{TYPES.pe.lib}</label>
          <EuroField e={e} t="pe" id="p-pe" label={TYPES.pe.lib} />
        </div>
        <div className="pf">
          <label htmlFor="p-d2">Versement</label>
          <DateField
            id="p-d2"
            n={n}
            types={['pp', 'pe']}
            value={prM ? prM.date : c.effetPrime}
            disabled={!prM || !(['pp', 'pe'] as MType[]).some((t) => canEdit(n, t))}
          />
        </div>
      </div>

      {res}

      {own && open && !live.length && (
        <label className="chk rev" htmlFor="p-rev">
          <input
            type="checkbox"
            id="p-rev"
            checked={isRev(n)}
            onChange={(ev) => {
              setRev(n, ev.target.checked, notify);
              emit();
            }}
          />
          Pas de mesure pour {first(e.nom)} cette année
        </label>
      )}
      {u.role === 'dir' && open && (
        <p className="note">Vos modifications sont tracées comme décisions de la direction et visibles du manager.</p>
      )}
    </section>
  );
}

/* ---------- décisions et contrôles ---------- */

function MBlock({ m }: { m: Measure }) {
  const s2 = stM(m),
    a = alerts(m);
  return (
    <div className="ms">
      <div className="l1">
        <b>{TYPES[m.t].lib}</b>
        <span className="num">{m.t === 'gf' ? `GF ${EMP[m.nni].gf} à ${EMP[m.nni].gf + 1}` : m.t === 'nr' ? `+${m.val} NR` : fE(+m.val)}</span>
        <span className={'pill ' + s2.c}>{s2.l}</span>
      </div>
      <div className="l2">
        <span className="mut">Effet le {fD(m.date)}</span>
        {isMod(m) && (
          <span className="before">
            Transmis : {m.t === 'gf' ? (m.sent ? 'oui' : 'non') : m.t === 'nr' ? `+${m.sent} NR` : fE(+(m.sent || 0))}
          </span>
        )}
      </div>
      {m.ret && m.st === 'renvoyee' && (
        <div className="alr">
          <b>Renvoyée par la direction :</b> {m.ret}
        </div>
      )}
      {a.length ? (
        <div className={'alr ' + (m.ovr ? 'ov' : '')}>
          {m.ovr ? (
            <>
              <b>Alerte outrepassée par {m.ovr.by} :</b> {m.ovr.j}
              <br />
              <span className="mut">{a.join(' ')}</span>
            </>
          ) : (
            <>
              <b>Alerte RH :</b> {a.join(' ')}
            </>
          )}
        </div>
      ) : m.rhOk ? (
        <div className="l2">
          <span className="ck">
            <Icon n="check" s={14} /> Contrôle RH conforme
          </span>
        </div>
      ) : null}
      {hasActions(m) && (
        <div className="acts">
          <Actions m={m} inFiche />
        </div>
      )}
    </div>
  );
}

function Decisions({ e }: { e: Employee }) {
  const n = e.nni,
    u = user(),
    ms = measuresOf(n).filter((m) => m.val || m.sent);
  const shown = ms.filter((m) => m.st !== 'brouillon' || alerts(m).length || u.role === 'dir' || u.role === 'rh');
  if (!shown.length) return null;
  const own = u.role === 'manager' && myTeams(u).includes(e.team);
  const val = ms.some((m) => m.st === 'validee');
  return (
    <section aria-labelledby="h-dec">
      <div className="sec-h">
        <h3 id="h-dec">Décisions et contrôles</h3>
        {own && val && (
          <button className="btn sm" onClick={() => prepareAnnonce(n)}>
            Préparer l’annonce
          </button>
        )}
      </div>
      {shown.map((m) => (
        <MBlock key={m.t} m={m} />
      ))}
    </section>
  );
}

/* ---------- commentaire ---------- */

function CommentArea({ value, onCommit }: { value: string; onCommit: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <textarea
      id="com"
      aria-describedby="com-h"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== value && onCommit(v)}
    />
  );
}

function Comment({ e }: { e: Employee }) {
  const n = e.nni,
    u = user(),
    can = u.role === 'manager' && myTeams(u).includes(e.team);
  return (
    <section aria-labelledby="h-com">
      <h3 id="h-com">{can ? 'Ce qui motive votre proposition' : 'Commentaire du manager'}</h3>
      {can ? (
        <>
          <p className="note mt0" id="com-h">
            Visible par la direction et les RH, et repris dans le texte d’annonce.
          </p>
          <label htmlFor="com" className="sr">
            Commentaire pour {e.nom}
          </label>
          <CommentArea value={S.com[n] || ''} onCommit={(v) => setComment(n, v, notify)} />
        </>
      ) : (
        <p className="mt0">{S.com[n] ? S.com[n] : <span className="mut">Pas de commentaire.</span>}</p>
      )}
    </section>
  );
}

/* ---------- parcours et repères ---------- */

function ageNote(n: string) {
  const e = EMP[n],
    a = age(n),
    k = ui.FY,
    v = (x: Employee) => (k === 'nr' ? x.nr : x.gf);
  const peers = E.filter((x) => !x.ns && Math.abs(age(x.nni) - a) <= 5);
  const vs = peers.map(v).sort((p, q) => p - q),
    med = vs[Math.floor((vs.length - 1) / 2)];
  return `${anonPts() ? 'Les autres points sont anonymes : ils servent seulement à situer ' + first(e.nom) + '. ' : ''}${peers.length} salariés de l’unité ont entre ${a - 5} et ${a + 5} ans ; leur ${k === 'nr' ? 'NR' : 'GF'} médian est ${med}. ${first(e.nom)} est à ${v(e)}, ${v(e) > med ? 'au-dessus' : v(e) < med ? 'en dessous' : 'au niveau'} de cette médiane.`;
}

function Parcours({ e }: { e: Employee }) {
  const n = e.nni;
  if (e.ns)
    return (
      <section aria-labelledby="h-evo">
        <h3 id="h-evo">Parcours</h3>
        <p className="note mt0">
          Salarié non statutaire : pas de GF ni de NR, donc pas d’historique sur la grille ni de comparaison GF et NR.
          Son augmentation est prise sur l’enveloppe {ENVS.rc.lib}.
        </p>
      </section>
    );
  const h = hist5(n),
    ns = newSit(n),
    FY = ui.FY;
  const nAv = h.filter((r) => r.ev.some((t) => /NR|GF/.test(t))).length;
  return (
    <>
      <section aria-labelledby="h-evo">
        <h3 id="h-evo">Parcours sur 5 ans</h3>
        <EvoChart
          n={n}
          label={`Fixe annuel brut de ${e.nom} de ${fE(h[0].fixe)} en ${h[0].y} à ${fE(e.fixe)} en ${h[h.length - 1].y}${ns.u ? `, ${fE(ns.fixe)} proposé pour ${Y()}` : ''}`}
        />
        <div className="gleg">
          <span>
            <i className="sw-v" />
            Fixe annuel brut en fin d’année
          </span>
          {ns.u > 0 && (
            <span>
              <i className="sw-p" />
              Proposé pour la campagne
            </span>
          )}
        </div>
        <div className="scroll hist">
          <table>
            <caption className="sr">Historique de {e.nom}</caption>
            <thead>
              <tr>
                <th>Année</th>
                <th className="r">GF</th>
                <th className="r">NR</th>
                <th className="r">Fixe annuel</th>
                <th>Mesures individuelles</th>
              </tr>
            </thead>
            <tbody>
              {h
                .slice()
                .reverse()
                .map((r) => (
                  <tr key={r.y}>
                    <td className="num">{r.y}</td>
                    <td className="r num">{r.gf}</td>
                    <td className="r num">{r.nr}</td>
                    <td className="r num">{fE(r.fixe)}</td>
                    <td className="wrap">
                      {r.ev.length ? r.ev.join(', ') : <span className="mut">Aucune</span>}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <p className="note mt0">
          Fixe reconstitué avec la grille (NR et échelon de chaque année), hors mesures générales. {nAv} année
          {s(nAv)} avec un avancement sur les 5 dernières.
        </p>
      </section>
      <section aria-labelledby="h-age">
        <div className="sec-h">
          <h3 id="h-age">{FY === 'nr' ? 'NR' : 'GF'} selon l’âge</h3>
          <div className="seg" role="group" aria-label="Indicateur comparé">
            {(['nr', 'gf'] as const).map((k) => (
              <button
                key={k}
                aria-pressed={FY === k}
                onClick={() => {
                  ui.FY = k;
                  emit();
                }}
              >
                {k.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <AgeChart
          key={FY}
          n={n}
          k={FY}
          label={`${e.nom}, ${age(n)} ans, ${FY === 'nr' ? 'NR ' + e.nr : 'GF ' + e.gf}, comparé aux salariés du périmètre`}
        />
        <div className="gleg">
          <span>
            <i className="sw-v round" />
            {first(e.nom)}
          </span>
          <span>
            <i className="sw-g round" />
            Autres salariés statutaires de l’unité{anonPts() ? ', anonymes' : ''}
          </span>
        </div>
        <p className="note">{ageNote(n)}</p>
      </section>
    </>
  );
}

function Journal({ e }: { e: Employee }) {
  const logs = measuresOf(e.nni)
    .flatMap((m) => m.log.map((l) => ({ ...l, t: m.t })))
    .reverse();
  return (
    <section aria-labelledby="h-log">
      <h3 id="h-log">Journal</h3>
      <ul className="tl">
        {logs.map((l, i) => (
          <li className="cur" key={'l' + i}>
            <span className="d">
              {l.d}, {l.who}
            </span>
            {l.a} : {lc(TYPES[l.t].lib)}
            {l.b ? (
              <span className="mut">
                {' '}
                ({l.b}, puis {l.af})
              </span>
            ) : l.af ? (
              <span className="mut"> ({l.af})</span>
            ) : null}
            {l.j && (
              <>
                <br />
                <span className="mut">« {l.j} »</span>
              </>
            )}
          </li>
        ))}
        {e.hist
          .slice()
          .reverse()
          .map((h, i) => (
            <li key={'h' + i}>
              <span className="d">Campagne {h[0]}</span>
              {h[1]}
            </li>
          ))}
        {!logs.length && !e.hist.length && <li className="mut">Rien pour l’instant.</li>}
      </ul>
    </section>
  );
}

/* ---------- pied : avancer dans la revue ---------- */

function Foot({ e, onClose }: { e: Employee; onClose: () => void }) {
  const n = e.nni,
    u = user(),
    list = ui.ficheList,
    i = list.indexOf(n),
    next = i >= 0 ? list[i + 1] : undefined,
    prev = i > 0 ? list[i - 1] : undefined,
    own = u.role === 'manager' && myTeams(u).includes(e.team),
    open = camp().statut === 'ouverte';
  if (!(own && open) && list.length < 2) return null;
  const st = stEmp(n),
    p = own ? progress(myTeams(u)) : null,
    send = own ? toSend().length : 0,
    left = list.filter((x) => !examined(x));
  let cta;
  if (next)
    cta = (
      <button className="btn pri" onClick={() => openFiche(next)}>
        Salarié suivant
        <Icon n="next" s={18} />
      </button>
    );
  else if (own && open && left.length)
    cta = (
      <button className="btn pri" onClick={() => openFiche(left[0])}>
        {left.length > 1 ? `Encore ${left.length} à examiner` : `Examiner ${EMP[left[0]].nom}`}
      </button>
    );
  else if (own && open && send)
    cta = (
      <button
        className="btn pri"
        onClick={() => {
          transmit(notify);
          onClose();
        }}
      >
        <Icon n="send" s={18} />
        Transmettre {send} mesure{s(send)}
      </button>
    );
  else
    cta = (
      <button className="btn pri" onClick={onClose}>
        Terminer
      </button>
    );
  return (
    <div className="df">
      {own && open && p && (
        <div className="df-st">
          <b>
            {st.k === 'todo'
              ? 'À examiner'
              : st.k === 'none'
                ? 'Examiné, sans mesure'
                : `Examiné, ${liveMeasures(n).length} mesure${s(liveMeasures(n).length)}`}
          </b>
          <span className="sub">
            {p.exam === p.n ? 'Toute l’équipe est examinée' : `${p.exam} sur ${p.n} examinés dans l’équipe`}
          </span>
        </div>
      )}
      <span className="sp" />
      {list.length > 1 && i >= 0 && (
        <button className="btn" disabled={!prev} onClick={() => prev && openFiche(prev)}>
          <Icon n="prev" s={18} />
          Précédent
        </button>
      )}
      {cta}
    </div>
  );
}

/* ---------- fiche ---------- */

export function Fiche({ n, onClose }: { n: string; onClose: () => void }) {
  const body = useRef<HTMLDivElement>(null);
  const seen = useRef<string | null>(null);
  // en passant d'un salarié à l'autre : retour en haut, focus sur la saisie (ou sur le nom)
  useEffect(() => {
    if (seen.current && seen.current !== n) {
      body.current?.scrollTo(0, 0);
      const f =
        document.querySelector<HTMLElement>('#p-nr:not(:disabled), #p-ai:not(:disabled)') ||
        document.getElementById('dtitle');
      f?.focus();
    }
    seen.current = n;
  }, [n]);
  const close = (
    <button className="x" onClick={onClose} aria-label="Fermer la fiche">
      <Icon n="x" s={18} />
    </button>
  );
  if (!EMP[n] || !inScope(n))
    return (
      <>
        <div className="dh">
          <h2 id="dtitle" tabIndex={-1}>
            Fiche indisponible
          </h2>
          <div className="dh-acts">{close}</div>
        </div>
        <div className="db">
          <p>Ce salarié est hors de votre périmètre.</p>
        </div>
      </>
    );
  const e = EMP[n],
    list = ui.ficheList,
    i = list.indexOf(n),
    h = e.ns ? [] : hints(n);
  return (
    <>
      <div className="dh">
        <span className="av lg" aria-hidden="true">
          {ini(e.nom)}
        </span>
        <div>
          <h2 id="dtitle" tabIndex={-1}>
            {e.nom}
          </h2>
          <p className="dh-sub">
            {e.poste}
            <br />
            {TEAM[e.team].nom}, manager {TEAM[e.team].mgr}, NNI {n}
          </p>
        </div>
        <div className="dh-acts">
          {list.length > 1 && i >= 0 && (
            <span className="pager">
              {i + 1} sur {list.length}
            </span>
          )}
          {close}
        </div>
      </div>
      <div className="db" ref={body}>
        <Situation e={e} />
        {h.length > 0 && (
          <ul className="hints-l" aria-label="Repères">
            {h.map((x) => (
              <li key={x.t} className={'hint' + (x.k === 'w' ? ' w' : '')}>
                {x.t}
              </li>
            ))}
          </ul>
        )}
        <AncNote n={n} />
        <Proposition e={e} />
        <Decisions e={e} />
        <Comment e={e} />
        <FicheRH e={e} />
        <Parcours e={e} />
        <Journal e={e} />
      </div>
      <Foot e={e} onClose={onClose} />
    </>
  );
}
