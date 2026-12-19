import { autonomieOf, cspOf, curseurPrime, kSal, motifsRH, trancheEmp, voitMotifs, locked, disp, jddEur, jddJour, jddOk, libVerif, saisirMontant, verifMontant, baisseMaternite, libMaternite, interco, positionInterco } from '../state/model';
import { AUTONOMIE_LIB } from '../domain/codeData';
import { useEffect, useRef, useState } from 'react';
import { canProf, dateBloquee, dateNote, primeLib, primeOk, primesOf, profilCorrige, profilOf, profils, setProfilEmp } from '../state/model';
import { libPrime } from '../domain/referentiel';
import { Actions, hasActions } from '../components/Actions';
import { AgeChart, EvoChart } from '../components/Charts';
import { CommitInput } from '../components/CommitInput';
import { Icon } from '../components/Icon';
import { DateField, MotSelect, PlageField, PriSelect } from '../components/MesureSelects';
import { Stepper } from '../components/Stepper';
import { fAn, fD, fE, fP, frDec, ini, num, plural as s, lc } from '../domain/format';
import { ECHL, MOIS, mens } from '../domain/grille';
import type { Employee, Measure, MontantType, MType } from '../domain/types';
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
  baseLib,
  S,
  scopeEmps,
  setVal,
  stEmp,
  stM,
  TEAM,
  TYPES,
  libMesure,
  user,
  vv,
  Y,
  PAS_CURSEUR,
} from '../state/model';
import { emit, notify, openFiche, ui } from '../state/ui';
import { saisieBloquee, setRev } from '../state/model';
import './Fiche.css';
import { validerSaisie } from '../components/ReviewFlow';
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
const EDITABLES: MType[] = ['nr', 'gf', 'ai', 'pp', 'pe', 'jd'];
/** Mêmes droits que l'écran de saisie : le manager tant que sa saisie n'est pas validée
 *  (ou sur une mesure renvoyée), puis la personne qui a le dossier de l'équipe en main. */
