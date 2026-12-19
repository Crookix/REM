import { CommitInput } from '../../components/CommitInput';
import { fD } from '../../domain/format';
import {
  bordereaux,
  fgAriel,
  fgEvicJdd,
  nonValidees,
  numeroterFG,
  numFG,
  POPS,
  sessionsCsp,
  setCsp,
} from '../../state/bordereaux';
import { telechargerBordereaux, telechargerFG } from '../../state/classeur';
import { camp, canAdm } from '../../state/model';
import { emit, notify } from '../../state/ui';

const moisAn = (d: string) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('fr-FR', { month: 'long', year: '2-digit' }).replace(' ', '_') : 'sans_date');

/**
 * Paramètres > Bordereaux et faits générateurs : bordereaux des CSP par date de session (RG-159) et faits générateurs
 * numérotés pour le SI de paie (RG-160), comme les macros de l'outil Excel. Réservé aux RH.
 */
export function Editions() {
  const ok = canAdm(),
    c = camp(),
    ouvert = ok && c.statut !== 'cloturee',
    sessions = sessionsCsp(),
    attente = nonValidees(),
    ev = fgEvicJdd(),
    noA = numFG('ariel'),
    noJ = numFG('jdd');
  const erreur = () => notify('Le fichier n’a pas pu être créé. Réessayez.');
  const csp = (pop: 'em' | 'cadre', f: 'nom' | 'date' | 'forclusion', v: string) => {
    if (setCsp(pop, f, v)) emit();
  };
  return (
    <div className="adm one">
      <section>
        <h2>Commissions secondaires du personnel</h2>
        <div className="scroll">
          <table className="rg-t">
            <thead>
              <tr>
                <th>CSP</th>
                <th>Nom</th>
                <th>Date de session</th>
                <th>Forclusion</th>
              </tr>
            </thead>
            <tbody>
              {(['em', 'cadre'] as const).map((p) => (
                <tr key={p}>
                  <td>
                    <b>{p === 'em' ? 'Exécution-maîtrise' : 'Cadres et cadres ICH'}</b>
                  </td>
                  <td>
                    <CommitInput
                      className="cell ed-nom"
                      aria-label={`Nom de la CSP ${p === 'em' ? 'exécution-maîtrise' : 'cadres'}`}
                      value={c.csp?.[p]?.nom || ''}
                      disabled={!ouvert}
                      onCommit={(v) => csp(p, 'nom', v)}
                    />
                  </td>
                  <td>
                    <CommitInput
                      className="cell d"
                      type="date"
                      aria-label={`Date de session de la CSP ${p === 'em' ? 'exécution-maîtrise' : 'cadres'}`}
                      value={c.csp?.[p]?.date || ''}
                      disabled={!ouvert}
                      onCommit={(v) => csp(p, 'date', v)}
                    />
                  </td>
                  <td>
                    {p === 'cadre' && (
                      <CommitInput
                        className="cell d"
                        type="date"
                        aria-label="Date de forclusion de la CSP cadres"
                        value={c.csp?.cadre?.forclusion || ''}
                        disabled={!ouvert}
                        onCommit={(v) => csp('cadre', 'forclusion', v)}
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>Bordereaux et faits générateurs ACR</h2>
        {!sessions.length ? (
          <p role="status" className="note">
            Aucun avancement au choix, reclassement ADP ou augmentation de non statutaire validé pour l’instant.
          </p>
        ) : (
          <div className="scroll">
            <table className="rg-t ed-t">
              <thead>
                <tr>
                  <th>Date de CSP</th>
                  <th className="r">Avancements au choix</th>
                  <th className="r">Reclassements</th>
                  <th className="r">Non statutaires</th>
                  <th>
                    <span className="sr">Éditions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => {
                  const b = bordereaux(s.date),
                    lm = POPS.reduce((a, p) => a + b.n[p.k].lm, 0);
                  return (
                    <tr key={s.date || 'x'}>
                      <td>
                        {s.lib}
                        {lm > 0 && <span className="mut"> · {lm} en longue maladie</span>}
                      </td>
                      <td className="r num">{s.ac}</td>
                      <td className="r num">{s.rec}</td>
                      <td className="r num">{s.ns}</td>
                      <td className="ed-act">
                        <button
                          className="btn"
                          disabled={!ok || !b.feuilles.length}
                          onClick={() => telechargerBordereaux(`Bordereaux_CS_${moisAn(s.date)}`, b.feuilles).catch(erreur)}
                        >
                          Bordereaux
                        </button>
                        <button
                          className="btn"
                          disabled={!ok}
                          onClick={() => {
                            const fg = fgAriel(s.date);
                            telechargerFG(fg)
                              .then(() => {
                                numeroterFG('ariel', fg.map((f) => f.fichier));
                                notify(`ACR et ACRNS n° ${String(noA).padStart(2, '0')} édités${s.date ? ` pour la CSP du ${fD(s.date)}` : ''}.`, true);
                                emit();
                              })
                              .catch(erreur);
                          }}
                        >
                          ACR et ACRNS n° {String(noA).padStart(2, '0')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section>
        <h2>Faits générateurs EVIC et JDD</h2>
        <p className="note">
          {ev[0].rows.length} ligne{ev[0].rows.length > 1 ? 's' : ''} de RVI et de PVPA, {ev[1].rows.length} ligne
          {ev[1].rows.length > 1 ? 's' : ''} de JDD.
        </p>
        <button
          className="btn"
          disabled={!ok || (!ev[0].rows.length && !ev[1].rows.length)}
          onClick={() =>
            telechargerFG(ev)
              .then(() => {
                numeroterFG('jdd', ev.map((f) => f.fichier));
                notify(`EVIC et JDD n° ${String(noJ).padStart(2, '0')} édités.`, true);
                emit();
              })
              .catch(erreur)
          }
        >
          Éditer EVIC et JDD n° {String(noJ).padStart(2, '0')}
        </button>
      </section>
      {attente > 0 && (
        <p role="status" className="note">
          {attente} mesure{attente > 1 ? 's' : ''} pas encore validée{attente > 1 ? 's' : ''} : elles seront reprises une fois validées.
        </p>
      )}
      {!ok && <p className="note">Les éditions sont réservées aux RH.</p>}
    </div>
  );
}
