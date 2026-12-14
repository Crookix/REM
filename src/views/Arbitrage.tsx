import { canDecide, isDum } from '../state/model';
import { useEffect, useRef } from 'react';
import { Actions } from '../components/Actions';
import { EnvStrip } from '../components/Gauge';
import { Icon } from '../components/Icon';
import { fD, fE, fP, ini, plural as s, lc } from '../domain/format';
import type { EnvKey, Measure, Role } from '../domain/types';
import {
  alertOpen,
  alerts,
  amount,
  batchable,
  EMP,
  ENTITE,
  env,
  ENVS,
  isMod,
  myTeams,
  newSit,
  rate,
  baseLib,
  rhBatchable,
  rhOkMany,
  rhTodo,
  S,
  scopeMeasures,
  scopeTeams,
  stM,
  TEAM,
  mLib,
  TYPES,
  units,
  user,
  validateMany,
} from '../state/model';
import { arbLabel, emit, notify, openFiche, openModal, ui } from '../state/ui';
import { copy } from '../state/clipboard';

interface Tab {
  k: string;
  l: string;
  f: (m: Measure) => boolean;
  empty: [string, string];
}

/** Onglets propres à chaque profil, dans l'ordre où chacun travaille. */
function tabsFor(r: Role): Tab[] {
  const todo: Tab = {
    k: 'todo',
    l: r === 'dir' ? 'À arbitrer' : 'En arbitrage',
    f: (m) => r === 'dir' ? canDecide(m) : m.st === 'transmise',
    empty:
      r === 'dir'
        ? ['Rien à arbitrer pour l’instant.', 'Les mesures arrivent ici après validation du dossier par la direction.']
        : ['Aucune mesure en arbitrage.', 'Les mesures transmises par les managers apparaissent ici.'],
  };
  const ctl: Tab = {
    k: 'ctl',
    l: 'À contrôler',
    f: rhTodo,
    empty: ['Tous les contrôles sont faits.', 'Les nouvelles mesures transmises apparaîtront ici.'],
  };
  const al: Tab = {
    k: 'al',
    l: 'Avec alerte RH',
    f: (m) => m.st !== 'brouillon' && m.st !== 'validee' && alertOpen(m),
    empty: ['Aucune alerte RH ouverte.', 'Une mesure apparaît ici quand une règle de la campagne ou les RH la signalent.'],
  };
  const mod: Tab = {
    k: 'mod',
    l: 'Modifiées depuis l’envoi',
    f: isMod,
    empty: ['Aucune proposition modifiée depuis son envoi.', 'Une mesure ajustée après transmission apparaît ici.'],
  };
  const rv: Tab = {
    k: 'rv',
    l: r === 'manager' ? 'À corriger' : 'Renvoyées',
    f: (m) => m.st === 'renvoyee',
    empty:
      r === 'manager'
        ? ['Rien à corriger.', 'Si la direction vous renvoie une mesure, elle apparaît ici avec son message.']
        : ['Aucune mesure renvoyée.', 'Les mesures renvoyées aux managers apparaissent ici.'],
  };
  const va: Tab = {
    k: 'va',
    l: 'Validées',
    f: (m) => m.st === 'validee',
    empty: ['Aucune mesure validée pour l’instant.', 'Les décisions de la direction apparaissent ici.'],
  };
  const dr: Tab = {
    k: 'dr',
    l: 'Pas encore transmises',
    f: (m) => m.st === 'brouillon',
    empty: ['Aucun brouillon.', 'Tout ce qui a été proposé est transmis.'],
  };
  if (r === 'dir') return [todo, al, mod, rv, va];
  if (r === 'rh') return [ctl, al, mod, rv, va];
  if (r === 'coord') return [todo, ctl, al, rv, va];
  if (r === 'manager') return [rv, todo, va, dr];
  return [todo, rv, va, dr];
}

const INTRO: Record<Role, string> = {
  dir: 'Validez en une fois les mesures sans alerte, et une par une celles qui demandent une justification. Pour ajuster une proposition, ouvrez la fiche du salarié ; vous pouvez aussi la renvoyer au manager.',
  rh: 'Contrôlez les mesures transmises pendant l’arbitrage : marquez-les conformes, en lot si rien ne bloque, ou signalez une anomalie.',
  coord: 'Vue d’ensemble des contrôles RH et des décisions de la direction.',
  manager: 'Les décisions de la direction sur vos propositions, mesure par mesure. Corrigez ce qui vous est renvoyé puis transmettez de nouveau.',
  mdm: 'Les propositions de vos équipes et les décisions de la direction, en lecture.',
};