const editorOf = (e: Employee) => {
  const u = user();
  return (!locked(e.team) && myTeams(u).includes(e.team)) || EDITABLES.some((t) => canEdit(e.nni, t));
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
  const mensuel = e.ns || e.masse ? e.fixe / MOIS : mens(e.nr, e.ech) * kSal(e);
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

/** Commentaires de l'extraction RH (colonnes « Commentaire 1 » et « Commentaire 2 »), mis en évidence dans la fiche. */
function Commentaire({ e }: { e: Employee }) {
  const l = [e.com, e.com2].map((x) => x?.trim()).filter(Boolean) as string[];
  if (!l.length) return null;
  return (
    <section className="sec fiche-com" aria-labelledby="h-com">
      <h3 id="h-com">{l.length > 1 ? 'Commentaires' : 'Commentaire'}</h3>
      {l.map((t, i) => (
        <p key={i}>{t}</p>
      ))}
    </section>
  );
}

function FicheRH({ e }: { e: Employee }) {
  const rh = voitMotifs();
  if (!S.imp && !rh) return null;
  const pc = (v: number | null | undefined) =>
    v == null ? null : (Math.round(v * 1000) / 10).toLocaleString('fr-FR') + ' %';
  const it = (
    [
      ['Position M3E', e.m3e],
      ['Collège', e.college],
      ['Temps de travail', e.coeff && e.coeff !== 1 ? pc(e.coeff) : null],
      ['Forfait jours', e.fj == null ? null : e.fj ? 'Oui' : 'Non'],
      ['Dispositif de RVI', e.rvid],
      ['Autonomie', autonomieOf(e) ? AUTONOMIE_LIB[autonomieOf(e)!] : null],
      ['Code DATA', rh ? e.code : null],
      ['RVI A-1', e.rvim != null ? fE(e.rvim) + (e.rvit != null ? ' (' + pc(e.rvit) + ')' : '') : null],
      ['Taux modulé de RVI A-1', e.rvitm != null && e.rvitm !== e.rvit ? pc(e.rvitm) : null],
      ['Taux individuel de RVI', rh && e.txind != null ? pc(e.txind) : null],
      ['PVPA A-1', e.pvm != null ? fE(e.pvm) + (e.pvt != null ? ' (' + pc(e.pvt) + ')' : '') : null],
      ['Absences', e.abs],
      ['Majoration résidentielle', e.maj != null ? pc(e.maj) : null],
      ['Unité', rh ? e.uniteCode : null],
      ['Période DSN', rh && e.dsnDeb && e.dsnFin ? `du ${fD(e.dsnDeb)} au ${fD(e.dsnFin)}` : null],
      ['Date de CSP', rh && e.dcsp ? fD(e.dcsp) : null],
      ['CSP', rh ? cspOf(e.nni) : null],
      ['Tranche d’âge', rh ? trancheEmp(e.nni)?.lib : null],
      ['Signalements', rh ? motifsRH(e.nni).join(', ') : null],
    ] as [string, string | null | undefined][]
  ).filter((x) => x[1] && (S.imp || x[0] === 'Tranche d’âge' || x[0] === 'Signalements'));
  if (!it.length) return null;
  return (
    <section aria-labelledby="h-rh">
      <h3 id="h-rh">{S.imp ? 'Dans l’extraction RH' : 'Repères RH'}</h3>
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
  return (
    <span className="text-note">
      {a ? `${y} : ${pct ? fP(a.pct) : fE(a.eur)}` : `${y} : –`}
      {!pct && gm(n, t)?.def ? ' · pré-remplie par les RH, à ajuster' : ''}
    </span>
  );
}

/** Montant d'une prime, ou la valeur en cours de glissement sur son curseur. */
const vLive = (n: string, t: MontantType) =>
  ui.curseur && ui.curseur.n === n && ui.curseur.t === t ? ui.curseur.v : +vv(n, t) || 0;

/**
 * Curseur d'une prime : fait varier le montant par pas de 50 €, de 0 au seuil « à vérifier » des RH.
 * Trait en pointillé au montant de l'an dernier. Affiché en direct, enregistré au lâcher (ou à chaque flèche).
 */
function PrimeCurseur({ e, t }: { e: Employee; t: 'pp' | 'pe' }) {
  const n = e.nni,
    b = curseurPrime(n, t),
    ref = useRef<HTMLInputElement>(null),
    v = vLive(n, t),
    off = !canEdit(n, t);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // « change » natif : au lâcher de la souris ou à chaque flèche du clavier
    const fin = () => {
      const c = ui.curseur;
      ui.curseur = null;
      if (c && c.n === n && c.t === t && c.v !== (+vv(n, t) || 0)) saisirMontant(n, t, String(c.v), notify);
      emit();
    };
    el.addEventListener('change', fin);
    return () => {
      el.removeEventListener('change', fin);
      // fiche fermée en plein glissement : rien n'est enregistré, la valeur affichée revient
      if (ui.curseur && ui.curseur.n === n && ui.curseur.t === t) ui.curseur = null;
    };
  }, [n, t]);
  if (!b) return null;
  const hors = v > b.max,
    pos = (x: number) => `${Math.min(100, (x / b.max) * 100)}%`,
    y = Y() - 1;
  return (
    <div className={'curseur' + (hors ? ' hors' : '')}>
      <input
        ref={ref}
        type="range"
        min={0}
        max={b.max}
        step={PAS_CURSEUR}
        value={Math.min(v, b.max)}
        disabled={off}
        aria-label={`${libMesure(e.nni, t)} pour ${e.nom}, curseur en euros`}
        aria-valuetext={`${fE(v)}, ${fP(rate(n, v, t))} ${baseLib(n, t)}${b.a1 ? `, ${y} : ${fE(b.a1)}` : ''}`}
        onChange={(ev) => {
          ui.curseur = { n, t, v: +ev.target.value };
          emit();
        }}
      />
      {b.a1 != null && (
        <span className="curseur-a1" style={{ left: pos(b.a1) }} aria-hidden="true">
          <span>
            {y} : {fE(b.a1)}
          </span>
        </span>
      )}
      <span className="curseur-b" aria-hidden="true">
        <span>0 €</span>
        <span>{fE(b.max)}</span>
      </span>
      {hors && <span className="text-note">Au-delà du curseur : montant saisi dans le champ.</span>}
      {gm(n, t)?.def && <span className="text-note">Pré-remplie par les RH, à ajuster.</span>}
    </div>
  );
}

