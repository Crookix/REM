import { Meter } from '../components/Gauge';
import { Icon } from '../components/Icon';
import { fE, fL, ini } from '../domain/format';
import type { Employee } from '../domain/types';
import {
  announced,
  camp,
  disp,
  jddEur,
  E,
  examined,
  liveMeasures,
  myTeams,
  phase,
  scopeTeams,
  setAnn,
  TEAM,
  mLib,
  user,
} from '../state/model';
import { emit, go, notify, openFiche } from '../state/ui';
import { prepareAnnonce } from './annonce';

type Grp = 'ready' | 'wait' | 'none' | 'todo';

/** Prêt à annoncer : toutes les mesures sont validées. En attente : une décision manque encore. */
function grp(e: Employee): Grp {
  const ms = liveMeasures(e.nni);
  if (!ms.length) return examined(e.nni) ? 'none' : 'todo';
  return ms.every((m) => m.st === 'validee') ? 'ready' : 'wait';
}

function Line({ e, list, own }: { e: Employee; list: string[]; own: boolean }) {
  const n = e.nni,
    g = grp(e),
    done = announced(n),
    ms = liveMeasures(n);
  return (
    <li className={'ann' + (done ? ' done' : '')}>
      <div className="who2">
        <span className="av" aria-hidden="true">
          {ini(e.nom)}
        </span>
        <div>
          <button className="nm" onClick={() => openFiche(n, list)}>
            {e.nom}
          </button>
          <span className="sub">{e.poste}</span>
        </div>
      </div>
      <div>
        {ms.length ? (
          <ul>
            {ms.map((m) => (
              <li key={m.t}>
                {mLib(m)} : {disp(m.t, m.val, n)}
                {g === 'wait' && m.st === 'validee' && <span className="va-t">, validée</span>}
                {m.st === 'renvoyee' && <span className="mut">, renvoyée au manager</span>}
              </li>
            ))}
          </ul>
        ) : (
          <span className="mut">Pas de mesure cette année.</span>
        )}
      </div>
      <div className="acts">
        {done ? (
          <>
            <span className="ck">
              <Icon n="check" s={16} />
              Annoncé le {done.split(' ').slice(0, 2).join(' ')}
            </span>
            {own && (
              <button
                className="btn sm quiet"
                onClick={() => {
                  setAnn(n, false, notify);
                  emit();
                }}
              >
                Remettre à faire
              </button>
            )}
          </>
        ) : g === 'wait' ? null : (
          <>
            <button className="btn sm" onClick={() => prepareAnnonce(n)}>
              Préparer le texte
            </button>
            {own && (
              <button
                className="btn sm"
                onClick={() => {
                  setAnn(n, true, notify);
                  emit();
                }}
              >
                <Icon n="check" s={14} />
                Annonce faite
              </button>
            )}
          </>
        )}
      </div>
    </li>
  );
}

