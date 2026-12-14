import type { ReactNode } from 'react';
import { EnvStrip, Gauge, gaugeLabel, Meter } from '../components/Gauge';
import { Dashboard } from '../components/Dashboard';
import { Icon } from '../components/Icon';
import { Ruler } from '../components/Ruler';
import { fE, fL, plural, lc } from '../domain/format';
import type { EnvKey, Measure } from '../domain/types';
import {
  alertOpen,
  camp,
  E,
  EMP,
  env,
  ENVS,
  examined,
  gOf,
  isMod,
  liveMeasures,
  myTeams,
  phase,
  progress,
  rhTodo,
  S,
  scopeMeasures,
  scopeTeams,
  TEAM,
  TYPES,
  toSend,
  transmit,
  user,
  Y,
  announced,
} from '../state/model';
import { copy } from '../state/clipboard';
import { emit, go, notify, openFiche, ui } from '../state/ui';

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

/** Liste d'un écran filtré, pour ouvrir l'arbitrage sur le bon onglet. */
const goArb = (f: string) => {
  ui.AF = f;
  go('arbitrage');
};

/* ======================================================= manager */

function ManagerHome() {
  const u = user(),
    c = camp(),
    ph = phase(),
    ts = myTeams(u),
    emps = E.filter((e) => ts.includes(e.team)).sort((a, b) => a.nom.localeCompare(b.nom)),
    ids = emps.map((e) => e.nni),
    p = progress(ts),
    send = toSend(),
    open = c.statut === 'ouverte';
  const back = scopeMeasures().filter((m) => m.st === 'renvoyee' && ts.includes(EMP[m.nni].team));
  const notExam = emps.filter((e) => !examined(e.nni));
  const longWait = emps.filter(
    (e) => !e.ns && e.last && Y() - e.last >= 4 && !liveMeasures(e.nni).some((m) => m.t === 'nr' || m.t === 'gf'),
  );
  const toAnnounce = emps.filter((e) => liveMeasures(e.nni).some((m) => m.st === 'validee') && !announced(e.nni));
  const nrE = env(ts, 'nr');
  const teamName = ts.length === 1 ? TEAM[ts[0]].nom : `${ts.length} équipes`;
  const doSend = () => {
    transmit(notify);
    emit();
  };
  const lede =
    ph === 'preparation'
      ? `${c.nom} se prépare. La saisie ouvrira le ${fL(c.ouv)}.`
      : ph === 'saisie'
        ? `Vous avez jusqu’au ${fL(c.trans)} pour proposer les mesures de ${ts.length === 1 ? 'votre équipe, ' + teamName : 'vos ' + teamName}.`
        : ph === 'arbitrage'
          ? `La direction arbitre vos propositions jusqu’au ${fL(c.arb)}. Vous pouvez encore ajuster ce qui n’est pas validé.`
          : ph === 'annonces'
            ? 'Les décisions sont prises : place aux annonces à vos salariés.'
            : `${c.nom} est clôturée. Vos décisions et vos annonces restent consultables.`;

  let primary: ReactNode = null;
  if (open && notExam.length)
    primary = (
      <button className="btn pri lg" onClick={() => openFiche(notExam[0].nni, ids)}>
        {p.exam ? 'Continuer la revue' : 'Commencer la revue'}
      </button>
    );
  else if (open && send.length)
    primary = (
      <button className="btn pri lg" onClick={doSend}>
        <Icon n="send" s={18} />
        Transmettre {send.length} mesure{s(send.length)}
      </button>
    );
  else if (toAnnounce.length && p.val)
    primary = (
      <button className="btn pri lg" onClick={() => go('annonces')}>
        Préparer les annonces
      </button>
    );

  const allDone = !notExam.length && !send.length && !back.length;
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
          <h1>Bonjour {first(u.nom)}</h1>
          <p className="lede">{lede}</p>
        </div>
        <div className="hello-acts">
          {primary}
          <button className="btn lg" onClick={() => go('saisie')}>
            Voir le tableau
          </button>
        </div>
      </div>
      <Ruler c={c} />

      <div className="cols mt7">
        <div className="stack">
          <section className="panel" aria-labelledby="h-team">
            <h2 id="h-team">{ts.length === 1 ? teamName : 'Vos équipes'}</h2>
            <div className="prog">
              <div className="prog-big">
                {p.exam} <small>sur {p.n} salariés examinés</small>
              </div>
              <Meter
                parts={[{ v: p.exam, c: 'v' }]}
                total={p.n}
                label={`${p.exam} salariés examinés sur ${p.n}`}
              />
              <p className="note mt0">
                Examiner un salarié, c’est lui proposer une mesure ou noter qu’il n’en aura pas cette année. Rien
                n’est oublié.
              </p>
              <p className="note mt0">
                {p.draft} brouillon{s(p.draft)}, {p.sent} en arbitrage, {p.back} renvoyée{s(p.back)},{' '}
                {p.val} validée{s(p.val)}.
              </p>
            </div>
          </section>

          <section aria-labelledby="h-todo">
            <h2 id="h-todo">À faire</h2>
            {allDone && !longWait.length && !toAnnounce.length ? (
              <div className="done-msg">
                <Icon n="check" s={20} />
                <div>
                  <b>Tout est à jour, merci {first(u.nom)}.</b>
                  <p>
                    {ph === 'saisie' || ph === 'arbitrage'
                      ? `La direction arbitre jusqu’au ${fL(c.arb)}. Vous serez prévenu ici de chaque décision.`
                      : 'Rien ne vous attend pour l’instant.'}
                  </p>
                </div>
              </div>
            ) : (
              <ul className="todo">
                {back.map((m) => (
                  <Todo
                    key={m.nni + m.t}
                    ic="back"
                    icls="w"
                    action={
                      <button className="btn sm" onClick={() => openFiche(m.nni, ids)}>
                        Corriger
                      </button>
                    }
                  >
                    <b>{EMP[m.nni].nom}</b>, {lc(TYPES[m.t].lib)} renvoyée par la direction
                    <span className="sub">« {m.ret} »</span>
                  </Todo>
                ))}
                {open && notExam.length > 0 && (
                  <Todo
                    ic="user"
                    icls="b"
                    action={
                      <button className="btn sm" onClick={() => openFiche(notExam[0].nni, ids)}>
                        Examiner
                      </button>
                    }
                  >
                    <b>
                      {notExam.length} salarié{s(notExam.length)} à examiner
                    </b>
                    <span className="sub">
                      {notExam
                        .slice(0, 4)
                        .map((e) => e.nom)
                        .join(', ')}
                      {notExam.length > 4 ? ` et ${notExam.length - 4} autre${s(notExam.length - 4)}` : ''}
                    </span>
                  </Todo>
                )}
                {open && send.length > 0 && (
                  <Todo
                    ic="send"
                    icls="b"
                    action={
                      <button className="btn sm pri" onClick={doSend}>
                        Transmettre
                      </button>
                    }
                  >
                    <b>
                      {send.length} mesure{s(send.length)} à transmettre à la direction
                    </b>
                    <span className="sub">
                      Brouillons et mesures corrigées. Vous pourrez encore les ajuster jusqu’à leur validation.
                    </span>
                  </Todo>
                )}
                {open &&
                  longWait.map((e) => (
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
                      <span className="sub">Un repère pour ne pas l’oublier, pas une obligation.</span>
                    </Todo>
                  ))}
                {open && nrE.prop > nrE.dot && (
                  <Todo ic="alert" icls="o">
                    <b>
                      Enveloppe NR dépassée de {nrE.prop - nrE.dot} NR
                    </b>
                    <span className="sub">
                      Vous pouvez transmettre quand même : la direction verra le dépassement à l’arbitrage.
                    </span>
                  </Todo>
                )}
                {toAnnounce.length > 0 && p.val > 0 && (
                  <Todo
                    ic="annonces"
                    icls="ok"
                    action={
                      <button className="btn sm" onClick={() => go('annonces')}>
                        Annonces
                      </button>
                    }
                  >
                    <b>
                      {toAnnounce.length} annonce{s(toAnnounce.length)} à préparer
                    </b>
                    <span className="sub">Des mesures sont validées pour ces salariés.</span>
                  </Todo>
                )}
              </ul>
            )}
          </section>
        </div>

        <div className="stack">
          <section aria-labelledby="h-env">
            <h2 id="h-env" className="h-s">
              {ts.length === 1 ? 'Vos enveloppes' : 'Enveloppes de vos équipes'}
            </h2>
            <EnvStrip ids={ts} col />
          </section>
          <section className="panel" aria-labelledby="h-dec">
            <h2 id="h-dec">Décisions de la direction</h2>
            <p className="m0">
              <b>{p.val}</b> mesure{s(p.val)} validée{s(p.val)}, <b>{p.sent}</b> en arbitrage
              {p.back ? (
                <>
                  , <b>{p.back}</b> renvoyée{s(p.back)}
                </>
              ) : null}
              .
            </p>
            <button className="btn sm mt3" onClick={() => go('arbitrage')}>
              Voir les décisions
            </button>
          </section>
        </div>
      </div>
    </>
  );
}