/** Contrôle RH d'une mesure ; « À contrôler » est tu quand il n'apprend rien (onglet des contrôles, managers). */
function RhCell({ m, pending }: { m: Measure; pending: boolean }) {
  const a = alerts(m);
  if (a.length)
    return m.ovr ? (
      <span className="al off">Outrepassée : « {m.ovr.j} »</span>
    ) : (
      <div className="stcell">
        {a.map((x, i) => (
          <span key={i} className="al wrap">
            <Icon n="alert" s={14} />
            {x}
          </span>
        ))}
      </div>
    );
  return m.rhOk ? (
    <span className="ck">
      <Icon n="check" s={14} />
      Conforme
    </span>
  ) : m.st === 'brouillon' || !pending ? (
    <span className="mut">–</span>
  ) : (
    <span className="mut">À contrôler</span>
  );
}

/** Proposition lisible : +2 NR, GF 8 à 9, 1 200 € (2,6 %). */
function val(m: Measure, v: number | boolean | undefined) {
  if (m.t === 'nr') return `+${+(v || 0)} NR`;
  if (m.t === 'gf') return v ? `GF ${EMP[m.nni].gf} à ${EMP[m.nni].gf + 1}` : 'Pas de changement';
  return fE(+(v || 0) || 0);
}

/** Note d'arbitrage, à relire et copier pour la réunion. */
function synthese(ids: string[]) {
  const ms = scopeMeasures().filter((m) => ids.includes(EMP[m.nni].team));
  const tr = ms.filter((m) => m.st === 'transmise'),
    al = tr.filter(alertOpen),
    md = ms.filter(isMod),
    va = ms.filter((m) => m.st === 'validee');
  const per = ids.length > 1 ? ENTITE : TEAM[ids[0]]?.nom || 'Aucune équipe';
  const lines = ids
    .map((id) => {
      const n = tr.filter((m) => EMP[m.nni].team === id).length;
      return n ? `- ${TEAM[id].nom} : ${n} mesure${s(n)}` : '';
    })
    .filter(Boolean);
  const over = (['nr', 'pp', 'pe', 'rc', 'gl'] as EnvKey[])
    .map((k) => {
      const d = env(ids, k);
      return d.prop > d.dot
        ? `- ${ENVS[k].lib} : dépassement de ${ENVS[k].u === 'nr' ? d.prop - d.dot + ' NR' : fE(d.prop - d.dot)}.`
        : '';
    })
    .filter(Boolean);
  return [
    `Point d’arbitrage, ${per}, au ${new Date().toLocaleDateString('fr-FR')}`,
    '',
    `${tr.length} mesure${s(tr.length)} restent à arbitrer, ${va.length} déjà validée${s(va.length)}.`,
    ...lines,
    '',
    'Points d’attention :',
    `- ${al.length} mesure${s(al.length)} avec une alerte RH ouverte${al.length ? ' (' + [...new Set(al.map((m) => EMP[m.nni].nom))].slice(0, 5).join(', ') + ')' : ''}.`,
    `- ${md.length} proposition${s(md.length)} modifiée${s(md.length)} depuis la transmission.`,
    ...(over.length ? over : ['- Aucune enveloppe en dépassement.']),
  ].join('\n');
}

/** Case « tout sélectionner », avec l'état intermédiaire quand une partie est cochée. */
function AllBox({ id, n, of, onChange }: { id: string; n: number; of: number; onChange: (on: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = n > 0 && n < of;
  }, [n, of]);
  return (
    <input
      ref={ref}
      id={id}
      type="checkbox"
      checked={of > 0 && n === of}
      disabled={!of}
      onChange={(e) => onChange(e.target.checked)}
    />
  );
}

