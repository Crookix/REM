import { useState } from 'react';
import { camp, journal } from '../../state/model';

/** Administration > Historique : les changements de paramétrage de la campagne, du plus récent au plus ancien. */
export function Historique() {
  const [q, setQ] = useState('');
  const all = journal(),
    ql = q.trim().toLowerCase(),
    l = all.filter((x) => !ql || (x.txt + ' ' + x.by).toLowerCase().includes(ql));
  return (
    <div className="adm one">
      <section>
        <h2>Historique de {camp().nom}</h2>
        <div className="bar">
          <label className="field" htmlFor="h-q">
            Rechercher
            <input id="h-q" type="search" placeholder="Mesure, enveloppe, salarié…" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
        {l.length === 0 ? (
          <p className="mut">{all.length ? 'Aucun changement ne correspond.' : 'Aucun changement de paramétrage pour l’instant.'}</p>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Quand</th>
                  <th>Qui</th>
                  <th>Changement</th>
                </tr>
              </thead>
              <tbody>
                {l.slice(0, 300).map((x, i) => (
                  <tr key={i}>
                    <td className="num">{x.at}</td>
                    <td>{x.by}</td>
                    <td>{x.txt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="note">
          Tous les changements faits dans les Paramètres sont tracés ici, même après l’ouverture de la saisie : calendrier,
          mesures salariales, enveloppes, exceptions, alertes et référentiels.
        </p>
      </section>
    </div>
  );
}
