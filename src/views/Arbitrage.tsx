import { Actions } from '../components/Actions';
import { Icon } from '../components/Icon';
import { fD, ini } from '../domain/format';
import type { Measure } from '../domain/types';
import { alertOpen, alerts, disp, EMP, isMod, scopeMeasures, stM, TEAM, TYPES, user } from '../state/model';
import { emit, openFiche, ui } from '../state/ui';

const FILTERS: Record<string, (m: Measure) => boolean> = {
  todo: (m) => m.st === 'transmise',
  al: (m) => m.st !== 'brouillon' && alertOpen(m),
  mod: isMod,
  rv: (m) => m.st === 'renvoyee',
  va: (m) => m.st === 'validee',
};
const TABS: [string, string][] = [
  ['todo', 'À arbitrer'],
  ['al', 'Avec alerte RH'],
  ['mod', 'Modifiées depuis l’envoi'],
  ['rv', 'Renvoyées'],
  ['va', 'Validées'],
];
const INTRO: Record<string, string> = {
  dir: 'Validez mesure par mesure, modifiez une proposition ou renvoyez-la au manager. Une alerte RH peut être outrepassée avec une justification.',
  rh: 'Contrôlez les propositions en parallèle de l’arbitrage : signalez une anomalie ou marquez une mesure comme conforme.',
  manager:
    'Suivez où en sont vos propositions. Les décisions de la direction apparaissent ici mesure par mesure.',
  mdm: 'Vue en lecture des propositions de vos équipes et de leur avancement.',
  coord: 'Vue d’ensemble des contrôles et décisions de la campagne.',
};

function RhCell({ m }: { m: Measure }) {
  const a = alerts(m);
  if (a.length)
    return m.ovr ? (
      <span className="al off">Outrepassée : {m.ovr.j}</span>
    ) : (
      <>
        {a.map((x, i) => (
          <span key={i}>
            {i > 0 && <br />}
            <span className="al" style={{ whiteSpace: 'normal' }}>
              <Icon n="alert" s={14} />
              {x}
            </span>
          </span>
        ))}
      </>
    );
  return m.rhOk ? <span className="ck">Conforme</span> : <span className="mut">À contrôler</span>;
}

export function Arbitrage() {
  const u = user(),
    AF = ui.AF;
  const ms = scopeMeasures().filter((m) => m.val || m.sent);
  const list = ms.filter(FILTERS[AF]).sort((a, b) => EMP[a.nni].nom.localeCompare(EMP[b.nni].nom));
  const c = (k: string) => ms.filter(FILTERS[k]).length;
  return (
    <>
      <div className="head">
        <div>
          <h1>Contrôle RH et arbitrage</h1>
          <p className="lede">{INTRO[u.role]}</p>
        </div>
      </div>
      <div className="figs">
        {TABS.map(([k, l]) => (
          <div key={k}>
            <div className="ilab">{l}</div>
            <div className="ifig">{c(k)}</div>
          </div>
        ))}
      </div>
      <div className="tabs" role="group" aria-label="Filtrer les mesures">
        {TABS.map(([k, l]) => (
          <button
            key={k}
            aria-pressed={AF === k}
            onClick={() => {
              ui.AF = k;
              emit();
            }}
          >
            {l} ({c(k)})
          </button>
        ))}
      </div>
      {list.length ? (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th className="stk">Salarié</th>
                <th>Mesure</th>
                <th>Proposition</th>
                <th>Effet</th>
                <th>Contrôle RH</th>
                <th>Statut</th>
                <th className="r">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((m) => {
                const e = EMP[m.nni],
                  s = stM(m);
                return (
                  <tr key={m.nni + ':' + m.t}>
                    <td className="stk">
                      <div className="who2">
                        <span className="av" aria-hidden="true">
                          {ini(e.nom)}
                        </span>
                        <div>
                          <button className="nm" onClick={() => openFiche(e.nni)}>
                            {e.nom}
                          </button>
                          <span className="sub">{TEAM[e.team].nom}</span>
                        </div>
                      </div>
                    </td>
                    <td>{TYPES[m.t].lib}</td>
                    <td className="num">
                      {disp(m.t, m.val, m.nni)}
                      {isMod(m) && <span className="before">Transmis : {disp(m.t, m.sent, m.nni)}</span>}
                    </td>
                    <td className="num">{fD(m.date)}</td>
                    <td style={{ minWidth: 210, whiteSpace: 'normal' }}>
                      <RhCell m={m} />
                    </td>
                    <td>
                      <span className={'pill ' + s.c}>{s.l}</span>
                    </td>
                    <td>
                      <div className="acts">
                        <Actions m={m} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">
          <b>{AF === 'todo' ? 'Rien à arbitrer pour l’instant.' : 'Aucune mesure dans cette liste.'}</b>
          {AF === 'todo'
            ? 'Les propositions apparaissent ici dès qu’un manager les transmet.'
            : 'Choisissez un autre filtre pour voir les autres mesures.'}
        </div>
      )}
    </>
  );
}