/** Taux d'une prime (sur la masse RVI ou PVPA, sinon le fixe), lié au montant : modifier l'un recalcule l'autre. */
function PctField({ e, t, id }: { e: Employee; t: MontantType; id: string }) {
  const n = e.nni,
    v = vLive(n, t);
  return (
    <span className="row">
      <CommitInput
        className="cell pct"
        id={id}
        value={v ? frDec(Math.round(rate(n, v, t) * 100) / 100) : ''}
        disabled={!canEdit(n, t)}
        inputMode="decimal"
        aria-label={`Taux de ${lc(libMesure(n, t))} pour ${e.nom}, en pourcentage ${baseLib(n, t)}`}
        onCommit={(x) => {
          saisirMontant(n, t as MontantType, x, notify, true);
          emit();
        }}
      />
      <span className="unit">% {baseLib(n, t)}</span>
    </span>
  );
}

function EuroField({ e, t, id, label }: { e: Employee; t: MontantType; id: string; label: string }) {
  const n = e.nni,
    v = vLive(n, t),
    chk = verifMontant(n, t, v),
    mat = chk.niveau === 'ok' ? baisseMaternite(n, t, v) : null,
    hint = chk.niveau !== 'ok' ? libVerif(n, t, chk) : mat ? libMaternite(n, t, mat) : '';
  return (
    <>
      <span className="row">
        <CommitInput
          className={'cell w' + (v ? ' on' : '') + (hint ? ' chk' : '')}
          id={id}
          value={v || ''}
          disabled={!canEdit(n, t)}
          inputMode="decimal"
          aria-label={`${label} pour ${e.nom}, en euros`}
          aria-describedby={hint ? id + '-chk' : undefined}
          onCommit={(x) => {
            saisirMontant(n, t, x, notify);
            emit();
          }}
        />
        <span className="unit">€</span>
      </span>
      {hint && (
        <span className="hint w" id={id + '-chk'}>
          {hint}
        </span>
      )}
    </>
  );
}

/** JDD à verser, en jours, pour un salarié dont le profil donne droit aux JDD. */
function JddField({ e }: { e: Employee }) {
  const n = e.nni,
    v = +vv(n, 'jd') || 0,
    ok = jddOk(n);
  if (!ok && !v) return null;
  return (
    <div className="pf">
      <label htmlFor="p-jd">JDD à verser</label>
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
      <span className="text-note">
        {v ? `${fE(jddEur(n, v))}, ` : ''}
        {ok ? `${fE(Math.round(jddJour(n)))} le jour` : 'hors du profil : à retirer'}
      </span>
    </div>
  );
}

