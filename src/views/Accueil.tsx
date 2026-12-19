import { branches, changeScope, HomePath } from '../components/ScopePicker';
import { enSaisie, selectedPath, locked, isDum, pendingFor, dossierValide, dumOwner, grps, repState, teamKey, TEAMS, refC, user as currentUser } from '../state/model';
import { useState, type ReactNode } from 'react';
import { EnvStrip, Gauge, gaugeLabel, Meter } from '../components/Gauge';
import { Dashboard, Kpi } from '../components/Dashboard';
import { Icon } from '../components/Icon';
import { Ruler } from '../components/Ruler';
import { fE, fL, plural, lc } from '../domain/format';
import type { EnvKey, Measure } from '../domain/types';
import {
  alerteATraiter,
  basSalaire,
  sansProfil,
  camp,
  canAdm,
  E,
  EMP,
  env,
  ENVS,
  examined,
  gOf,
  isMod,
  liveMeasures,
  myTeams,
  orgDiagnostic,
  phase,
  progress,
  S,
  scopeMeasures,
  scopeTeams,
  dossier,
  saisieBloquee,
  TEAM,
  libMesure,
  user,
  Y,
  announced,
} from '../state/model';
import { copy } from '../state/clipboard';
import { ReviewFlow, inspect, validerSaisie } from '../components/ReviewFlow';
import { go, goAdmin, openFiche, ui, type AdminTab } from '../state/ui';

const first = (nom: string) => nom.split(' ')[0];
const s = plural;

function Todo({ ic, icls, children, action }: { ic: string; icls?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <li>
      <span className={'ic ' + (icls || '')} aria-hidden="true">
        <Icon n={ic} s={16} />
      </span>
      <div className="tx">{children}</div>
      {action}
    </li>
  );
}

/** Ce qui attend le membre du CODIR sur ses dotations NR : directions sans dotation DRH, NR encore à répartir. */
function dumNR() {
  const u = currentUser();
  if (!isDum(u)) return { waiting: [] as string[], toSplit: 0 };
  const mine = grps().filter(g => dumOwner(g) === u.id && TEAMS.some(t => gOf(t.id) === g));
  if (!camp().rep?.nr) return { waiting: mine, toSplit: 0 };
  const st = repState('nr');
  return {
    waiting: [] as string[],
    toSplit: mine.reduce((n, g) => {
      const dir = st.c.v[JSON.stringify(['DUM', g])] ?? 0;
      const teams = TEAMS.filter(t => gOf(t.id) === g).reduce((a, t) => a + (st.c.v[teamKey(t.id)] ?? 0), 0);
      return n + Math.max(0, dir - teams);
    }, 0),
  };
}

/** Ouvre les propositions filtrées : « al » = alertes, « cours » = transmis en attente. */
const goArb = (f: 'cours' | 'mod' | 'al' | 'all') => {
  ui.F = { q: '', grp: '', team: '', gf: '', anc: '', st: '', al: '', age: '' };
  ui.F.st = f === 'cours' ? 'sent' : f === 'mod' ? 'mod' : '';
  ui.F.al = f === 'al' ? 'rh' : '';
  go('saisie');
};

/* ======================================================= manager */

