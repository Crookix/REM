import { useState } from 'react';
import { fD, fE, fP } from '../domain/format';
import { TYPES, S, bilanData, exportTxt, masseProj, snb, snbEffet, scopeEmps, scopeTeams, TEAM, Y, type ExportKind } from '../state/model';
import { copy } from '../state/clipboard';
import { openFiche } from '../state/ui';

const OUTPUTS: [ExportKind | 'fiche', string, string][] = [
  ['csv', 'Mesures consolidées', 'Une ligne par mesure, y compris les priorités indicatives.'],
  [
    'si',
    'Intégration SI RH',
    'Mesures validées, aux formats Ariel ACR (NR, GF), EVIC (RVI, PVPA) et FG Non Stat de l’outil actuel. Codes motif à confirmer.',
  ],
  ['dir', 'Bilan pour la direction', 'Synthèse chiffrée de la campagne, prête à coller dans une note.'],
  [
    'fiche',
    'Fiche individuelle',
    'Salariés de l’équipe ou du périmètre.',
  ],
];

export function Bilan() {
  return <Report key={S.user + '/' + S.cur} />;
}

const statuses: Record<string,string> = { brouillon: 'Brouillon', transmise: 'Transmise', validee: 'Validée', renvoyee: 'Renvoyée' };

function Report() {
  const [team,setTeam] = useState('');
  const [type,setType] = useState('');
  const [status,setStatus] = useState('');
  const filter = {team,type,status};
  const allTeams = scopeTeams();
  const tids = allTeams.filter(id => !team || team === id);
  const employees = scopeEmps().filter(e => !team || e.team === team).sort((a,b) => a.nom.localeCompare(b.nom));
  const b = bilanData('prop', filter);
  const mx = Math.max(1, ...tids.map(id => b.teams[id].full));
  const filtered = !!(team || type || status);
  const summary = [team && TEAM[team].nom, type && TYPES[type as keyof typeof TYPES].lib, statuses[status]].filter(Boolean).join(' · ');
  function output(k: ExportKind) {
    if (k === 'dir' && filtered) return [
      `${S.camps.find(c => c.id === S.cur)?.nom} · ${summary}`,
      `Surcoût brut ${Y()} : ${fE(b.yr)}`,
      `Année pleine : ${fE(b.full)}`,
      `Primes : ${fE(b.pr)}`,
      `Bénéficiaires : ${b.ben.size} sur ${employees.length}`,
    ].join('\n');
    return exportTxt(k, filter);
  }
  return (
    <>
      <div className="head">
        <div>
          <h1>Reportings</h1>
          <p className="lede">Surcoût brut hors charges employeur · Primes séparées</p>
        </div>
        <button className="btn" onClick={() => document.getElementById('exports')?.focus()}>Accéder aux exports</button>
      </div>
      <div className="report-filters">
        <label>Équipe<select value={team} onChange={e => setTeam(e.target.value)}>
          <option value="">Toutes les équipes</option>
          {allTeams.map(id => <option key={id} value={id}>{TEAM[id].nom}</option>)}
        </select></label>
        <label>Dispositif<select value={type} onChange={e => setType(e.target.value)}>
          <option value="">Tous les dispositifs</option>
          {Object.entries(TYPES).map(([id,t]) => <option key={id} value={id}>{t.lib}</option>)}
        </select></label>
        <label>Statut<select value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">Tous les statuts</option>
          {Object.entries(statuses).map(([id,l]) => <option key={id} value={id}>{l}</option>)}
        </select></label>
        <button className="btn" disabled={!filtered} onClick={() => {setTeam('');setType('');setStatus('');}}>Réinitialiser</button>
      </div>
      {!b.ben.size && <p role="status" className="note">Aucune mesure comptabilisée pour cette sélection.</p>}
      <div className="figs">
        <div>
          <div className="ilab">Surcoût sur {Y()}</div>
          <div className="ifig">{fE(b.yr)}</div>
          <div className="isub">
            Selon les dates d’effet
          </div>
        </div>
        <div>
          <div className="ilab">Surcoût en année pleine</div>
          <div className="ifig">{fE(b.full)}</div>
          <div className="isub">
            Augmentations entièrement appliquées
          </div>
        </div>
        <div>
          <div className="ilab">Primes attribuées</div>
          <div className="ifig">{fE(b.pr)}</div>
          <div className="isub">
            Versement ponctuel
          </div>
        </div>
        <div>
          <div className="ilab">Bénéficiaires</div>
          <div className="ifig">
            {b.ben.size}
            <small> sur {employees.length}</small>
          </div>
          <div className="isub">
            Au moins une mesure
          </div>
        </div>
      </div>
      <div className="cols">
        <section>
          <h2>Surcoût des augmentations par équipe</h2>
          {tids.map((id) => {
            const T = b.teams[id];
            return (
              <div className="hb" key={id}>
                <span>{TEAM[id].nom}</span>
                <div className="tr2" data-tip={`${TEAM[id].nom} : ${fE(T.yr)} sur ${Y()}, ${fE(T.full)} en année pleine`}>
                  <div className="full" style={{ width: (T.full / mx) * 100 + '%' }} />
                  <div className="yr" style={{ width: (T.yr / mx) * 100 + '%' }} />
                </div>
                <span className="num">{fE(T.full)}</span>
              </div>
            );
          })}
          <div className="gleg">
            <span>
              <i className="sw-k" />
              Part sur {Y()}
            </span>
            <span>
              <i className="sw-g" />
              Reste de l’année pleine
            </span>
          </div>
          <p className="note">
            Chaque mesure est proratisée depuis sa date d’effet. Un salarié avec un changement de GF au 1er janvier et un
            NR au 1er juillet compte chaque augmentation une seule fois, à sa propre date.
          </p>
        </section>
        <section>
          <h2>Répartition des mesures</h2>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Équipe</th>
                  <th className="r">NR</th>
                  <th className="r">GF</th>
                  <th className="r">Prime perf.</th>
                  <th className="r">Prime exc.</th>
                  <th className="r">Bénéf.</th>
                </tr>
              </thead>
              <tbody>
                {tids.map((id) => {
                  const c = b.teams[id].cnt;
                  return (
                    <tr key={id}>
                      <td>{TEAM[id].nom}</td>
                      <td className="r num">{c.nr}</td>
                      <td className="r num">{c.gf}</td>
                      <td className="r num">{c.pp}</td>
                      <td className="r num">{c.pe}</td>
                      <td className="r num">{b.teams[id].ben.size}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <MasseProj team={team} validated={status === 'validee'} partial={!!type || (!!status && status !== 'validee')} />
      <section className="sec">
        <h2 id="exports" tabIndex={-1}>Exports</h2>
        {filtered && <p className="note">{summary}</p>}
        <div className="out">
          {OUTPUTS.map(([k, t, p]) => (
            <div key={k}>
              <h3>{t}</h3>
              <p>{p}</p>
              {k === 'si' && (type || (status && status !== 'validee')) ? (
                <p>Pour le SI RH, sélectionnez tous les dispositifs et le statut « Validée ».</p>
              ) : k === 'fiche' ? (
                <select aria-label="Choisir un salarié" value="" disabled={!employees.length}
                  onChange={(e) => { if (e.target.value) openFiche(e.target.value); }}>
                  <option value="">Choisir un salarié</option>
                  {employees.map((e) => <option key={e.nni} value={e.nni}>{e.nom} · {e.nni}</option>)}
                </select>
              ) : (
                <>
                  <button
                    className="btn sm"
                    onClick={() => copy(output(k), 'Contenu copié. Collez-le dans Excel ou dans votre note.')}
                  >
                    Copier le contenu
                  </button>
                  <details>
                    <summary>Aperçu</summary>
                    <pre>{output(k).split('\n').slice(0, 8).join('\n')}</pre>
                  </details>
                </>
              )}
            </div>
          ))}
        </div>
        <p className="note">
          Copie dans le presse-papiers uniquement.
        </p>
      </section>
    </>
  );
}

/** Masse salariale fixe projetée : échelons, mesures de la campagne et SNB. */
function MasseProj({team, validated, partial}: {team:string; validated:boolean; partial:boolean}) {
  const p = masseProj(validated, team),
    y = Y(),
    t = snb();
  const sg = (x: number) => (x >= 0 ? '+' : '−') + fE(Math.abs(x));
  const pc = (x: number) => (p.base ? ` (${fP((x / p.base) * 100)})` : '');
  return (
    <section className="sec">
      {partial && <p className="note">Projection globale de l’équipe ou du périmètre, tous dispositifs et statuts confondus.</p>}
      <h2>Masse salariale fixe projetée au 31 décembre {y}</h2>
      <table className="proj w-md">
        <tbody>
          <tr>
            <th scope="row">Masse fixe actuelle</th>
            <td className="r num">{fE(p.base)}</td>
          </tr>
          <tr>
            <th scope="row">
              Passages d’échelon <span className="mut">({p.nPass} salarié{p.nPass > 1 ? 's' : ''})</span>
            </th>
            <td className="r num">
              {sg(p.ech)}
              <span className="mut">{pc(p.ech)}</span>
            </td>
          </tr>
          <tr>
            <th scope="row">Mesures de la campagne</th>
            <td className="r num">
              {sg(p.mes)}
              <span className="mut">{pc(p.mes)}</span>
            </td>
          </tr>
          <tr>
            <th scope="row">
              SNB {t.toLocaleString('fr-FR')} % <span className="mut">au {fD(snbEffet())}</span>
            </th>
            <td className="r num">
              {sg(p.snb)}
              <span className="mut">{pc(p.snb)}</span>
            </td>
          </tr>
          <tr className="tot">
            <th scope="row">Masse fixe au 31 décembre</th>
            <td className="r num">{fE(p.fin)}</td>
          </tr>
        </tbody>
      </table>
      <p className="note">
        En année pleine, hors primes et hors charges employeur. Versé réellement sur {y}, au prorata des dates d’effet :{' '}
        {fE(p.an)}. Le SNB revalorise la grille IEG, il ne s’applique pas aux non statutaires.
      </p>
    </section>
  );
}