function ApresCampagne({ e }: { e: Employee }) {
  const n = e.nni, ns = newSit(n), gain = ns.fixe - e.fixe;
  const pp = +vv(n, 'pp') || 0, pe = +vv(n, 'pe') || 0, jd = jddEur(n, +vv(n, 'jd') || 0);
  return (
    <div className="res fiche-result" aria-live="polite">
      <h3>Après campagne</h3>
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
            Fixe <b>{fE(ns.fixe)}</b> <span className="mut">(+{fE(gain)}{e.fixe > 0 && `, +${fP((gain / e.fixe) * 100)}`})</span>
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
}

function Proposition({ e }: { e: Employee }) {
  const n = e.nni,
    u = user(),
    c = camp(),
    open = c.statut === 'ouverte',
    own = !locked(e.team) && myTeams(u).includes(e.team),
    ed = editorOf(e),
    st = stEmp(n),
    live = liveMeasures(n);
  const back = live.filter((m) => m.st === 'renvoyee' && m.ret);
  const nr = +vv(n, 'nr') || 0,
    gfv = !!vv(n, 'gf'),
    ai = +vv(n, 'ai') || 0;
  const nrM = gm(n, 'nr'),
    gfM = gm(n, 'gf'),
    aiM = gm(n, 'ai'),
    prM = gm(n, 'pp') || gm(n, 'pe') || gm(n, 'jd');
  const val = live.filter((m) => m.st === 'validee').length;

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
      </section>
    );

  return (
    <section className="prop" aria-labelledby="h-prop">
      <div className="prop-h">
        <h3 id="h-prop">{own ? 'Votre proposition' : 'Proposition'}</h3>
        <span className={'pill ' + st.c}>{st.l}</span>
      </div>
      {own && open && !saisieBloquee(e.team) && !live.length && (
        <div className="fiche-none">
          <button type="button" className="btn" aria-pressed={isRev(n)}
            onClick={() => {
              setRev(n, !isRev(n), notify);
              emit();
            }}>
            {isRev(n) && <Icon n="check" s={16} />}
            Sans mesure
          </button>
          <span>{isRev(n) ? 'Cliquez à nouveau pour revenir à « À examiner ».' : 'Marquer la fiche comme examinée sans attribuer de mesure.'}</span>
        </div>
      )}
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

      <div className="prop-g avs avs-t">
        {e.ns ? (
          <>
            <div className="pf">
              <label htmlFor="p-ai">{TYPES.ai.lib}</label>
              <EuroField e={e} t="ai" id="p-ai" label={TYPES.ai.lib} />
              <span className="text-note">{ai ? `+${fP(rate(n, ai))} du fixe, par an` : 'Montant annuel brut, hors grille'}</span>
            </div>
            <div className="pf">
              <label htmlFor="p-ai-t">Type</label>
              <MotSelect n={n} t="ai" id="p-ai-t" label={`Type d’augmentation pour ${e.nom}`} />
            </div>
            <div className="pf">
              <label htmlFor="p-ai-p">Priorité</label>
              <PriSelect n={n} t="ai" id="p-ai-p" label={`Priorité de la mesure pour ${e.nom}`} />
              <span className="text-note">{priNote(aiM)}</span>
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
              <span className="text-note">{dateNote(aiM)}</span>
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
              
            </div>
            <div className="pf">
              <label htmlFor="p-nr-t">Type</label>
              <MotSelect n={n} t="nr" id="p-nr-t" label={`Type d’avancement en NR pour ${e.nom}`} />
            </div>
            <div className="pf">
              <label htmlFor="p-nr-p">Priorité</label>
              <PriSelect n={n} t="nr" id="p-nr-p" label={`Priorité de la mesure pour ${e.nom}`} />
              <span className="text-note">{priNote(nrM)}</span>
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
              <span className="text-note">{dateNote(nrM)}</span>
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
              {gfv ? <PlageField n={n} id="p-gf-pl" /> : null}
            </div>
            <div className="pf">
              <label htmlFor="p-gf-t">Type</label>
              <MotSelect n={n} t="gf" id="p-gf-t" label={`Type de changement de GF pour ${e.nom}`} />
            </div>
            <div className="pf">
              <label htmlFor="p-gf-p">Priorité</label>
              <PriSelect n={n} t="gf" id="p-gf-p" label={`Priorité de la mesure pour ${e.nom}`} />
              <span className="text-note">{priNote(gfM)}</span>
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
              <span className="text-note">{dateNote(gfM)}</span>
            </div>
          </>
        )}
      </div>

      <h4 className="prop-sub">Primes</h4>
      <div className="fiche-primes">
        {!(['pp', 'pe', 'jd'] as MType[]).some((t) => primeOk(n, t) || vv(n, t)) && (
          <p className="text-note">
            {profilOf(n) ? `Le profil « ${profilOf(n)!.nom} » ne donne droit à aucune prime.` : 'Aucun profil : pas de prime à proposer.'}
          </p>
        )}
        {(['pp', 'pe'] as const).filter((t) => primeOk(n, t) || vv(n, t)).map((t) => (
          <div className="fiche-prime" key={t} role="group" aria-labelledby={`prime-${t}`}>
            <h5 id={`prime-${t}`}>
              {primeLib(n, t)}
              {primeLib(n, t) !== TYPES[t].lib && <span className="text-note">enveloppe {TYPES[t].lib}</span>}
            </h5>
            <div className="pf">
              <label htmlFor={`p-${t}`}>Montant</label>
              <EuroField e={e} t={t} id={`p-${t}`} label={primeLib(n, t)} />
              {!curseurPrime(n, t) && <A1 n={n} t={t} />}
            </div>
            <div className="pf">
              <label htmlFor={`p-${t}t`}>Taux</label>
              <PctField e={e} t={t} id={`p-${t}t`} />
              <A1 n={n} t={t} pct />
            </div>
            <PrimeCurseur e={e} t={t} />
          </div>
        ))}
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
          {prM && (dateBloquee(prM) || dateMois(prM)) && <span className="text-note">{dateNote(prM)}</span>}
        </div>
      </div>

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
        Reste {d.dot - d.prop} NR sur {d.dot} dans l’unité.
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
        </div>
        <div className="pf">
          <label htmlFor="p-d-rs">Date d’effet</label>
          <DateField id="p-d-rs" n={n} types={['rs']} value={m ? m.date : camp().effet} disabled={!m || !m.val || !ok} />
          <span className="text-note">{m && m.val ? 'proratisée au jour dans l’année' : 'après une attribution'}</span>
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
        Versé sur {y} : <b>{fE(p.an)}</b>.
      </p>
    </section>
  );
}