function ManagerHome() {
  const u = user(),
    c = camp(),
    ph = phase(),
    ts = myTeams(u).filter(t=>scopeTeams().includes(t)),
    emps = E.filter((e) => ts.includes(e.team)).sort((a, b) => a.nom.localeCompare(b.nom)),
    ids = emps.map((e) => e.nni),
    p = progress(ts),
    open = c.statut === 'ouverte';
  const back = ts.filter((id) => dossier(id)?.reason);
  const pending = ts.filter((id) => pendingFor(id));
  const notExam = emps.filter((e) => !examined(e.nni) && !saisieBloquee(e.team));
  const unsent = ts.filter((t) => !saisieBloquee(t));
  const longWait = emps.filter(
    (e) => open && !saisieBloquee(e.team) && !e.ns && e.last && Y() - e.last >= 4 && !liveMeasures(e.nni).some((m) => m.t === 'nr' || m.t === 'gf'),
  );
  const toAnnounce = emps.filter((e) => dossierValide(e.team) && examined(e.nni) && !announced(e.nni));
  const nrE = env(ts, 'nr');
  const teamName = ts.length === 1 ? TEAM[ts[0]].nom : `${ts.length} équipes`;
  const lede = teamName;

  let primary: ReactNode = null;
  if (open && back.length)
    primary = (
      <button className="btn pri lg" onClick={() => inspect(back[0])}>
        Corriger mon dossier{back.length > 1 && ` · ${TEAM[back[0]].nom}`}
      </button>
    );
  else if (open && notExam.length)
    primary = (
      <button className="btn pri lg" onClick={() => openFiche(notExam[0].nni, ids)}>
        {p.exam ? 'Continuer la revue' : 'Commencer la revue'}
      </button>
    );
  else if (open && unsent.length)
    primary = (
      <button className="btn pri lg" onClick={() => (unsent.length === 1 ? validerSaisie(unsent[0]) : goArb('all'))}>
        {unsent.length === 1 ? 'Transmettre mes propositions' : `Transmettre mes propositions (${unsent.length} équipes)`}
      </button>
    );
  else if (pending.length)
    primary = (
      <button className="btn pri lg" onClick={() => pending.length === 1 ? inspect(pending[0]) : goArb('cours')}>
        Suivre ma validation
      </button>
    );
  else if (toAnnounce.length)
    primary = (
      <button className="btn pri lg" onClick={() => go('annonces')}>
        Préparer mes annonces
      </button>
    );

  const overBudget = open && nrE.prop > nrE.dot && !ts.every(dossierValide);
  const allDone = !open || !unsent.length;
  if (!ts.length)
    return (
      <div className="empty">
        <h1 className="h-s">Bonjour {u.nom.split(' ')[0]}</h1>
        <b>Aucune équipe des données actuelles n’est rattachée à votre profil.</b>
        <p>Demandez aux RH de vérifier l’équipe de votre habilitation : elle doit reprendre le libellé FSDUM de l’extraction.</p>
      </div>
    );
  return (
    <>
      <div className="hello">
        <div>
          <h1>Mon équipe</h1>
          <p className="lede">{lede}</p>
        </div>
        {primary && <div className="hello-acts">{primary}</div>}
      </div>
      <div className="home-priorities sec">
        <section aria-labelledby="s-todo">
          <h2 id="s-todo">À faire</h2>
          {allDone && !toAnnounce.length ? (
            <div className="done-msg">
              <Icon n="check" s={20} />
              <div>
                <b>Aucune action en attente.</b>
                {(ph === 'saisie' || ph === 'validation') && (
                  <p>Validation finale jusqu’au {fL(c.arb)}.</p>
                )}
              </div>
            </div>
          ) : (
            <ul className="todo">
              {open && back.map((id) => (
                <Todo key={id} ic="back" icls="w"
                  action={back.length > 1 && id !== back[0] && <button className="btn sm" onClick={() => inspect(id)}>Corriger</button>}>
                  <b>{TEAM[id].nom}</b> · Correction demandée
                  <span className="text-note">« {dossier(id)?.reason} »</span>
                </Todo>
              ))}
              {open && !back.length && !notExam.length && unsent.length > 0 && (
                <Todo ic="info">Revue terminée. Vos propositions sont prêtes à être transmises.</Todo>
              )}
              {open && notExam.length > 0 && (
                <Todo
                  ic="user"
                  icls="b"
                  action={back.length > 0 && (
                    <button className="btn sm" onClick={() => openFiche(notExam[0].nni, ids)}>
                      Examiner
                    </button>
                  )}
                >
                  <b>
                    {notExam.length} salarié{s(notExam.length)} à examiner
                  </b>
                  <span className="text-note">
                    {notExam
                      .slice(0, 4)
                      .map((e) => e.nom)
                      .join(', ')}
                    {notExam.length > 4 ? ` et ${notExam.length - 4} autre${s(notExam.length - 4)}` : ''}
                  </span>
                </Todo>
              )}
              {toAnnounce.length > 0 && (
                <Todo
                  ic="annonces"
                  icls="ok"
                  action={(pending.length > 0 || (open && unsent.length > 0)) && (
                    <button className="btn sm" onClick={() => go('annonces')}>
                      Annonces
                    </button>
                  )}
                >
                  <b>
                    {toAnnounce.length} annonce{s(toAnnounce.length)} à préparer
                  </b>
                </Todo>
              )}
            </ul>
          )}
        </section>
        {(overBudget || longWait.length > 0) && (
          <section aria-labelledby="s-att">
            <h2 id="s-att">Points d’attention</h2>
            <ul className="todo">
              {overBudget && (
                <Todo ic="alert" icls="o">
                  <b>
                    Enveloppe NR dépassée de {nrE.prop - nrE.dot} NR
                  </b>
                  <span className="text-note">
                    Dépassement signalé à la direction.
                  </span>
                </Todo>
              )}
              {longWait.map((e) => (
                <Todo
                  key={e.nni}
                  ic="clock"
                  action={
                    <button className="btn sm" onClick={() => openFiche(e.nni, ids)}>
                      Ouvrir la fiche
                    </button>
                  }
                >
                  <b>{e.nom}</b> n’a pas eu d’avancement depuis {e.last}
                </Todo>
              ))}
            </ul>
          </section>
        )}
      </div>
      <section className="sec" aria-labelledby="s-tdb">
        <h2 id="s-tdb">Avancement de la revue</h2>
        <div className="kpis review-progress">
          <Kpi
            main
            id="k-ex"
            ic="check"
            label="Salariés examinés"
            value={p.exam}
            unit={`sur ${p.n}`}
            sub={p.n - p.exam ? `${p.n - p.exam} à examiner` : 'Tous examinés'}
            ring={[p.exam, p.n]}
          />
          <Kpi
            id="k-tr"
            ic="validation"
            label="Mesures en validation"
            value={p.sent}
            sub={`${p.draft} brouillon${s(p.draft)}, ${p.back} à corriger`}
            ring={[p.sent, p.val + p.sent + p.back + p.draft]}
          />
          <Kpi
            id="k-va"
            ic="check"
            label="Mesures validées"
            value={p.val}
            sub={`sur ${p.val + p.sent + p.back + p.draft} mesures`}
            ring={[p.val, p.val + p.sent + p.back + p.draft]}
          />
        </div>
      </section>
      <section className="sec" aria-labelledby="s-env">
        <h2 id="s-env">{ts.length === 1 ? 'Vos enveloppes' : 'Enveloppes de vos équipes'}</h2>
        <EnvStrip ids={ts} />
      </section>
      <Ruler c={c} />
    </>
  );
}

