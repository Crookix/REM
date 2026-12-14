import { locked, isDum, disp, forfaitSrc, jddEur, jddJour, jddOk } from '../state/model';
import { useEffect, useRef, useState } from 'react';
import { addExc, dateBloquee, dateNote, EXC_LIB, excOf, excs, excVal, removeExc } from '../state/model';
import { Actions, hasActions } from '../components/Actions';
import { AgeChart, EvoChart } from '../components/Charts';
import { CommitInput } from '../components/CommitInput';
import { Icon } from '../components/Icon';
import { DateField, MotSelect, PlageField, PriSelect } from '../components/MesureSelects';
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
  canRes,
  dateMois,
  primeA1,
  echPass,
  env,
  liveMeasures,
  measuresOf,
  mLib,
  projection,
  snb,
  snbEffet,
  myTeams,
  newSit,
  progress,
  rate,
  primeBase,
  baseLib,
  S,
  scopeEmps,
  setRev,
  setVal,
  stEmp,
  stM,
  TEAM,
  TYPES,
  user,
  vv,
  Y,
} from '../state/model';
import { emit, notify, openFiche, ui } from '../state/ui';
import { prepareAnnonce } from './annonce';

/** Aide sous la priorité d'un avancement. */
const priNote = (m: Measure | undefined) =>
  !m || !m.val
    ? 'après une proposition'
    : !m.pri
      ? 'obligatoire pour transmettre'
      : m.pri === 'P1'
        ? 'décomptée de l’enveloppe'
        : 'indicative, hors enveloppe';