/** Annonces aux salariés : préparer le texte, mener l'entretien, noter qu'il est fait. */
export function Annonces() {
  const u = user(),
    c = camp(),
    ph = phase(),
    own = u.role === 'manager',
    ts = own ? myTeams(u).filter(t=>scopeTeams().includes(t)) : scopeTeams(),
    emps = E.filter((e) => ts.includes(e.team)).sort((a, b) => a.nom.localeCompare(b.nom)),
    list = emps.map((e) => e.nni);
  const by = (g: Grp) => emps.filter((e) => grp(e) === g);
  const ready = by('ready'),
    wait = by('wait'),
    none = by('none'),
    todo = by('todo');
  const canAnn = [...ready, ...none];
  const done = canAnn.filter((e) => announced(e.nni)).length;
  const sorted = (xs: Employee[]) => [...xs].sort((a, b) => +!!announced(a.nni) - +!!announced(b.nni));
  const early = ph === 'saisie' || ph === 'preparation';
  const gain = ready.reduce(
    (a, e) =>
      a +
      liveMeasures(e.nni)
        .filter((m) => m.t === 'pp' || m.t === 'pe' || m.t === 'jd')
        .reduce((x, m) => x + (m.t === 'jd' ? jddEur(m.nni, +m.val) : +m.val), 0),
    0,
  );
  return (
    <>
      <div className="head">
        <div>
          <h1>Annonces</h1>
          <p className="lede">
            Chaque salarié apprend de vous ce qui a été décidé pour lui, mesure ou pas. Préparez le texte, menez
            l’entretien, puis notez-le comme fait.
          </p>
        </div>
      </div>

      {early && (
        <div className="callout b">
          <Icon n="info" s={18} />
          <div>
            L’arbitrage se termine le {fL(c.arb)}. Vous pouvez préparer vos annonces dès qu’une mesure est validée, mais
            mieux vaut annoncer une fois toutes les décisions prises.
          </div>
        </div>
      )}

      <div className="tiles">
        <div className="tile">
          <span className="tile-l">Annonces faites</span>
          <span className="tile-v">
            {done} <small>sur {canAnn.length}</small>
          </span>
          <Meter parts={[{ v: done, c: 'v' }]} total={canAnn.length} label={`${done} annonces faites sur ${canAnn.length}`} />
        </div>
        <div className="tile">
          <span className="tile-l">Prêts à annoncer</span>
          <span className="tile-v">{ready.length}</span>
          <span className="tile-s">
            {ready.length ? `toutes leurs mesures sont validées${gain ? `, dont ${fE(gain)} de primes` : ''}` : 'aucun pour l’instant'}
          </span>
        </div>
        <div className="tile">
          <span className="tile-l">En attente de décision</span>
          <span className="tile-v">{wait.length}</span>
          <span className="tile-s">au moins une mesure pas encore validée</span>
        </div>
      </div>

      {[
        ['ready', 'Mesures validées', ready, 'Rien n’est encore validé pour votre équipe. Les décisions arrivent ici au fil de l’arbitrage.'],
        ['wait', 'En attente de décision', wait, ''],
        ['none', 'Sans mesure cette année', none, ''],
      ].map(([k, l, xs, empty]) =>
        (xs as Employee[]).length || empty ? (
          <section className="sec" key={k as string} aria-labelledby={'h-' + k}>
            <div className="sec-h">
              <h2 id={'h-' + k}>
                {l as string} <span className="mut">({(xs as Employee[]).length})</span>
              </h2>
              {k === 'wait' && <p>Vous pourrez les annoncer quand la direction aura tout décidé.</p>}
              {k === 'none' && <p>Leur expliquer la décision compte autant qu’annoncer une mesure.</p>}
            </div>
            {(xs as Employee[]).length ? (
              <ul className="ann-list">
                {sorted(xs as Employee[]).map((e) => (
                  <Line key={e.nni} e={e} list={list} own={own} />
                ))}
              </ul>
            ) : (
              <p className="mut">{empty as string}</p>
            )}
          </section>
        ) : null,
      )}

      {todo.length > 0 && (
        <section className="sec" aria-labelledby="h-todo">
          <div className="sec-h">
            <h2 id="h-todo">
              Pas encore examinés <span className="mut">({todo.length})</span>
            </h2>
          </div>
          <p className="mt0">
            {todo.map((e) => e.nom).join(', ')}.{' '}
            {own && c.statut === 'ouverte' && (
              <button className="linkbtn" onClick={() => openFiche(todo[0].nni, list)}>
                {todo.length > 1 ? 'Les examiner' : 'L’examiner'}
              </button>
            )}
          </p>
        </section>
      )}
      {!own && (
        <p className="note">
          Seul le manager de l’équipe note ses annonces. Vous voyez ici où en sont {ts.length > 1 ? `les ${ts.length} équipes` : TEAM[ts[0]]?.nom}.{' '}
          <button className="linkbtn" onClick={() => go('accueil')}>
            Retour à l’accueil
          </button>
        </p>
      )}
      {own && done > 0 && done === canAnn.length && !wait.length && (
        <div className="done-msg mt7">
          <Icon n="check" s={20} />
          <div>
            <b>Toutes vos annonces sont faites{done > 1 ? `, ${done} entretiens` : ''}.</b>
            <p>Merci. La campagne se clôture le {fL(c.clo)}.</p>
          </div>
        </div>
      )}
    </>
  );
}