/* ======================================================= pilotage (N+2, direction, RH) */

/** Une équipe a transmis : son manager a transmis ses propositions et le dossier est parti dans le circuit. */
const teamSent = (t: string) => locked(t);

function relance(t: string) {
  const c = camp(),
    p = progress([t]),
    T = TEAM[t];
  const left = p.n - p.exam;
  const txt = `Bonjour ${first(T.mgr)},\n\nLes propositions de la ${c.nom.toLowerCase()} sont attendues avant le ${fL(c.trans)}.${left ? ` Il reste ${left} salarié${s(left)} à examiner` : ''}${left && p.draft ? ' et' : left ? '' : ' Il reste'}${p.draft ? ` ${p.draft} mesure${s(p.draft)} en brouillon` : ''}${left || p.draft ? ` dans l’équipe ${T.nom}.` : ''}\n\nMerci !`;
  copy(txt, `Message de relance pour ${T.mgr} copié.`);
}

function TeamsTable({ ids }: { ids: string[] }) {
  const groups=branches(ids);
  const leaf=!groups.length;
  const rows=leaf ? ids.map(id=>({name:TEAM[id].nom,ids:[id],path:selectedPath()})) : groups;
  const r = user().role,
    ph = phase(),
    canNudge = (r === 'mdm' || r === 'rh') && ph === 'saisie';
  return (
    <div className="scroll">
      <table>
        <caption className="sr">Avancement</caption>
        <thead>
          <tr>
            <th>{leaf ? 'Structure' : selectedPath().length ? 'Périmètre' : 'Direction'}</th>
            <th className="w-m">Salariés examinés</th>
            <th className="r">Brouillons</th>
            <th className="r">En validation</th>
            <th className="r">À corriger</th>
            <th className="r">Validées</th>
            <th className="w-m">{ENVS.nr.lib}</th>
            <th className="r">
              <span className="sr">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => {
            const t=row.ids[0], p=progress(row.ids), d=env(row.ids,'nr');
            return (
              <tr key={t}>
                <td>
                  <button
                    className="nm"
                    onClick={() => {
                      if (!leaf) {
                        changeScope(row.path);
                        return;
                      }
                      inspect(t);
                    }}
                  >
                    {row.name}{!leaf && <span aria-hidden="true"> ›</span>}
                  </button>
                  {leaf && <span className="text-note">{TEAM[t].mgr}</span>}
                </td>
                <td>
                  <Meter
                    parts={[{ v: p.exam, c: 'v' }]}
                    total={p.n}
                    label={`${p.exam} salariés examinés sur ${p.n}`}
                    text={
                      <span>
                        <b>{p.exam}</b> sur {p.n}
                      </span>
                    }
                  />
                </td>
                <td className="r num">{p.draft || <span className="mut">0</span>}</td>
                <td className="r num">{p.sent}</td>
                <td className="r num">{p.back || <span className="mut">0</span>}</td>
                <td className="r num">{p.val}</td>
                <td>
                  <div className="gcell">
                    <Gauge d={d} u="nr" sm />
                    <span className={'num' + (d.prop > d.dot ? ' over' : '')}>
                      {d.prop} sur {d.dot}
                    </span>
                  </div>
                </td>
                <td>
                  <div className="acts">
                    {leaf && canNudge && !teamSent(t) && (
                      <button className="btn sm" onClick={() => relance(t)}>
                        <Icon n="copy" s={14} />
                        Copier une relance
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Attention({ ids, splitInHeader }: { ids: string[]; splitInHeader: boolean }) {
  const ms = scopeMeasures(),
    ph = phase();
  const items: ReactNode[] = [];
  const al = ms.filter(alerteATraiter);
  if (al.length)
    items.push(
      <Todo
        key="al"
        ic="alert"
        icls="w"
        action={
          <button className="btn sm" onClick={() => goArb('al')}>
            Voir les alertes concernées
          </button>
        }
      >
        <b>
          {al.length} mesure{s(al.length)} avec une alerte RH
        </b>
        <span className="text-note">
          {[...new Set(al.map((m) => EMP[m.nni].nom))].slice(0, 4).join(', ')}
        </span>
      </Todo>,
    );
  const md = ms.filter(isMod);
  if (md.length)
    items.push(
      <Todo
        key="mod"
        ic="info"
        action={
          <button className="btn sm" onClick={() => goArb('mod')}>
            Voir les modifications
          </button>
        }
      >
        <b>
          {md.length} proposition{s(md.length)} modifiée{s(md.length)} depuis l’envoi
        </b>
        <span className="text-note">{md.map((m: Measure) => `${EMP[m.nni].nom}, ${lc(libMesure(m.nni, m.t))}`).join(' ; ')}</span>
      </Todo>,
    );
  if (canAdm()) {
    const issues = orgDiagnostic();
    if (issues.length)
      items.push(
        <Todo key="org" ic="orga" icls="w" action={<button className="btn sm" onClick={() => go('orga')}>Organigramme</button>}>
          <b>{issues.length} point{s(issues.length)} à compléter dans l’organigramme</b>
          <span className="text-note">{issues.map(i => i.label).join(' ; ')}.</span>
        </Todo>,
      );
    const sp = sansProfil(ids);
    if (sp.length)
      items.push(
        <Todo key="prof" ic="alert" icls="w" action={<button className="btn sm" onClick={() => goAdmin('profils')}>Profils</button>}>
          <b>
            {sp.length} salarié{s(sp.length)} sans profil de primes
          </b>
          <span className="text-note">Aucune prime ne peut leur être proposée tant qu’ils n’ont pas de profil.</span>
        </Todo>,
      );
    const bas = E.filter((e) => ids.includes(e.team) && basSalaire(e.nni));
    if (bas.length)
      items.push(
        <Todo
          key="bas"
          ic="alert"
          icls="w"
          action={
            <button
              className="btn sm"
              onClick={() => {
                ui.F = { q: '', grp: '', team: '', gf: '', anc: '', st: '', al: 'motif', age: '' };
                go('saisie');
              }}
            >
              Voir
            </button>
          }
        >
          <b>
            {bas.length} salarié{s(bas.length)} sous le plafond bas salaire
          </b>
          <span className="text-note">Repérés avec le salaire annuel calculé, sous {fE(refC().basSalaire)}.</span>
        </Todo>,
      );
  }
  const levels=branches(ids);
  const rows=levels.length ? levels : ids.map(id=>({name:TEAM[id].nom,ids:[id]}));
  const dum = isDum(currentUser()), nr = dumNR();
  if (dum && camp().statut !== 'cloturee') {
    nr.waiting.forEach(g =>
      items.push(
        <Todo key={'dot' + g} ic="clock">
          <b>{g} : dotation NR en attente de la DRH</b>
        </Todo>,
      ),
    );
    if (nr.toSplit && !splitInHeader)
      items.push(
        <Todo key="split" ic="info" action={<button className="btn sm" onClick={() => goAdmin('env')}>Répartir</button>}>
          <b>{nr.toSplit} NR à répartir</b>
        </Todo>,
      );
    // le CODIR répartit les NR équipe par équipe : un dépassement se lit à la maille de l'équipe
    ids.forEach(id => {
      const d = env([id], 'nr');
      if (d.prop > d.dot)
        items.push(
          <Todo key={id + 'nr-team'} ic="alert" icls="o" action={!nr.toSplit && !nr.waiting.includes(gOf(id)) && <button className="btn sm" onClick={() => goAdmin('env')}>Ajuster</button>}>
            <b>{TEAM[id].nom}</b> : {lc(ENVS.nr.lib)} dépassée de {d.prop - d.dot} NR
            <span className="text-note">{gaugeLabel(d, 'nr')}.</span>
          </Todo>,
        );
    });
  }
  rows.forEach(row =>
    (['nr', 'pp', 'pe', 'rc'] as EnvKey[]).filter(k => !(dum && k === 'nr')).forEach((k) => {
      const d = env(row.ids, k);
      if (d.prop > d.dot && d.dot >= 0 && (k !== 'rc' || d.dot > 0 || d.prop > 0))
        items.push(
          <Todo key={row.ids[0] + k} ic="alert" icls="o">
            <b>{row.name}</b> : {lc(ENVS[k].lib)} dépassée de{' '}
            {ENVS[k].u === 'nr' ? `${d.prop - d.dot} NR` : fE(d.prop - d.dot)}
            <span className="text-note">{gaugeLabel(d, ENVS[k].u)}.</span>
          </Todo>,
        );
    }),
  );
  if (ph === 'saisie' || ph === 'validation') {
    const none = rows.filter(row => !row.ids.some(teamSent));
    if (none.length)
      items.push(
        <Todo key="none" ic="clock">
          <b>
            {none.length === 1 ? `Aucune équipe de ${none[0].name} n’a encore transmis sa saisie` : `${none.length} structures n’ont encore aucune équipe qui a transmis sa saisie`}
          </b>
          <span className="text-note">
            {none.length > 1 ? none.map(row => row.name).join(', ') + '. ' : ''}Date limite : {fL(camp().trans)}.
          </span>
        </Todo>,
      );
  }
  if (!items.length) return null;
  return (
    <section className="sec" aria-labelledby="s-att">
      <h2 id="s-att">Points d’attention</h2>
      <ul className="todo">{items.slice(0, 3)}</ul>
      {items.length > 3 && (
        <details className="more-alerts">
          <summary>{items.length - 3} autre{s(items.length - 3)} point{s(items.length - 3)} d’attention</summary>
          <ul className="todo">{items.slice(3)}</ul>
        </details>
      )}
    </section>
  );
}

/** Étapes de préparation d'une campagne, pour les RH. */
function Prep() {
  const c = camp(),
    tot = (k: EnvKey) => scopeTeams().reduce((a, t) => a + env([t], k).dot, 0);
  const order = c.ouv < c.trans && c.trans < c.arb && (!c.clo || c.arb <= c.clo);
  const steps: { done: boolean; t: string; sub: string; tab: string }[] = [
    {
      done: order,
      t: 'Calendrier',
      sub: order ? `Ouverture le ${fL(c.ouv)}. ${c.clo ? "Clôture indicative le " + fL(c.clo) + "." : "Clôture manuelle, date à définir."}` : 'Les dates ne se suivent pas encore.',
      tab: 'campagne',
    },
    {
      done: tot('nr') > 0 && tot('gl') > 0,
      t: 'Répartition des enveloppes',
      sub: `${tot('nr')} NR, ${fE(tot('pp'))} de ${lc(ENVS.pp.lib)}, enveloppe globale ${fE(tot('gl'))}.`,
      tab: 'env',
    },
    { done: true, t: 'Référentiels', sub: refC().src ? `Fichier Paramètre importé (${refC().src!.file}).` : `Valeurs du fichier Paramètre ${refC().annee}.`, tab: 'referentiels' },
    {
      done: !!S.imp,
      t: 'Données des salariés',
      sub: S.imp ? `Extraction importée le ${S.imp.date}.` : 'Données de démonstration : importez l’extraction « Outil Reconnaissance ».',
      tab: 'donnees',
    },
    { done: (S.del || []).length > 0, t: 'Délégations', sub: `${(S.del || []).length} délégation${s((S.del || []).length)} prévue${s((S.del || []).length)}.`, tab: 'delegations' },
  ];
  return (
    <section className="panel mt7" aria-labelledby="s-prep">
      <h2 id="s-prep">Préparer {c.nom}</h2>
      <ol className="steps">
        {steps.map((x) => (
          <li key={x.t} className={x.done ? 'done' : ''}>
            <div>
              <b>{x.t}</b>
              <span className="text-note">{x.sub}</span>
            </div>
            <button
              className="btn sm"
              onClick={() => {
                goAdmin(x.tab as AdminTab);
              }}
            >
              {x.done ? 'Revoir' : 'Compléter'}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

function PilotageHome() {
  const [queueOpen, setQueueOpen] = useState(false);
  const u = user(),
    r = u.role,
    c = camp(),
    ph = phase(),
    ids = scopeTeams(),
    ms = scopeMeasures(),
    p = progress(ids);
  const enCours = ms.filter((m) => m.st === 'transmise'),
    mine = ids.filter((id) => pendingFor(id) === u.id),
    levels = branches(ids),
    sent = levels.filter(row => row.ids.every(teamSent)).length,
    teamsSent = ids.filter(teamSent).length;
  const dum = isDum(u), nr = dumNR();
  const lede = (() => {
    if (mine.length && c.statut === 'ouverte') return `Validation avant le ${fL(c.arb)}`;
    if (dum && c.statut === 'ouverte' && (ph === 'saisie' || ph === 'validation')) {

      if (nr.toSplit) return `${nr.toSplit} NR à répartir`;
      if (nr.waiting.length) return 'Dotation NR en attente de la DRH';
      return `Validation avant le ${fL(c.arb)}`;
    }
    if (ph === 'preparation') return `Ouverture le ${fL(c.ouv)}`;
    if (ph === 'cloturee') return 'Campagne clôturée';
    if (ph === 'annonces') return 'Campagne en phase d’annonce';
    return ph === 'saisie' ? `Transmission avant le ${fL(c.trans)}` : `Validation finale avant le ${fL(c.arb)}`;
  })();
  const splitInHeader = dum && nr.toSplit > 0 && !mine.length && c.statut === 'ouverte';
  const cta =
    mine.length && c.statut === 'ouverte' ? (
      <button className="btn pri lg" aria-expanded={mine.length > 1 ? queueOpen : undefined}
        onClick={() => mine.length === 1 ? inspect(mine[0]) : setQueueOpen(!queueOpen)}>
        {mine.length === 1 ? 'Examiner le dossier à valider' : `${queueOpen ? 'Masquer' : 'Examiner'} les ${mine.length} dossiers à valider`}
      </button>
    ) : r === 'rh' && enCours.length && ph !== 'preparation' ? (
      <button className="btn pri lg" onClick={() => goArb('cours')}>
        Suivre les validations
      </button>
    ) : splitInHeader ? (
      <button className="btn pri lg" onClick={() => goAdmin('env')}>
        Répartir les NR
      </button>
    ) : (r === 'mdm' || dum) && levels.length ? (
      <button className="btn pri lg" onClick={() => goArb('all')}>
        Voir les propositions
      </button>
    ) : r === 'rh' && c.statut === 'preparation' ? (
      <button className="btn pri lg" onClick={() => goAdmin('campagne')}>
        Préparer la campagne
      </button>
    ) : (r === 'rh' || (r === 'dir' && !dum)) && c.statut !== 'cloturee' ? (
      <button className="btn pri lg" onClick={() => goAdmin('env')}>
        Répartir les enveloppes
      </button>
    ) : null;
  return (
    <>
      <div className="hello">
        <div>
          <h1>{isDum(u) ? 'Ma direction' : r === 'dir' ? 'Pilotage de la campagne' : r === 'rh' ? 'Pilotage RH' : 'Suivi de la campagne'}</h1>
          <p className="lede">{lede}</p>
        </div>
        {cta && <div className="hello-acts">{cta}</div>}
      </div>
      {queueOpen && mine.length > 1 && c.statut === 'ouverte' && <ReviewFlow showQueue />}
      {r === 'rh' && c.statut === 'preparation' && <Prep />}
      <Attention ids={ids} splitInHeader={splitInHeader} />
      <section className="sec" aria-labelledby="s-teams">
        <div className="sec-h">
          <h2 id="s-teams">{!selectedPath().length && levels.length ? 'Avancement par direction' : 'Avancement'}</h2>
          {!levels.length && <button className="btn" onClick={() => goArb('all')}>Voir les salariés</button>}
        </div>
        <HomePath />
        <div className="tiles pilot-progress">
          <div className="tile">
            <span className="tile-l">Équipes ayant transmis</span>
            <span className="tile-v">{teamsSent} <small>sur {ids.length}</small></span>
            {levels.length > 0 && (
              <span className="tile-s">{selectedPath().length ? 'Structures' : 'Directions'} au complet · {sent} sur {levels.length}</span>
            )}
          </div>
          <div className="tile">
            <span className="tile-l">Mesures en validation</span>
            <span className="tile-v">{p.sent}</span>
            {mine.length > 0 && <span className="tile-s">{mine.length} dossier{s(mine.length)} à valider</span>}
          </div>
          <div className="tile">
            <span className="tile-l">Mesures validées</span>
            <span className="tile-v">{p.val} <small>sur {p.val + p.sent + p.back + p.draft}</small></span>
            <span className="tile-s">{p.draft} brouillon{s(p.draft)}, {p.back} à corriger</span>
          </div>
        </div>
        <TeamsTable ids={ids} />
      </section>
      <section className="sec" aria-labelledby="s-conso">
        <div className="sec-h">
          <h2 id="s-conso">Consommation des enveloppes</h2>
          {r !== 'manager' && (
            <button className="btn sm" onClick={() => go('enveloppes')}>Voir le détail par équipe</button>
          )}
        </div>
        <EnvStrip ids={ids} />
      </section>
      <details className="sec home-analysis">
        <summary>Analyses détaillées</summary>
        <Dashboard ids={ids} />
      </details>
      <Ruler c={c} />
    </>
  );
}

export function Accueil() {
  const u = user(), ids = scopeTeams();
  // Un manager garde son accueil d'équipe ; la vue de pilotage ne sert que s'il suit aussi d'autres équipes (délégation en lecture).
  const mine = u.role === 'manager' ? ids.every((id) => myTeams(u).includes(id)) || !branches(ids).length : enSaisie(u, ids);
  return mine ? <ManagerHome /> : <PilotageHome />;
}
