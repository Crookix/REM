import { useState } from 'react';
import { EMP, EXC_LIB, excs, excVal, removeExc, TEAM, user } from '../../state/model';
import type { ExcKind } from '../../domain/types';
import { emit, notify, openFiche } from '../../state/ui';

/** Paramètres > Exceptions : toutes les exceptions posées par les RH, salarié par salarié. */
export function Exceptions() {
  const [k, setK] = useState<'' | ExcKind>('');
  const all = excs().sort((a, b) => EMP[a.nni].nom.localeCompare(EMP[b.nni].nom));
  const l = all.filter((x) => !k || x.k === k);
  const rh = user().role === 'rh';
  const list = [...new Set(l.map((x) => x.nni))];
  return (
    <div className="adm one">
      <section>
        <h2>Exceptions par salarié</h2>
        <p className="note mt0">
          Les cas qui sortent des règles, posés par les RH depuis la fiche du salarié, avec leur motif. Ils priment sur
          les règles des mesures et figurent dans l’export pour les SI RH.
        </p>
        <div className="bar" style={{ alignItems: 'flex-end' }}>
          <label className="field" htmlFor="ex-k">
            Genre
            <select id="ex-k" value={k} onChange={(ev) => setK(ev.target.value as '' | ExcKind)}>
              <option value="">Toutes ({all.length})</option>
              {(Object.keys(EXC_LIB) as ExcKind[]).map((x) => (
                <option key={x} value={x}>
                  {EXC_LIB[x]} ({all.filter((o) => o.k === x).length})
                </option>
              ))}
            </select>
          </label>
        </div>
        {l.length === 0 ? (
          <p className="mut">
            Aucune exception{k ? ' de ce genre' : ''}. {rh ? 'Pour en poser une, ouvrez la fiche du salarié.' : ''}
          </p>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Salarié</th>
                  <th>Équipe</th>
                  <th>Exception</th>
                  <th>Motif</th>
                  <th>Posée par</th>
                  {rh && <th aria-label="Actions" />}
                </tr>
              </thead>
              <tbody>
                {l.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <button className="nm" onClick={() => openFiche(x.nni, list)}>
                        {EMP[x.nni].nom}
                      </button>
                    </td>
                    <td>{TEAM[EMP[x.nni].team]?.nom || ''}</td>
                    <td>
                      <b>{EXC_LIB[x.k]}</b> : {excVal(x)}
                    </td>
                    <td>{x.motif}</td>
                    <td className="mut">
                      {x.by}
                      {x.at ? `, ${x.at}` : ''}
                    </td>
                    {rh && (
                      <td>
                        <button
                          className="btn sm"
                          onClick={() => {
                            removeExc(x.id, notify);
                            emit();
                          }}
                        >
                          Retirer
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