/* ---------- suivi des mesures ---------- */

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
          <b>Correction demandée</b> · {m.ret}
        </div>
      )}
      {a.length ? (
        <div className="alr">
          <b>Alerte RH :</b> {a.join(' ')}
        </div>
      ) : m.t === 'gf' && m.rhOk && m.val ? (
        <div className="l2">
          <span className="ck">
            <Icon n="check" s={14} /> Changement de plage validé par les RH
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
  const own = !locked(e.team) && myTeams(u).includes(e.team);
  const val = ms.some((m) => m.st === 'validee');
  return (
    <section aria-labelledby="h-fiche-dec">
      <div className="sec-h">
        <h3 id="h-fiche-dec">Suivi des mesures</h3>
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
  return `${peers.length} salariés de l’unité ont entre ${a - 5} et ${a + 5} ans ; leur ${k === 'nr' ? 'NR' : 'GF'} médian est ${med}. ${first(e.nom)} est à ${v(e)}, ${v(e) > med ? 'au-dessus' : v(e) < med ? 'en dessous' : 'au niveau'} de cette médiane.`;
}

/**
 * Intercomparaison du salaire fixe annuel (ETP) avec les salariés de même plage M3E et même tranche d'âge,
 * comme le Zoom salarié de l'outil Excel (RG-157). Rien n'est montré sous 10 salariés.
 */
function Intercomparaison({ e }: { e: Employee }) {
  const [parAge, setParAge] = useState(true);
  const ic = interco(e.nni, parAge);
  if (!ic) return null;
  const { stat: st } = ic,
    ou = ic.source === 'ref' ? 'au niveau EDF SA' : ic.source === 'demo' ? 'au niveau EDF SA (valeurs fictives de démonstration)' : 'dans l’unité';
  const id = 'ic-age-' + e.nni;
  return (
    <section className="interco" aria-labelledby={'h-ic-' + e.nni}>
      <h3 id={'h-ic-' + e.nni} className="sr">
        Intercomparaison du salaire fixe
      </h3>
      <label className="ic-age" htmlFor={id}>
        <input id={id} type="checkbox" checked={parAge} onChange={(x) => setParAge(x.target.checked)} /> Même tranche d’âge
      </label>
      {ic.masque ? (
        <p className="text-note">
          {st.n ? `Seulement ${st.n} salarié${st.n > 1 ? 's' : ''}` : 'Aucun salarié'} de {ic.lib} {ou} : échantillon trop petit pour comparer
          (10 au moins).
        </p>
      ) : (
        <>
          <p className="text-note">
            {st.n.toLocaleString('fr-FR')} salariés de {ic.lib} {ou}. Salaire fixe annuel en équivalent temps plein.
          </p>
          <IntercoBar ic={ic} />
          <dl className="kv">
            {(
              [
                ['1er décile', st.d1],
                ['1er quartile', st.q1],
                ['Médiane', st.med],
                ['3e quartile', st.q3],
                ['9e décile', st.d9],
              ] as const
            ).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{fE(v)}</dd>
              </div>
            ))}
          </dl>
          <p>
            Aujourd’hui : <b>{fE(ic.avant)}</b>, {positionInterco(ic.avant, st)}.
            {ic.apres !== ic.avant && (
              <>
                {' '}
                Au 31 décembre, mesures comprises : <b>{fE(ic.apres)}</b>, {positionInterco(ic.apres, st)}.
              </>
            )}
          </p>
        </>
      )}
    </section>
  );
}