/* ======================================================= pilotage (N+2, direction, RH) */

/** Une équipe a transmis : elle a des mesures envoyées et plus aucun brouillon. */
const teamSent = (t: string) => {
  const p = progress([t]);
  return p.withM > 0 && p.draft === 0 && p.sent + p.val + p.back > 0;
};

function relance(t: string) {
  const c = camp(),
    p = progress([t]),
    T = TEAM[t];
  const left = p.n - p.exam;
  const txt = `Bonjour ${first(T.mgr)},\n\nLes propositions de la ${c.nom.toLowerCase()} sont attendues avant le ${fL(c.trans)}.${left ? ` Il reste ${left} salarié${s(left)} à examiner` : ''}${left && p.draft ? ' et' : left ? '' : ' Il reste'}${p.draft ? ` ${p.draft} mesure${s(p.draft)} en brouillon` : ''}${left || p.draft ? ` dans l’équipe ${T.nom}.` : ''}\n\nMerci !`;
  copy(txt, `Message de relance pour ${T.mgr} copié.`);
}

function TeamsTable({ ids }: { ids: string[] }) {
  const r = user().role,
    ph = phase(),
    canNudge = (r === 'mdm' || r === 'rh' || r === 'coord') && ph === 'saisie';
  return (
    <div className="scroll">
      <table>
        <caption className="sr">Avancement des équipes</caption>
        <thead>
          <tr>
            <th>Équipe</th>
            <th className="w-m">Salariés examinés</th>
            <th className="r">Brouillons</th>
            <th className="r">Transmises</th>
            <th className="r">Renvoyées</th>
            <th className="r">Validées</th>
            <th className="w-m">{ENVS.nr.lib}</th>
            <th className="r">
              <span className="sr">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {ids.map((t) => {
            const p = progress([t]),
              d = env([t], 'nr');
            return (
              <tr key={t}>
                <td>
                  <button
                    className="nm"
                    onClick={() => {
                      ui.F.team = t;
                      ui.F.grp = gOf(t);
                      go('saisie');
                    }}
                  >
                    {TEAM[t].nom}
                  </button>
                  <span className="sub">Manager : {TEAM[t].mgr}</span>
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
                    {canNudge && !teamSent(t) && (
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

function Attention({ ids }: { ids: string[] }) {
  const ms = scopeMeasures(),
    r = user().role,
    ph = phase();
  const items: ReactNode[] = [];
  ids.forEach((t) =>
    (['nr', 'pp', 'pe', 'rc'] as EnvKey[]).forEach((k) => {
      const d = env([t], k);
      if (d.prop > d.dot && d.dot >= 0 && (k !== 'rc' || d.dot > 0 || d.prop > 0))
        items.push(
          <Todo key={t + k} ic="alert" icls="o">
            <b>{TEAM[t].nom}</b> : {lc(ENVS[k].lib)} dépassée de{' '}
            {ENVS[k].u === 'nr' ? `${d.prop - d.dot} NR` : fE(d.prop - d.dot)}
            <span className="sub">{gaugeLabel(d, ENVS[k].u)}.</span>
          </Todo>,
        );
    }),
  );
  const al = ms.filter((m) => m.st !== 'brouillon' && alertOpen(m));
  if (al.length)
    items.push(
      <Todo
        key="al"
        ic="alert"
        icls="w"
        action={
          <button className="btn sm" onClick={() => goArb('al')}>
            Voir
          </button>
        }
      >
        <b>
          {al.length} mesure{s(al.length)} avec une alerte RH
        </b>
        <span className="sub">
          {[...new Set(al.map((m) => EMP[m.nni].nom))].slice(0, 4).join(', ')}
          {r === 'dir' ? '. Une justification sera demandée pour les valider.' : '.'}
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
            Voir
          </button>
        }
      >
        <b>
          {md.length} proposition{s(md.length)} modifiée{s(md.length)} depuis l’envoi
        </b>
        <span className="sub">{md.map((m: Measure) => `${EMP[m.nni].nom}, ${lc(TYPES[m.t].lib)}`).join(' ; ')}</span>
      </Todo>,
    );
  if (ph === 'saisie' || ph === 'arbitrage') {
    const none = ids.filter((t) => !progress([t]).sent && !progress([t]).val && !progress([t]).back);
    if (none.length)
      items.push(
        <Todo key="none" ic="clock">
          <b>
            {none.length === 1 ? `${TEAM[none[0]].nom} n’a encore rien transmis` : `${none.length} équipes n’ont encore rien transmis`}
          </b>
          <span className="sub">
            {none.length > 1 ? none.map((t) => TEAM[t].nom).join(', ') + '. ' : ''}Date limite : {fL(camp().trans)}.
          </span>
        </Todo>,
      );
  }
  return (
    <section aria-labelledby="h-att">
      <h2 id="h-att">Points d’attention</h2>
      {items.length ? (
        <ul className="todo">{items}</ul>
      ) : (
        <div className="done-msg">
          <Icon n="check" s={20} />
          <div>
            <b>Rien à signaler.</b>
            <p>Pas de dépassement, pas d’alerte RH ouverte, pas de modification après envoi.</p>
          </div>
        </div>
      )}
    </section>
  );
}

/** Étapes de préparation d'une campagne, pour les RH. */
function Prep() {
  const c = camp(),
    tot = (k: EnvKey) => scopeTeams().reduce((a, t) => a + env([t], k).dot, 0);
  const order = c.ouv < c.trans && c.trans < c.arb && c.arb <= c.clo;
  const steps: { done: boolean; t: string; sub: string; tab: string }[] = [
    {
      done: order,
      t: 'Calendrier',
      sub: order ? `Du ${fL(c.ouv)} au ${fL(c.clo)}.` : 'Les dates ne se suivent pas encore.',
      tab: 'param',
    },
    {
      done: tot('nr') > 0 && tot('gl') > 0,
      t: 'Enveloppes',
      sub: `${tot('nr')} NR, ${fE(tot('pp'))} de ${lc(ENVS.pp.lib)}, enveloppe globale ${fE(tot('gl'))}.`,
      tab: 'env',
    },
    { done: true, t: 'Barème', sub: S.grid ? 'Grille importée.' : 'Grille IEG au 1er janvier 2027.', tab: 'bareme' },
    {
      done: !!S.imp,
      t: 'Données des salariés',
      sub: S.imp ? `Extraction importée le ${S.imp.date}.` : 'Données de démonstration : importez l’extraction « Outil Reconnaissance ».',
      tab: 'donnees',
    },
    { done: (S.del || []).length > 0, t: 'Délégations', sub: `${(S.del || []).length} délégation${s((S.del || []).length)} prévue${s((S.del || []).length)}.`, tab: 'delegations' },
  ];
  return (
    <section className="panel mt7" aria-labelledby="h-prep">
      <h2 id="h-prep">Préparer {c.nom}</h2>
      <ol className="steps">
        {steps.map((x) => (
          <li key={x.t} className={x.done ? 'done' : ''}>
            <div>
              <b>{x.t}</b>
              <span className="sub">{x.sub}</span>
            </div>
            <button
              className="btn sm"
              onClick={() => {
                ui.AT = x.tab as typeof ui.AT;
                go('admin');
              }}
            >
              {x.done ? 'Revoir' : 'Compléter'}
            </button>
          </li>
        ))}
      </ol>
      <p className="note">Les managers voient la campagne en lecture tant que la saisie n’est pas ouverte.</p>
    </section>
  );
}

/** Consommation des enveloppes, avec le choix du périmètre : tout, un regroupement ou une équipe. */
function EnvConso({ all }: { all: string[] }) {
  const grs = [...new Set(all.map(gOf))].sort((a, b) => a.localeCompare(b));
  const v = ui.HP;
  let ids = all;
  if (v.startsWith('g:')) ids = all.filter((t) => gOf(t) === v.slice(2));
  else if (v.startsWith('t:') && all.includes(v.slice(2))) ids = [v.slice(2)];
  if (!ids.length) ids = all;
  const titre =
    ids === all ? 'tout votre périmètre' : ids.length === 1 ? TEAM[ids[0]].nom : v.slice(2);
  return (
    <section className="sec" aria-labelledby="h-conso">
      <div className="sec-h">
        <h2 id="h-conso">Tableau de bord</h2>
        {all.length > 1 && (
          <label className="scope-sel" htmlFor="h-scope">
            Périmètre
            <select
              id="h-scope"
              value={ids === all ? '' : v}
              onChange={(e) => {
                ui.HP = e.target.value;
                emit();
              }}
            >
              <option value="">Tout le périmètre ({all.length} équipes)</option>
              {grs.length > 1 && (
                <optgroup label="Regroupements">
                  {grs.map((g) => (
                    <option key={g} value={'g:' + g}>
                      {g}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Équipes">
                {all.map((t) => (
                  <option key={t} value={'t:' + t}>
                    {TEAM[t].nom}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
        )}
      </div>
      <p className="sr">Indicateurs de {titre}</p>
      <Dashboard ids={ids} />
      <button className="btn sm mt3" onClick={() => go('enveloppes')}>
        Détail par équipe
      </button>
    </section>
  );
}

function PilotageHome() {
  const u = user(),
    r = u.role,
    c = camp(),
    ph = phase(),
    ids = scopeTeams(),
    ms = scopeMeasures(),
    p = progress(ids);
  const toArb = ms.filter((m) => m.st === 'transmise'),
    toCtl = ms.filter(rhTodo),
    al = toArb.filter(alertOpen),
    flagged = ms.filter((m) => m.rh && m.st !== 'validee'),
    sent = ids.filter(teamSent).length;
  const lede = (() => {
    if (ph === 'preparation')
      return r === 'rh' || r === 'coord'
        ? `${c.nom} est en préparation. Vérifiez chaque étape puis ouvrez la saisie aux managers.`
        : `${c.nom} est en préparation par les RH. La saisie ouvrira le ${fL(c.ouv)}.`;
    if (ph === 'cloturee') return `${c.nom} est clôturée. Les résultats et les exports restent disponibles.`;
    const until = ph === 'saisie' ? `Les managers transmettent jusqu’au ${fL(c.trans)}.` : `Arbitrage jusqu’au ${fL(c.arb)}.`;
    if (r === 'dir')
      return `${until} ${toArb.length ? `${toArb.length} mesure${s(toArb.length)} vous attend${toArb.length > 1 ? 'ent' : ''}.` : 'Aucune mesure ne vous attend.'}`;
    if (r === 'rh' || r === 'coord')
      return `${until} ${toCtl.length ? `${toCtl.length} mesure${s(toCtl.length)} à contrôler.` : 'Tous les contrôles sont faits.'}`;
    return `${until} Vous suivez ${ids.length} équipe${s(ids.length)}.`;
  })();
  const cta =
    r === 'dir' && toArb.length ? (
      <button className="btn pri lg" onClick={() => goArb('todo')}>
        Arbitrer {toArb.length} mesure{s(toArb.length)}
      </button>
    ) : r === 'rh' && toCtl.length && ph !== 'preparation' ? (
      <button className="btn pri lg" onClick={() => goArb('ctl')}>
        Contrôler {toCtl.length} mesure{s(toCtl.length)}
      </button>
    ) : r === 'coord' && (toCtl.length || toArb.length) && ph !== 'preparation' ? (
      <button className="btn pri lg" onClick={() => goArb(toArb.length ? 'todo' : 'ctl')}>
        Suivre les contrôles et décisions
      </button>
    ) : r === 'mdm' ? (
      <button className="btn pri lg" onClick={() => go('saisie')}>
        Voir les propositions
      </button>
    ) : ph === 'cloturee' || ph === 'annonces' ? (
      <button className="btn pri lg" onClick={() => go('bilan')}>
        Bilan et exports
      </button>
    ) : null;
  return (
    <>
      <div className="hello">
        <div>
          <h1>Bonjour {first(u.nom)}</h1>
          <p className="lede">{lede}</p>
        </div>
        <div className="hello-acts">
          {cta}
          {r !== 'mdm' && ph !== 'cloturee' && ph !== 'annonces' && (
            <button className="btn lg" onClick={() => go('bilan')}>
              Bilan et exports
            </button>
          )}
        </div>
      </div>
      <Ruler c={c} />
      {(r === 'rh' || r === 'coord') && c.statut === 'preparation' && <Prep />}
      <EnvConso all={ids} />

      <div className="tiles mt7">
        <div className="tile">
          <span className="tile-l">Équipes ayant transmis</span>
          <span className="tile-v">
            {sent} <small>sur {ids.length}</small>
          </span>
          <span className="tile-s">
            {p.exam} salarié{s(p.exam)} examiné{s(p.exam)} sur {p.n}
          </span>
        </div>
        {r === 'rh' || r === 'coord' ? (
          <div className="tile">
            <span className="tile-l">À contrôler</span>
            <span className="tile-v">{toCtl.length}</span>
            <span className={'tile-s' + (flagged.length ? ' w' : '')}>
              {flagged.length ? `${flagged.length} anomalie${s(flagged.length)} signalée${s(flagged.length)}` : 'Aucune anomalie signalée'}
            </span>
          </div>
        ) : (
          <div className="tile">
            <span className="tile-l">{r === 'dir' ? 'À arbitrer' : 'En arbitrage'}</span>
            <span className="tile-v">{toArb.length}</span>
            <span className={'tile-s' + (al.length ? ' w' : '')}>
              {al.length ? `dont ${al.length} avec une alerte RH` : 'Aucune alerte RH ouverte'}
            </span>
          </div>
        )}
        <div className="tile">
          <span className="tile-l">Mesures validées</span>
          <span className="tile-v">
            {p.val} <small>sur {p.val + p.sent + p.back + p.draft}</small>
          </span>
          <span className="tile-s">{p.back ? `${p.back} renvoyée${s(p.back)} aux managers` : 'Aucune renvoyée'}</span>
        </div>
      </div>

      <section className="sec" aria-labelledby="h-teams">
        <div className="sec-h">
          <h2 id="h-teams">Avancement des équipes</h2>
          <p>Cliquez sur une équipe pour voir ses propositions.</p>
        </div>
        <TeamsTable ids={ids} />
      </section>

      <div className="sec">
        <Attention ids={ids} />
      </div>
    </>
  );
}

export function Accueil() {
  return user().role === 'manager' ? <ManagerHome /> : <PilotageHome />;
}