const first = (nom: string) => nom.split(' ')[0];
const commit = (n: string, t: MType, v: number | boolean) => {
  setVal(n, t, v, notify);
  emit();
};
/** Peut saisir : le manager de l'équipe, ou la direction. */
const editorOf = (e: Employee) => {
  const u = user();
  return (u.role === 'manager' && !locked(e.team) && myTeams(u).includes(e.team)) || (u.role === 'dir' && !isDum(u));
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
        <dd>{age(n)} ans</dd>
      </div>
      <div>
        <dt>Échelon</dt>
        <dd>
          {e.ech}
          <span className="delta">
            {e.ech >= 12
              ? 'dernier échelon'
              : e.echNext
                ? `${echPass(n) ? 'passe à l’échelon ' + (e.ech + 1) : 'prochain'} le ${fD(e.echNext)}`
                : ECHL[e.ech - 4]}
          </span>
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
      ['Forfait jours', e.fj == null ? null : e.fj ? 'Oui' : 'Non'],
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

/** Montant ou taux de la même prime l'an dernier, en petit sous le champ. */
function A1({ n, t, pct }: { n: string; t: 'pp' | 'pe'; pct?: boolean }) {
  const a = primeA1(n, t),
    y = Y() - 1;
  return <span className="sub">{a ? `${y} : ${pct ? fP(a.pct) : fE(a.eur)}` : `${y} : –`}</span>;
}

/** Taux d'une prime (sur la masse RVI ou PVPA, sinon le fixe), lié au montant : modifier l'un recalcule l'autre. */
function PctField({ e, t, id }: { e: Employee; t: MType; id: string }) {
  const n = e.nni,
    v = +vv(n, t) || 0;
  return (
    <span className="row">
      <CommitInput
        className="cell pct"
        id={id}
        value={v ? frDec(Math.round(rate(n, v, t) * 100) / 100) : ''}
        disabled={!canEdit(n, t)}
        inputMode="decimal"
        aria-label={`Taux de ${lc(TYPES[t].lib)} pour ${e.nom}, en pourcentage ${baseLib(n, t)}`}
        onCommit={(x) => commit(n, t, Math.max(0, Math.round((primeBase(n, t) * num(x)) / 100)))}
      />
      <span className="unit">% {baseLib(n, t)}</span>
    </span>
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

/** JDD à verser, en jours, pour un salarié qui n'est pas au forfait jours (ou que les RH ont mis hors forfait). */
function JddField({ e }: { e: Employee }) {
  const n = e.nni,
    v = +vv(n, 'jd') || 0,
    ok = jddOk(n),
    fx = excOf(n, 'fj');
  return (
    <div className="pf">
      <label htmlFor="p-jd">JDD à verser</label>
      {ok || v ? (
        <>
          <span className="row">
            <CommitInput
              className={'cell w' + (v ? ' on' : '')}
              id="p-jd"
              value={v ? frDec(v) : ''}
              disabled={!canEdit(n, 'jd')}
              inputMode="decimal"
              aria-label={`JDD à verser pour ${e.nom}, en jours`}
              onCommit={(x) => commit(n, 'jd', Math.max(0, Math.round(num(x) * 2) / 2))}
            />
            <span className="unit">j</span>
          </span>
          <span className="sub">
            {v ? `${fE(jddEur(n, v))}, ` : ''}
            {excOf(n, 'montant', 'jd') && v ? 'montant forcé par les RH' : ok ? `${fE(Math.round(jddJour(n)))} le jour` : 'au forfait jours : à retirer'}
          </span>
        </>
      ) : (
        <span className="sub">Au forfait jours : pas de JDD.</span>
      )}
      <span className="sub">{fx ? `${fx.v ? 'Au forfait jours' : 'Hors forfait jours'} (exception RH)` : `Temps de travail : ${forfaitSrc(n)}`}</span>
    </div>
  );
}

function Proposition({ e }: { e: Employee }) {
  const n = e.nni,
    u = user(),
    c = camp(),
    open = c.statut === 'ouverte',
    own = u.role === 'manager' && !locked(e.team) && myTeams(u).includes(e.team),
    ed = editorOf(e),
    ns = newSit(n),
    st = stEmp(n),
    live = liveMeasures(n);
  const back = live.filter((m) => m.st === 'renvoyee' && m.ret);
  const nr = +vv(n, 'nr') || 0,
    gfv = !!vv(n, 'gf'),
    pp = +vv(n, 'pp') || 0,
    pe = +vv(n, 'pe') || 0,
    jd = jddEur(n, +vv(n, 'jd') || 0),
    ai = +vv(n, 'ai') || 0;
  const nrM = gm(n, 'nr'),
    gfM = gm(n, 'gf'),
    aiM = gm(n, 'ai'),
    prM = gm(n, 'pp') || gm(n, 'pe') || gm(n, 'jd');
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
      {pp + pe + jd > 0 && (
        <span>
          Primes <b>{fE(pp + pe + jd)}</b>
          {jd > 0 && <span className="mut"> (dont JDD {fE(jd)})</span>}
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
                <dt>{mLib(m)}</dt>
                <dd>
                  {m.t === 'gf' ? `GF ${e.gf} à ${e.gf + 1}` : m.t === 'nr' ? `+${m.val} NR` : m.t === 'jd' ? disp('jd', m.val, n) : fE(+m.val)}
                  <span className="delta">
                    {m.date ? `effet le ${fD(m.date)}` : 'date d’effet à saisir'}
                    {m.pri ? `, ${m.pri}${m.pri !== 'P1' ? ' hors enveloppe' : ''}` : ''}
                  </span>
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
            <b>Correction demandée</b> sur {lc(TYPES[m.t].lib)} : « {m.ret} »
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

      <div className="prop-g avs">
        {e.ns ? (
          <>
            <div className="pf">
              <label htmlFor="p-ai">{TYPES.ai.lib}</label>
              <EuroField e={e} t="ai" id="p-ai" label={TYPES.ai.lib} />
              <span className="sub">{ai ? `+${fP(rate(n, ai))} du fixe, par an` : 'Montant annuel brut, hors grille'}</span>
            </div>
            <div className="pf">
              <label htmlFor="p-ai-t">Type</label>
              <MotSelect n={n} t="ai" id="p-ai-t" label={`Type d’augmentation pour ${e.nom}`} />
            </div>
            <div className="pf">
              <label htmlFor="p-ai-p">Priorité</label>
              <PriSelect n={n} t="ai" id="p-ai-p" label={`Priorité de la mesure pour ${e.nom}`} />
              <span className="sub">{priNote(aiM)}</span>
            </div>
            <div className="pf">
              <label htmlFor="p-d-ai">Date d’effet</label>
              <DateField
                id="p-d-ai"
                n={n}
                types={['ai']}
                value={aiM ? aiM.date : `${c.annee}-01-01`}
                mois={dateMois(aiM)}
                disabled={!aiM || !canEdit(n, 'ai') || dateBloquee(aiM)}
              />
              <span className="sub">{dateNote(aiM)}</span>
            </div>
          </>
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
              <label htmlFor="p-nr-t">Type</label>
              <MotSelect n={n} t="nr" id="p-nr-t" label={`Type d’avancement en NR pour ${e.nom}`} />
            </div>
            <div className="pf">
              <label htmlFor="p-nr-p">Priorité</label>
              <PriSelect n={n} t="nr" id="p-nr-p" label={`Priorité de la mesure pour ${e.nom}`} />
              <span className="sub">{priNote(nrM)}</span>
            </div>
            <div className="pf">
              <label htmlFor="p-d-nr">Date d’effet</label>
              <DateField
                id="p-d-nr"
                n={n}
                types={['nr']}
                value={nrM ? nrM.date : c.effet}
                mois={dateMois(nrM)}
                disabled={!nrM || !canEdit(n, 'nr') || dateBloquee(nrM)}
              />
              <span className="sub">{dateNote(nrM)}</span>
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
              {gfv ? <PlageField n={n} id="p-gf-pl" /> : <span className="sub">ajoute 2 NR, soit 2 unités</span>}
            </div>
            <div className="pf">
              <label htmlFor="p-gf-t">Type</label>
              <MotSelect n={n} t="gf" id="p-gf-t" label={`Type de changement de GF pour ${e.nom}`} />
            </div>
            <div className="pf">
              <label htmlFor="p-gf-p">Priorité</label>
              <PriSelect n={n} t="gf" id="p-gf-p" label={`Priorité de la mesure pour ${e.nom}`} />
              <span className="sub">{priNote(gfM)}</span>
            </div>
            <div className="pf">
              <label htmlFor="p-d-gf">Date d’effet</label>
              <DateField
                id="p-d-gf"
                n={n}
                types={['gf']}
                value={gfM ? gfM.date : ''}
                mois={!gfM || dateMois(gfM)}
                disabled={!gfM || !canEdit(n, 'gf') || dateBloquee(gfM)}
              />
              <span className="sub">{dateNote(gfM)}</span>
            </div>
          </>
        )}
      </div>

      <h4 className="prop-sub">Primes</h4>
      <div className="prop-g avs">
        <div className="pf">
          <label htmlFor="p-pp">{TYPES.pp.lib}</label>
          <EuroField e={e} t="pp" id="p-pp" label={TYPES.pp.lib} />
          <A1 n={n} t="pp" />
        </div>
        <div className="pf">
          <label htmlFor="p-ppt">Taux</label>
          <PctField e={e} t="pp" id="p-ppt" />
          <A1 n={n} t="pp" pct />
        </div>
        <div className="pf">
          <label htmlFor="p-pe">{TYPES.pe.lib}</label>
          <EuroField e={e} t="pe" id="p-pe" label={TYPES.pe.lib} />
          <A1 n={n} t="pe" />
        </div>
        <div className="pf">
          <label htmlFor="p-pet">Taux</label>
          <PctField e={e} t="pe" id="p-pet" />
          <A1 n={n} t="pe" pct />
        </div>
        <JddField e={e} />
        <div className="pf">
          <label htmlFor="p-d2">Versement</label>
          <DateField
            id="p-d2"
            n={n}
            types={['pp', 'pe', 'jd']}
            value={prM ? prM.date : c.effetPrime}
            disabled={!prM || !(['pp', 'pe', 'jd'] as MType[]).some((t) => canEdit(n, t) && !dateBloquee(gm(n, t)))}
          />
          {prM && (dateBloquee(prM) || dateMois(prM)) && <span className="sub">{dateNote(prM)}</span>}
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
      {u.role === 'dir' && !isDum(u) && open && (
        <p className="note">Vos modifications sont tracées comme décisions de la direction et visibles du manager.</p>
      )}
    </section>
  );
}

/* ---------- réserve CODIR (RH et direction) ---------- */

function Reserve({ e }: { e: Employee }) {
  if (!canRes() || e.ns) return null;
  const n = e.nni,
    m = gm(n, 'rs'),
    v = +vv(n, 'rs') || 0,
    d = env([], 'rs'),
    ok = canEdit(n, 'rs');
  return (
    <section className="prop res-b" aria-labelledby="h-res">
      <div className="prop-h">
        <h3 id="h-res">{ENVS.rs.lib}</h3>
        {m && m.val ? <span className={'pill ' + stM(m).c}>{stM(m).l}</span> : null}
      </div>
      <p className="note mt0">
        Visible des RH et de la direction seulement. Le manager ne voit ni la réserve ni ces NR. Reste {d.dot - d.prop}{' '}
        NR sur {d.dot} dans l’unité.
      </p>
      <div className="prop-g">
        <div className="pf">
          <label htmlFor="p-rs">NR stratégiques</label>
          <Stepper
            id="p-rs"
            big
            value={v}
            disabled={!ok}
            label={`NR stratégiques pour ${e.nom}`}
            onCommit={(x) => commit(n, 'rs', x)}
          />
          <span className="sub">pris sur la réserve, pas sur l’enveloppe de l’équipe</span>
        </div>
        <div className="pf">
          <label htmlFor="p-d-rs">Date d’effet</label>
          <DateField id="p-d-rs" n={n} types={['rs']} value={m ? m.date : camp().effet} disabled={!m || !m.val || !ok} />
          <span className="sub">{m && m.val ? 'proratisée au jour dans l’année' : 'après une attribution'}</span>
        </div>
      </div>
    </section>
  );
}

/* ---------- projection de l'année ---------- */

function Projection({ e }: { e: Employee }) {
  const n = e.nni,
    p = projection(n),
    y = Y(),
    t = snb();
  if (!p.ech && !p.mes && !p.snb) return null;
  const sg = (x: number) => (x >= 0 ? '+' : '−') + fE(Math.abs(x));
  const rows: [string, string, number][] = [];
  if (p.pass) rows.push([`Passage à l’échelon ${p.pass.a}`, `le ${fD(p.pass.date)}`, p.ech]);
  if (p.mes) rows.push(['Mesures de la campagne', 'à leurs dates d’effet', p.mes]);
  if (p.snb) rows.push([`SNB ${t.toLocaleString('fr-FR')} %`, `le ${fD(snbEffet())}`, p.snb]);
  return (
    <section aria-labelledby="h-proj">
      <h3 id="h-proj">Projection {y}</h3>
      <table className="proj">
        <caption className="sr">Fixe annuel brut projeté au 31 décembre {y}</caption>
        <tbody>
          <tr>
            <th scope="row">Fixe actuel</th>
            <td />
            <td className="r num">{fE(p.base)}</td>
          </tr>
          {rows.map(([l, d, v]) => (
            <tr key={l}>
              <th scope="row">{l}</th>
              <td className="mut">{d}</td>
              <td className="r num">{sg(v)}</td>
            </tr>
          ))}
          <tr className="tot">
            <th scope="row">Fixe au 31 décembre</th>
            <td />
            <td className="r num">{fE(p.fin)}</td>
          </tr>
        </tbody>
      </table>
      <p className="note">
        Montants annuels bruts sur 13 mois. Versé sur {y}, au prorata des dates : <b>{fE(p.an)}</b>.
      </p>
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
        <b>{mLib(m)}</b>
        <span className="num">{m.t === 'gf' ? `GF ${EMP[m.nni].gf} à ${EMP[m.nni].gf + 1}` : m.t === 'nr' ? `+${m.val} NR` : fE(+m.val)}</span>
        <span className={'pill ' + s2.c}>{s2.l}</span>
      </div>
      <div className="l2">
        <span className="mut">{m.date ? `Effet le ${fD(m.date)}` : 'Date d’effet à saisir'}</span>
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
  const own = u.role === 'manager' && !locked(e.team) && myTeams(u).includes(e.team);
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

/* ---------- parcours ---------- */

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
    own = u.role === 'manager' && !locked(e.team) && myTeams(u).includes(e.team),
    open = camp().statut === 'ouverte';
  if (!(own && open) && list.length < 2) return null;
  const st = stEmp(n),
    p = own ? progress(myTeams(u)) : null,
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
        <Reserve e={e} />
        <Exceptions e={e} />
        <Projection e={e} />
        <Decisions e={e} />
        <FicheRH e={e} />
        <Parcours e={e} />
        <Journal e={e} />
      </div>
      <Foot e={e} onClose={onClose} />
    </>
  );
}

/* ---------- exceptions par salarié (posées par les RH) ---------- */

/** Mesures sur lesquelles une exception a du sens pour ce salarié. */
function excTypes(e: Employee, k: 'date' | 'montant' | 'env'): MType[] {
  if (k === 'montant') return e.ns ? [] : ['nr', 'gf', 'jd'];
  const l: MType[] = e.ns ? ['ai', 'pp', 'pe'] : ['nr', 'gf', 'pp', 'pe', 'jd'];
  return k === 'env' ? l.filter((t) => TYPES[t].env) : l;
}

function Exceptions({ e }: { e: Employee }) {
  const n = e.nni,
    l = excs(n),
    rh = user().role === 'rh';
  const [k, setK] = useState<'fj' | 'date' | 'montant' | 'env'>('fj');
  const types = k === 'fj' ? [] : excTypes(e, k);
  const [t, setT] = useState<MType>('nr');
  const tt = types.includes(t) ? t : types[0];
  const [v, setV] = useState('');
  const [motif, setMotif] = useState('');
  if (!rh && !l.length) return null;
  const kinds = (['fj', 'date', 'montant', 'env'] as const).filter((x) => x !== 'montant' || !e.ns);
  const add = () => {
    const val = k === 'fj' ? v !== 'hf' : k === 'montant' ? num(v) : v;
    if (k === 'montant' && v.trim() === '') {
      notify('Indiquez le montant forcé.');
      return;
    }
    if (addExc({ nni: n, k, t: k === 'fj' ? undefined : tt, v: val, motif }, notify)) {
      setV('');
      setMotif('');
    }
    emit();
  };
  return (
    <section className="prop" aria-labelledby="h-exc">
      <div className="prop-h">
        <h3 id="h-exc">Exceptions</h3>
      </div>
      <p className="note mt0">
        {rh
          ? 'Pour un cas qui sort des règles : posez une exception avec son motif. Elle s’applique à ce salarié seulement, apparaît dans la liste des exceptions et dans l’export.'
          : 'Posées par les RH pour ce salarié. Elles priment sur les règles de la campagne.'}
      </p>
      {l.length > 0 && (
        <ul className="exc-l">
          {l.map((x) => (
            <li key={x.id}>
              <div>
                <b>{EXC_LIB[x.k]}</b> : {excVal(x)}
                <div className="sub">
                  {x.motif}
                  {x.by ? `, par ${x.by}` : ''}
                  {x.at ? ` le ${x.at}` : ''}
                </div>
              </div>
              {rh && (
                <button
                  className="btn sm"
                  onClick={() => {
                    removeExc(x.id, notify);
                    emit();
                  }}
                >
                  Retirer
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {rh && (
        <div className="bar" style={{ alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <label className="field" htmlFor="x-k">
            Exception
            <select
              id="x-k"
              value={k}
              onChange={(ev) => {
                setK(ev.target.value as typeof k);
                setV('');
              }}
            >
              {kinds.map((x) => (
                <option key={x} value={x}>
                  {EXC_LIB[x]}
                </option>
              ))}
            </select>
          </label>
          {k !== 'fj' && (
            <label className="field" htmlFor="x-t">
              Mesure
              <select id="x-t" value={tt} onChange={(ev) => setT(ev.target.value as MType)}>
                {types.map((x) => (
                  <option key={x} value={x}>
                    {TYPES[x].lib}
                  </option>
                ))}
              </select>
            </label>
          )}
          {k === 'fj' && (
            <label className="field" htmlFor="x-v">
              Temps de travail
              <select id="x-v" value={v || 'hf'} onChange={(ev) => setV(ev.target.value)}>
                <option value="hf">Hors forfait jours (JDD possibles)</option>
                <option value="fj">Au forfait jours (pas de JDD)</option>
              </select>
            </label>
          )}
          {k === 'date' && (
            <label className="field" htmlFor="x-v">
              Date d’effet
              <input id="x-v" type="date" value={v} onChange={(ev) => setV(ev.target.value)} />
            </label>
          )}
          {k === 'montant' && (
            <label className="field" htmlFor="x-v">
              {tt === 'jd' ? 'Montant versé (€)' : 'Surcoût annuel (€)'}
              <input id="x-v" type="text" inputMode="decimal" value={v} onChange={(ev) => setV(ev.target.value)} />
            </label>
          )}
          <label className="field" htmlFor="x-m" style={{ flex: '1 1 220px' }}>
            Motif (obligatoire)
            <input
              id="x-m"
              type="text"
              placeholder="Accord individuel, décision CODIR, temps partiel…"
              value={motif}
              onChange={(ev) => setMotif(ev.target.value)}
            />
          </label>
          <button className="btn pri" disabled={!motif.trim()} onClick={add}>
            Poser l’exception
          </button>
        </div>
      )}
      {rh && k !== 'fj' && (
        <p className="note">
          {k === 'date'
            ? 'La date s’impose à la mesure, même validée, quelle que soit la règle du type (1er du mois, date imposée). Le manager ne peut plus la changer.'
            : k === 'montant'
              ? 'Remplace le montant calculé : JDD versés en €, ou surcoût annuel en année pleine d’un NR ou d’un GF (bilan et enveloppe globale).'
              : 'La mesure reste proposée et exportée, mais ne compte plus dans son enveloppe ni dans l’enveloppe globale.'}
        </p>
      )}
    </section>
  );
}