export function Arbitrage() {
  const u = user(),
    r = isDum(u) ? 'mdm' : u.role,
    tabs = tabsFor(r),
    all = r === 'manager' ? myTeams(u) : scopeTeams(),
    tids = ui.AT2 && all.includes(ui.AT2) ? [ui.AT2] : all;
  const ms = scopeMeasures().filter((m) => (m.val || m.sent) && tids.includes(EMP[m.nni].team));
  const cnt = (t: Tab) => ms.filter(t.f).length;
  const def = r === 'manager' ? tabs.find((t) => cnt(t) > 0) || tabs[0] : tabs[0];
  const tab = tabs.find((t) => t.k === ui.AF) || def;
  const list = ms.filter(tab.f);
  const byEmp = new Map<string, Measure[]>();
  list
    .sort((a, b) => EMP[a.nni].nom.localeCompare(EMP[b.nni].nom))
    .forEach((m) => byEmp.set(m.nni, [...(byEmp.get(m.nni) || []), m]));
  const emps = [...byEmp.keys()];

  // sélection en lot : la direction valide, les RH marquent conformes
  const can = r === 'dir' ? batchable : r === 'rh' ? rhBatchable : null;
  const eligible = can ? list.filter(can).map((m) => m.nni + ':' + m.t) : [];
  const sel = [...ui.sel].filter((k) => eligible.includes(k));
  const toggle = (k: string, on: boolean) => {
    if (on) ui.sel.add(k);
    else ui.sel.delete(k);
    emit();
  };
  const setAll = (on: boolean) => {
    ui.sel.clear();
    if (on) eligible.forEach((k) => ui.sel.add(k));
    emit();
  };
  const run = () => {
    if (r === 'dir') validateMany(sel, notify);
    else rhOkMany(sel, notify);
    ui.sel.clear();
    emit();
  };
  const impact = (() => {
    const xs = sel.map((k) => S.m[k]);
    const nr = xs.filter((m) => m.t === 'nr' || m.t === 'gf').reduce((a, m) => a + units(m), 0),
      eur = xs.filter((m) => m.t !== 'nr' && m.t !== 'gf').reduce((a, m) => a + amount(m), 0);
    const p = [nr ? `${nr} NR` : '', eur ? fE(eur) : ''].filter(Boolean);
    return p.length ? `Soit ${p.join(' et ')}.` : '';
  })();
  // un onglet à statut unique n'a pas besoin de colonne Statut ; les brouillons n'ont pas encore de contrôle RH
  const showSt = !['todo', 'va', 'rv', 'dr'].includes(tab.k),
    showRh = tab.k !== 'dr';
  const cols = 3 + (can ? 1 : 0) + (showSt ? 1 : 0) + (showRh ? 1 : 0) + 1;
  const selTab = (k: string) => {
    ui.AF = k;
    ui.sel.clear();
    emit();
  };

  return (
    <>
      <div className="head">
        <div>
          <h1>{isDum(u) ? "Décisions de ma direction" : arbLabel(r)}</h1>
          <p className="lede">{isDum(u) ? 'Arbitrage final par la Directrice' : INTRO[r]}</p>
        </div>
        {(r === 'dir' || r === 'coord' || r === 'rh') && (
          <div className="head-acts">
            <button
              className="btn"
              onClick={() =>
                openModal({
                  title: 'Préparer le point d’arbitrage',
                  text: 'Brouillon calculé à partir des mesures du périmètre. Modifiez-le avant de le copier.',
                  label: 'Note',
                  value: synthese(tids),
                  tall: true,
                  ok: 'Copier la note',
                  onOk: (v) => {
                    copy(v, 'Note d’arbitrage copiée.');
                    return true;
                  },
                })
              }
            >
              <Icon n="copy" s={18} />
              Préparer le point d’arbitrage
            </button>
          </div>
        )}
      </div>

      {r !== 'manager' && <EnvStrip ids={tids} />}

      <div className="bar">
        <div className="seg" role="group" aria-label="Mesures affichées">
          {tabs.map((t) => (
            <button key={t.k} aria-pressed={tab.k === t.k} onClick={() => selTab(t.k)}>
              {t.l}
              <span className="n">{cnt(t)}</span>
            </button>
          ))}
        </div>
        {all.length > 1 && (
          <label className="field" htmlFor="at2">
            Équipe
            <select
              id="at2"
              value={ui.AT2}
              onChange={(e) => {
                ui.AT2 = e.target.value;
                ui.sel.clear();
                emit();
              }}
            >
              <option value="">Toutes</option>
              {all.map((id) => (
                <option key={id} value={id}>
                  {TEAM[id].nom}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {can && eligible.length > 0 && (
        <div className={'batch' + (sel.length ? ' on' : '')} role="region" aria-label="Action en lot">
          <label className="chk" htmlFor="selall">
            <AllBox id="selall" n={sel.length} of={eligible.length} onChange={setAll} />
            <span>
              {sel.length
                ? `${sel.length} mesure${s(sel.length)} sélectionnée${s(sel.length)}`
                : r === 'dir'
                  ? `Tout sélectionner : ${eligible.length} mesure${s(eligible.length)} sans alerte RH`
                  : `Tout sélectionner : ${eligible.length} mesure${s(eligible.length)} sans alerte`}
            </span>
          </label>
          {sel.length > 0 && r === 'dir' && <span className="imp">{impact}</span>}
          <span className="sp" />
          {sel.length > 0 && (
            <>
              <button className="btn sm quiet" onClick={() => setAll(false)}>
                Tout désélectionner
              </button>
              <button className="btn sm pri" onClick={run}>
                <Icon n="check" s={16} />
                {r === 'dir' ? `Valider ${sel.length} mesure${s(sel.length)}` : `Marquer ${sel.length} conforme${s(sel.length)}`}
              </button>
            </>
          )}
        </div>
      )}

      {list.length ? (
        <div className="scroll">
          <table className="arb">
            <caption className="sr">
              {tab.l} : {list.length} mesure{s(list.length)} pour {emps.length} salarié{s(emps.length)}
            </caption>
            <thead>
              <tr>
                {can && (
                  <th className="ckc">
                    <span className="sr">Sélection</span>
                  </th>
                )}
                <th>Mesure</th>
                <th>Proposition</th>
                <th>Effet</th>
                {showRh && <th>Contrôle RH</th>}
                {showSt && <th>Statut</th>}
                <th className="r">
                  <span className="sr">Actions</span>
                </th>
              </tr>
            </thead>
            {emps.map((n) => {
              const e = EMP[n],
                ns = newSit(n),
                gain = ns.fixe - e.fixe;
              return (
                <tbody key={n} className="emp">
                  <tr>
                    <th scope="rowgroup" colSpan={cols}>
                      <div className="ehead">
                        <span className="av" aria-hidden="true">
                          {ini(e.nom)}
                        </span>
                        <span>
                          <button className="nm" onClick={() => openFiche(n, emps)}>
                            {e.nom}
                          </button>
                          <span className="meta">
                            {' '}
                            {e.poste}
                            {all.length > 1 && `, ${TEAM[e.team].nom}`}
                          </span>
                        </span>
                        <span className="meta">
                          {e.ns ? 'Non statutaire' : `GF ${e.gf}, NR ${e.nr}`}, fixe {fE(e.fixe)}
                          {gain > 0 && <> ; {fE(ns.fixe)} après campagne</>}
                        </span>
                      </div>
                    </th>
                  </tr>
                  {byEmp.get(n)!.map((m) => {
                    const k = m.nni + ':' + m.t,
                      s2 = stM(m),
                      ok = can ? can(m) : false;
                    return (
                      <tr key={k} className={ui.sel.has(k) && ok ? 'sel' : undefined}>
                        {can && (
                          <td className="ckc">
                            <input
                              type="checkbox"
                              aria-label={`${e.nom}, ${lc(TYPES[m.t].lib)}${ok ? '' : r === 'dir' ? ', à valider seule : alerte RH' : ', non sélectionnable'}`}
                              checked={ok && ui.sel.has(k)}
                              disabled={!ok}
                              onChange={(ev) => toggle(k, ev.target.checked)}
                            />
                          </td>
                        )}
                        <td>
                          {mLib(m)}
                          {m.pri && <span className="sub">{m.pri === 'P1' ? 'P1' : `${m.pri}, indicative, hors enveloppe`}</span>}
                        </td>
                        <td className="num">
                          <span className={m.st === 'validee' ? '' : 'chg'}>{val(m, m.val)}</span>
                          {m.t === 'pp' && <span className="delta">{fP(rate(m.nni, +m.val, 'pp'))} {baseLib(m.nni, 'pp')}</span>}
                          {isMod(m) && <span className="before">Transmis : {val(m, m.sent)}</span>}
                        </td>
                        <td className="num">{fD(m.date)}</td>
                        {showRh && (
                          <td className="rhc">
                            <RhCell m={m} pending={tab.k !== 'ctl' && r !== 'manager' && r !== 'mdm'} />
                            {m.st === 'renvoyee' && m.ret && <span className="sub wrap">Message : « {m.ret} »</span>}
                          </td>
                        )}
                        {showSt && (
                          <td>
                            <span className={'pill ' + s2.c}>{s2.l}</span>
                          </td>
                        )}
                        <td>
                          <div className="acts">
                            {r === 'manager' && m.st === 'renvoyee' ? (
                              <button className="btn sm pri" onClick={() => openFiche(n, emps)}>
                                Corriger
                              </button>
                            ) : (
                              <Actions m={m} />
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              );
            })}
          </table>
        </div>
      ) : (
        <div className="empty">
          <b>{tab.empty[0]}</b>
          {tab.empty[1]}
        </div>
      )}
      {r === 'dir' && list.some((m) => m.st === 'transmise' && alertOpen(m)) && (
        <p className="note">
          Une mesure avec une alerte RH ouverte se valide seule, avec une justification gardée dans son historique.
        </p>
      )}
    </>
  );
}