/** Boîte à moustaches de l'échantillon (déciles et quartiles) et position du salarié avant et après. */
function IntercoBar({ ic }: { ic: NonNullable<ReturnType<typeof interco>> }) {
  const s = ic.stat,
    lo = Math.min(s.d1, ic.avant, ic.apres),
    hi = Math.max(s.d9, ic.avant, ic.apres),
    pad = (hi - lo) * 0.06 || 1,
    W = 320,
    x = (v: number) => ((v - lo + pad) / (hi - lo + 2 * pad)) * W;
  return (
    <figure className="ic-fig">
      <svg viewBox={`0 0 ${W} 44`} width="100%" height="44" aria-hidden="true" focusable="false">
        <line x1={x(s.d1)} x2={x(s.d9)} y1={20} y2={20} stroke="var(--edge)" strokeWidth={2} />
        <line x1={x(s.d1)} x2={x(s.d1)} y1={13} y2={27} stroke="var(--edge)" strokeWidth={2} />
        <line x1={x(s.d9)} x2={x(s.d9)} y1={13} y2={27} stroke="var(--edge)" strokeWidth={2} />
        <rect x={x(s.q1)} y={10} width={Math.max(1, x(s.q3) - x(s.q1))} height={20} rx={3} fill="var(--blue-w)" stroke="var(--prop)" />
        <line x1={x(s.med)} x2={x(s.med)} y1={10} y2={30} stroke="var(--act)" strokeWidth={2} />
        <circle cx={x(ic.avant)} cy={20} r={5.5} fill="var(--sheet)" stroke="var(--org)" strokeWidth={2.5} />
        {ic.apres !== ic.avant && <circle cx={x(ic.apres)} cy={20} r={5.5} fill="var(--org)" />}
      </svg>
      <figcaption className="gleg">
        <span>
          <i className="sw-p" />
          Du 1er au 3e quartile
        </span>
        <span>
          <i className="sw-g" />
          Du 1er au 9e décile
        </span>
        <span>
          <i className="sw-ic-av round" />
          Aujourd’hui
        </span>
        {ic.apres !== ic.avant && (
          <span>
            <i className="sw-ic-ap round" />
            Au 31 décembre
          </span>
        )}
      </figcaption>
    </figure>
  );
}

