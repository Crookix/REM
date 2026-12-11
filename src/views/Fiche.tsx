import { useEffect, useState } from 'react';
import { Actions, hasActions } from '../components/Actions';
import { AgeChart, EvoChart } from '../components/Charts';
import { Icon } from '../components/Icon';
import { fAn, fD, fE, fP, ini, pd } from '../domain/format';
import { ECHL, MOIS, mens } from '../domain/grille';
import type { Employee, Measure } from '../domain/types';
import {
  age,
  alerts,
  ancGF,
  ancNR,
  anonPts,
  camp,
  canEdit,
  deltaFull,
  disp,
  E,
  EMP,
  ENVS,
  hist5,
  inScope,
  isMod,
  measuresOf,
  myTeams,
  newSit,
  S,
  scopeEmps,
  setComment,
  setDate,
  stM,
  TEAM,
  TYPES,
  user,
  Y,
} from '../state/model';
import { copy } from '../state/clipboard';
import { emit, notify, openModal, ui } from '../state/ui';

const first = (nom: string) => nom.split(' ')[0];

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
    <p className="note" style={{ marginTop: -4 }}>
      {first(e.nom)} est en GF {e.gf} depuis {fAn(a)}. Les {p.length} autres salariés du périmètre en GF {e.gf} y sont
      depuis {fAn(med)} en médiane
      {Math.abs(d) >= 2 ? `, soit ${d > 0 ? 'plus longtemps' : 'moins longtemps'} de ${fAn(Math.abs(d))}` : ''}.
    </p>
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
      ['Commentaire', e.com],
    ] as [string, string | null | undefined][]
  ).filter((x) => x[1]);
  if (!it.length) return null;
  return (
    <>
      <h3 style={{ marginTop: 4 }}>Dans l’extraction RH</h3>
      <dl className="kv">
        {it.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{String(v)}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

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

function FicheFigs({ n }: { n: string }) {
  const e = EMP[n];
  if (e.ns)
    return (
      <>
        <FicheRH e={e} />
        <p className="note">
          Salarié non statutaire : pas de GF ni de NR, donc pas d’historique sur la grille ni de nuage GF/NR. Son
          augmentation individuelle est prise sur l’enveloppe {ENVS.rc.lib}.
        </p>
      </>
    );
  const h = hist5(n),
    ns = newSit(n),
    FY = ui.FY;
  const nAv = h.filter((r) => r.ev.some((t) => /NR|GF/.test(t))).length;
  return (
    <>
      <FicheRH e={e} />
      <h3 style={{ marginTop: 4 }}>Évolution sur 5 ans</h3>
      <EvoChart
        n={n}
        label={`Fixe annuel brut de ${e.nom} de ${fE(h[0].fixe)} en 2022 à ${fE(e.fixe)} en 2026${ns.u ? `, ${fE(ns.fixe)} proposé pour ${Y()}` : ''}`}
      />
      <div className="gleg">
        <span>
          <i className="sw-v" />
          Fixe annuel brut fin d’année
        </span>
        {ns.u > 0 && (
          <span>
            <i className="sw-p" />
            Proposé pour la campagne
          </span>
        )}
      </div>
      <div className="scroll" style={{ margin: '12px 0 6px' }}>
        <table>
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
                  <td style={{ whiteSpace: 'normal' }}>
                    {r.ev.length ? (
                      r.ev.map((t, i) => (
                        <span key={i}>
                          {i > 0 && <br />}
                          {t}
                        </span>
                      ))
                    ) : (
                      <span className="mut">Aucune</span>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <p className="note" style={{ margin: '0 0 24px' }}>
        Fixe reconstitué avec la grille IEG 2027 (NR et échelon de chaque année), hors mesures générales. {nAv} année
        {nAv > 1 ? 's' : ''} avec un avancement sur les 5 dernières.
      </p>
      <div className="head" style={{ marginBottom: 8, alignItems: 'center' }}>
        <h3 style={{ margin: 0 }}>{FY === 'nr' ? 'NR' : 'GF'} selon l’âge</h3>
        <div className="seg" role="group" aria-label="Indicateur">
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
      <p className="note" style={{ margin: '6px 0 24px' }}>
        {ageNote(n)}
      </p>
    </>
  );
}

function MBlock({ m, onClose }: { m: Measure; onClose: () => void }) {
  const k = m.nni + ':' + m.t,
    s = stM(m),
    a = alerts(m),
    ed = canEdit(m.nni, m.t),
    id = 'fd-' + k.replace(':', '-');
  return (
    <div className="ms">
      <div className="l1">
        <b>{TYPES[m.t].lib}</b>
        <span className="num">{disp(m.t, m.val, m.nni)}</span>
        <span className={'pill ' + s.c}>{s.l}</span>
      </div>
      <div className="l2">
        <label className="field" htmlFor={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          Date d’effet{' '}
          <input
            type="date"
            className="cell d"
            id={id}
            value={m.date}
            min={`${Y()}-01-01`}
            max={`${Y()}-12-31`}
            disabled={!ed}
            onChange={(e) => {
              setDate(m.nni, [m.t], e.target.value, notify);
              emit();
            }}
          />
        </label>
        {m.st === 'validee' && (
          <span className="mut" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
            <Icon n="lock" s={14} />
            Non modifiable par le manager
          </span>
        )}
        {isMod(m) && <span className="before">Valeur transmise : {disp(m.t, m.sent, m.nni)}</span>}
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
      <div className="acts">{hasActions(m) && <Actions m={m} inFiche onClose={onClose} />}</div>
    </div>
  );
}

/** Texte d'annonce au salarié, à relire puis copier. */
function annonce(n: string) {
  const e = EMP[n],
    ms = measuresOf(n).filter((m) => m.val),
    ok = ms.filter((m) => m.st === 'validee'),
    wait = ms.length - ok.length,
    cn = camp().nom.toLowerCase();
  const lines = ok.map((m) =>
    m.t === 'nr'
      ? `- un avancement de ${m.val} NR, à compter du ${fD(m.date)}`
      : m.t === 'gf'
        ? `- un changement de groupe fonctionnel (GF ${e.gf} à ${e.gf + 1}, soit 2 NR), à compter du ${fD(m.date)}`
        : m.t === 'ai'
          ? `- une augmentation individuelle de ${fE(+m.val)} brut par an, à compter du ${fD(m.date)}`
          : `- une ${TYPES[m.t].lib.toLowerCase()} de ${fE(+m.val)}, versée en ${pd(m.date).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`,
  );
  const perenne = ok.some((m) => m.t === 'nr' || m.t === 'gf' || m.t === 'ai');
  const txt = `Entretien d’annonce, ${cn}\n${e.nom} (NNI ${e.nni}), ${e.poste}\n\nBonjour ${first(e.nom)},\n\n${ok.length ? `Dans le cadre de la ${cn}, les mesures suivantes ont été retenues pour vous :\n${lines.join('\n')}` : 'Aucune mesure n’est encore validée pour vous dans la ' + cn + '.'}${perenne ? `\n\nVotre salaire fixe annuel brut passe de ${fE(e.fixe)} à ${fE(e.fixe + ok.reduce((s, m) => s + deltaFull(m), 0))} une fois ces mesures appliquées.` : ''}\n\n${S.com[n] ? 'Ce qui a motivé ces décisions : ' + S.com[n] : '[Ajoutez ici ce qui a motivé ces décisions.]'}`;
  openModal({
    title: 'Préparer l’annonce',
    text: wait
      ? `${wait} mesure${wait > 1 ? 's sont' : ' est'} encore en arbitrage et n’apparai${wait > 1 ? 'ssent' : 't'} pas dans ce texte.`
      : 'Texte prêt à relire. Il reste modifiable avant copie.',
    label: 'Fiche d’annonce',
    value: txt,
    ok: 'Copier le texte',
    onOk: (v) => {
      copy(v, 'Fiche copiée dans le presse-papiers.');
      return true;
    },
  });
}

export function Fiche({ n, onClose }: { n: string; onClose: () => void }) {
  const u = user();
  const close = (
    <button className="x" onClick={onClose} aria-label="Fermer la fiche">
      <Icon n="x" s={18} />
    </button>
  );
  if (!EMP[n] || !inScope(n))
    return (
      <>
        <div className="dh">
          <h2 id="dtitle" style={{ margin: 0 }}>
            Fiche indisponible
          </h2>
          {close}
        </div>
        <div className="db">
          <p>Ce salarié est hors de votre périmètre.</p>
        </div>
      </>
    );
  const e = EMP[n],
    ns = newSit(n),
    ms = measuresOf(n),
    mgr = TEAM[e.team].mgr;
  const logs = ms.flatMap((m) => m.log.map((l) => ({ ...l, t: m.t }))).reverse();
  const mensuel = e.ns || e.masse ? e.fixe / MOIS : mens(e.nr, e.ech) * (e.coeff || 1);
  const mStr = (Math.round(mensuel * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €';
  const canCom = u.role === 'manager' && myTeams(u).includes(e.team);
  return (
    <>
      <div className="dh">
        <span className="av" style={{ width: 48, height: 48, fontSize: 16 }} aria-hidden="true">
          {ini(e.nom)}
        </span>
        <div>
          <h2 id="dtitle" style={{ margin: 0 }}>
            {e.nom}
          </h2>
          <div className="mut" style={{ fontSize: 14 }}>
            {e.poste}
            <br />
            {TEAM[e.team].nom}, manager {mgr}, NNI {n}
          </div>
        </div>
        {close}
      </div>
      <div className="db">
        <h3>Situation et effet de la campagne</h3>
        {e.ns ? (
          <dl className="kv">
            <div>
              <dt>Statut</dt>
              <dd>
                Non statutaire<span className="delta">hors grille IEG, sans GF ni NR</span>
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
            <div>
              <dt>Après campagne</dt>
              <dd className={ns.ai ? 'chg' : ''}>
                {fE(ns.fixe)}
                {!!ns.ai && <span className="delta">+{fP((ns.ai / e.fixe) * 100)}</span>}
              </dd>
            </div>
          </dl>
        ) : (
          <dl className="kv">
            <div>
              <dt>GF</dt>
              <dd>
                {e.gf}
                {ns.gf !== e.gf && <span className="chg"> à {ns.gf}</span>}
                <span className="delta">depuis {fAn(ancGF(n)!)}</span>
              </dd>
            </div>
            <div>
              <dt>NR</dt>
              <dd>
                {e.nr}
                {ns.u > 0 && <span className="chg"> à {ns.nr}</span>}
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
                <span className="delta">{ECHL[e.ech - 4]} d’ancienneté</span>
              </dd>
            </div>
            <div>
              <dt>Mensuel brut</dt>
              <dd>{mStr}</dd>
            </div>
            <div>
              <dt>Fixe annuel brut (13 mois)</dt>
              <dd>{fE(e.fixe)}</dd>
            </div>
            <div>
              <dt>Après campagne</dt>
              <dd className={ns.u ? 'chg' : ''}>
                {fE(ns.fixe)}
                {ns.u > 0 && <span className="delta">+{fP(((ns.fixe - e.fixe) / e.fixe) * 100)}</span>}
              </dd>
            </div>
          </dl>
        )}
        <AncNote n={n} />
        <FicheFigs n={n} />
        <h3>Mesures proposées</h3>
        {ms.length ? (
          ms.map((m) => <MBlock key={m.t} m={m} onClose={onClose} />)
        ) : (
          <p className="mut">Aucune mesure proposée pour l’instant.</p>
        )}
        {(canEdit(n, 'pp') || canEdit(n, e.ns ? 'ai' : 'nr')) && (
          <p className="note" style={{ margin: '0 0 18px' }}>
            Les valeurs se saisissent dans le tableau.{' '}
            {u.role === 'dir' ? 'Vos modifications sont tracées comme modifications de la direction.' : ''}
          </p>
        )}
        <h3 style={{ marginTop: 22 }}>Commentaire du manager</h3>
        {canCom ? (
          <>
            <label htmlFor="com" className="sub" style={{ marginBottom: 6 }}>
              Visible par la direction et les RH
            </label>
            <CommentBox n={n} />
          </>
        ) : (
          <p style={{ fontSize: 15 }}>{S.com[n] ? S.com[n] : <span className="mut">Pas de commentaire.</span>}</p>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '18px 0 26px' }}>
          <button className="btn" onClick={() => annonce(n)}>
            Préparer l’annonce
          </button>
        </div>
        <h3>Journal de la campagne et campagnes précédentes</h3>
        <ul className="tl">
          {logs.map((l, i) => (
            <li className="cur" key={'l' + i}>
              <span className="d">
                {l.d}, {l.who}
              </span>
              {l.a} : {TYPES[l.t].lib.toLowerCase()}
              {l.b ? (
                <>
                  {' '}
                  <span className="mut">
                    ({l.b} → {l.af})
                  </span>
                </>
              ) : l.af ? (
                <>
                  {' '}
                  <span className="mut">({l.af})</span>
                </>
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
        </ul>
      </div>
    </>
  );
}

/** Commentaire du manager, enregistré à la sortie du champ. */
function CommentBox({ n }: { n: string }) {
  return (
    <CommentArea
      value={S.com[n] || ''}
      onCommit={(v) => {
        setComment(n, v, notify);
      }}
    />
  );
}
function CommentArea({ value, onCommit }: { value: string; onCommit: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return <textarea id="com" value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onCommit(v)} />;
}
