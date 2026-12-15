import { disp, isDum } from '../state/model';
import { Actions, hasActions } from '../components/Actions';
import { EnvStrip } from '../components/Gauge';
import { Icon } from '../components/Icon';
import { fD, fE, fP, ini, plural as s } from '../domain/format';
import type { Measure, Role } from '../domain/types';
import {
  alerts,
  EMP,
  isMod,
  myTeams,
  newSit,
  rate,
  baseLib,
  scopeMeasures,
  scopeTeams,
  stM,
  TEAM,
  mLib,
  user,
} from '../state/model';
import { emit, openFiche, ui } from '../state/ui';

interface Tab {
  k: string;
  l: string;
  f: (m: Measure) => boolean;
  empty: string;
}

/**
 * Où en sont les mesures. Il n'y a pas de décision mesure par mesure : le circuit valide le dossier
 * de chaque équipe (N+1, CODIR, Directrice) et la validation finale valide toutes ses mesures.
 */
function tabsFor(r: Role): Tab[] {
  const cours: Tab = {
    k: 'cours',
    l: 'En validation',
    f: (m) => m.st === 'transmise',
    empty: 'Aucune mesure en cours de validation.',
  };
  const al: Tab = {
    k: 'al',
    l: 'Avec alerte RH',
    f: (m) => m.st !== 'brouillon' && m.st !== 'validee' && alerts(m).length > 0,
    empty: 'Aucune alerte RH ouverte.',
  };
  const rv: Tab = {
    k: 'rv',
    l: r === 'manager' ? 'À corriger' : 'Renvoyées',
    f: (m) => m.st === 'renvoyee',
    empty: r === 'manager' ? 'Rien à corriger.' : 'Aucune mesure renvoyée.',
  };
  const va: Tab = {
    k: 'va',
    l: 'Validées',
    f: (m) => m.st === 'validee',
    empty: 'Aucune mesure validée pour l’instant.',
  };
  const dr: Tab = {
    k: 'dr',
    l: 'Pas encore transmises',
    f: (m) => m.st === 'brouillon',
    empty: 'Aucun brouillon.',
  };
  return r === 'manager' ? [rv, cours, va, dr] : [cours, al, rv, va, dr];
}

/** Proposition lisible : +2 NR, GF 8 à 9, 1 200 € (2,6 %). */
function val(m: Measure, v: number | boolean | undefined) {
  if (m.t === 'nr' || m.t === 'rs') return `+${+(v || 0)} NR`;
  if (m.t === 'gf') return v ? `GF ${EMP[m.nni].gf} à ${EMP[m.nni].gf + 1}` : 'Pas de changement';
  if (m.t === 'jd') return disp('jd', v, m.nni);
  return fE(+(v || 0) || 0);
}

export function Validation() {
  const u = user(),
    r: Role = isDum(u) ? 'mdm' : u.role,
    tabs = tabsFor(r),
    all = r === 'manager' ? myTeams(u).filter((t) => scopeTeams().includes(t)) : scopeTeams(),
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
  // un onglet à statut unique n'a pas besoin de colonne Statut ; la colonne Alertes n'apparaît que s'il y en a
  const showSt = tab.k === 'al',
    showAl = list.some((m) => alerts(m).length > 0 || (m.st === 'renvoyee' && !!m.ret)),
    showAct = (r === 'manager' && tab.k === 'rv') || list.some(hasActions);
  const cols = 3 + (showAl ? 1 : 0) + (showSt ? 1 : 0) + (showAct ? 1 : 0);
  const selTab = (k: string) => {
    ui.AF = k;
    emit();
  };

  return (
    <>
      <div className="head">
        <div>
          <h1>Validations</h1>
        </div>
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
      </div>

      {list.length ? (
        <div className="scroll">
          <table className="arb">
            <caption className="sr">
              {tab.l} : {list.length} mesure{s(list.length)} pour {emps.length} salarié{s(emps.length)}
            </caption>
            <thead>
              <tr>
                <th>Mesure</th>
                <th>Proposition</th>
                <th>Effet</th>
                {showAl && <th>Alertes</th>}
                {showSt && <th>Statut</th>}
                {showAct && (
                  <th className="r">
                    <span className="sr">Actions</span>
                  </th>
                )}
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
                      a = alerts(m),
                      msg = m.st === 'renvoyee' && m.ret;
                    return (
                      <tr key={k}>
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
                        {showAl && (
                          <td className="rhc">
                            {a.length > 0 && (
                              <div className="stcell">
                                {a.map((x, i) => (
                                  <span key={i} className="al wrap">
                                    <Icon n="alert" s={14} />
                                    {x}
                                  </span>
                                ))}
                              </div>
                            )}
                            {!a.length && !msg && <span className="mut">–</span>}
                            {msg && <span className="sub wrap">Message : « {m.ret} »</span>}
                          </td>
                        )}
                        {showSt && (
                          <td>
                            <span className={'pill ' + s2.c}>{s2.l}</span>
                          </td>
                        )}
                        {showAct && (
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
                        )}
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
          <b>{tab.empty}</b>
        </div>
      )}
    </>
  );
}