function Parcours({ e }: { e: Employee }) {
  const n = e.nni;
  if (e.ns)
    return (
      <section aria-labelledby="h-evo">
        <h3 id="h-evo">Parcours</h3>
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
          {nAv} année{s(nAv)} avec un avancement sur les 5 dernières.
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
  // un groupe titré par mesure, la plus récente d'abord, et dans chaque groupe du plus récent au plus ancien
  const groupes = measuresOf(e.nni)
    .filter((m) => m.log.length)
    .reverse()
    .map((m) => ({ t: m.t, logs: [...m.log].reverse() }));
  return (
    <section aria-labelledby="h-log">
      <h3 id="h-log">Journal</h3>
      {groupes.map((g) => (
        <div key={g.t}>
          <h4 className="tl-h">{libMesure(e.nni, g.t)}</h4>
          <ul className="tl">
            {g.logs.map((l, i) => (
              <li className="cur" key={i}>
                <span className="d">
                  {l.d}, {l.who}
                </span>
                {l.a}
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
          </ul>
        </div>
      ))}
      {e.hist.length > 0 && (
        <div>
          <h4 className="tl-h">Campagnes précédentes</h4>
          <ul className="tl">
            {e.hist
              .slice()
              .reverse()
              .map((h, i) => (
                <li key={'h' + i}>
                  <span className="d">Campagne {h[0]}</span>
                  {h[1]}
                </li>
              ))}
          </ul>
        </div>
      )}
      {!groupes.length && !e.hist.length && <p className="mut">Rien pour l’instant.</p>}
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
    own = !locked(e.team) && myTeams(u).includes(e.team),
    open = camp().statut === 'ouverte';
  if (!(own && open) && list.length < 2) return null;
  const st = stEmp(n),
    p = own ? progress(myTeams(u)) : null,
    left = list.filter((x) => !examined(x));
  let cta;
  const pt = own ? progress([e.team]) : null;
  if (own && open && pt && pt.exam === pt.n)
    // toute l'équipe est examinée : l'étape suivante est de transmettre
    cta = (
      <>
        {next && (
          <button className="btn" onClick={() => openFiche(next)}>
            Salarié suivant
            <Icon n="next" s={18} />
          </button>
        )}
        <button className="btn pri" onClick={() => validerSaisie(e.team, onClose)}>
          Transmettre mes propositions
        </button>
      </>
    );
  else if (next)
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
          <span className="text-note">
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
  const seen = useRef(n);
  useEffect(() => {
    if (seen.current !== n) {
      body.current?.scrollTo(0, 0);
      document.getElementById('dtitle')?.focus({ preventScroll: true });
      seen.current = n;
    }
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
              <span aria-hidden="true">
                {i + 1} / {list.length}
              </span>
              <span className="sr">
                Salarié {i + 1} sur {list.length}
              </span>
            </span>
          )}
          {close}
        </div>
      </div>
      <div className="db fiche-body" ref={body}>
        <h3 className="fiche-step">Situation actuelle</h3>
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
        <Commentaire e={e} />
        <FicheRH e={e} />
        {!e.ns && (
          <details className="fiche-history" key={n}>
            <summary>Parcours sur 5 ans et positionnement</summary>
            <Parcours e={e} />
          </details>
        )}
        <details className="fiche-history" key={'ic' + n}>
          <summary>Intercomparaison du salaire fixe</summary>
          <Intercomparaison e={e} />
        </details>
        <h3 className="fiche-step">Mesures de la campagne</h3>
        <Proposition e={e} />
        <Reserve e={e} />
        <ProfilPrimes e={e} />
        <h3 className="fiche-step">Impact et suivi</h3>
        <ApresCampagne e={e} />
        <Projection e={e} />
        <Decisions e={e} />
        <Journal e={e} />
      </div>
      <Foot e={e} onClose={onClose} />
    </>
  );
}

/* ---------- profil de primes (spec 004) ---------- */

/** Profil du salarié et primes auxquelles il donne droit ; les RH peuvent corriger le rattachement (RG-142). */
function ProfilPrimes({ e }: { e: Employee }) {
  const n = e.nni,
    p = profilOf(n),
    rh = canProf(),
    corr = profilCorrige(n);
  if (!rh && !p) return null;
  const val = corr ? (S.profEmp![n] || 'aucun') : '';
  return (
    <section className="sec" aria-labelledby="h-prof">
      <h3 id="h-prof">Profil de primes</h3>
      <p className="lede" style={{ margin: '0 0 8px' }}>
        {p ? (
          <>
            <b>{p.nom}</b> : {primesOf(n).map(libPrime).join(', ') || 'aucune prime'}
            {corr ? ' (choisi par les RH)' : ' (selon la règle du profil)'}.
          </>
        ) : (
          'Aucun profil : aucune prime ne peut être proposée.'
        )}
      </p>
      {rh && (
        <label className="field" htmlFor="f-prof" style={{ maxWidth: 360 }}>
          Rattachement
          <select
            id="f-prof"
            value={val}
            onChange={(ev) => {
              const v = ev.target.value;
              if (setProfilEmp([n], v === '' ? null : v === 'aucun' ? '' : v)) notify('Profil enregistré.', true);
              emit();
            }}
          >
            <option value="">Selon la règle</option>
            {profils().map((x) => (
              <option key={x.id} value={x.id}>
                {x.nom}
              </option>
            ))}
            <option value="aucun">Aucun profil</option>
          </select>
        </label>
      )}
    </section>
  );
}
