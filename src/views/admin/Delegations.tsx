import { useState } from 'react';
import { today } from '../../domain/calendar';
import { fD } from '../../domain/format';
import type { Delegation } from '../../domain/types';
import { addDelegation, camp, canAdm, delAct, removeDelegation, S, TEAM, TEAMS, USERS } from '../../state/model';
import { emit, notify } from '../../state/ui';

const PROFILS = [
  ['Manager', 'Son équipe, plus les équipes qu’on lui délègue', 'Saisit et transmet pour son équipe', 'Non', 'Ses salariés', 'Points anonymes'],
  ['Chef de service', 'Équipes rattachées', 'Valide ou renvoie le dossier', 'Non', 'Ses salariés', 'Points anonymes'],
  ['Direction · CODIR', 'Sa direction', 'Répartit les NR et valide les dossiers', 'Non', 'Ses salariés', 'Points nommés'],
  ['Directrice · CODIR', 'Toute l’unité', 'Peut corriger une proposition', 'Oui', 'Tous', 'Points nommés'],
  ['RH', 'Toute l’unité', 'Non', 'Non, signale les anomalies', 'Tous', 'Points nommés'],
  ['Coordination', 'Toute l’unité', 'Non', 'Non', 'Tous', 'Points nommés'],
];

function AddForm() {
  const mgrs = USERS.filter((u) => u.role === 'manager');
  const [d, setD] = useState<Delegation>({
    team: TEAMS[0]?.id || '',
    a: mgrs[0]?.id || '',
    t: 'saisie',
    du: today(),
    au: camp().trans || '',
    m: '',
  });
  const upd = (k: keyof Delegation) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setD({ ...d, [k]: e.target.value });
  return (
    <>
      <h3 style={{ marginTop: 20 }}>Ajouter une délégation</h3>
      <div className="bar" style={{ alignItems: 'flex-end' }}>
        <label className="field" htmlFor="dl-team">
          Équipe
          <select id="dl-team" value={d.team} onChange={upd('team')}>
            {TEAMS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nom} ({t.mgr})
              </option>
            ))}
          </select>
        </label>
        <label className="field" htmlFor="dl-a">
          Déléguée à
          <select id="dl-a" value={d.a} onChange={upd('a')}>
            {mgrs.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nom}
                {u.team && TEAM[u.team] ? ' (' + TEAM[u.team].nom + ')' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="field" htmlFor="dl-t">
          Droit
          <select id="dl-t" value={d.t} onChange={upd('t')}>
            <option value="saisie">Saisie et transmission</option>
            <option value="lecture">Lecture seule</option>
          </select>
        </label>
        <label className="field" htmlFor="dl-du">
          Du
          <input id="dl-du" type="date" value={d.du} onChange={upd('du')} />
        </label>
        <label className="field" htmlFor="dl-au">
          Au
          <input id="dl-au" type="date" value={d.au} onChange={upd('au')} />
        </label>
        <label className="field" htmlFor="dl-m">
          Motif
          <input id="dl-m" type="text" placeholder="Congés, intérim…" value={d.m} onChange={upd('m')} />
        </label>
        <button
          className="btn pri"
          onClick={() => {
            addDelegation({ ...d, m: d.m.trim() }, notify);
            emit();
          }}
        >
          Ajouter
        </button>
      </div>
      <p className="note">
        La personne retrouve l’équipe dans son tableau de saisie pendant la période. Chaque délégation est tracée et peut
        être annulée.
      </p>
    </>
  );
}

export function Delegations() {
  const adm = canAdm(),
    D = S.del || [],
    un = (id: string) => (USERS.find((u) => u.id === id) || { nom: 'Profil supprimé' }).nom;
  return (
    <>
      <section>
        <h2>Qui voit quoi</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Profil</th>
                <th>Périmètre visible</th>
                <th>Saisie</th>
                <th>Validation</th>
                <th>Fiches salarié</th>
                <th>Nuage GF/NR selon l’âge</th>
              </tr>
            </thead>
            <tbody>
              {PROFILS.map((r) => (
                <tr key={r[0]}>
                  {r.map((c, i) => (
                    <td key={i}>{i ? c : <b>{c}</b>}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          Le périmètre s’applique partout : tableaux, enveloppes, organigramme, fiches, exports et recherche. Une fiche
          hors périmètre ne s’ouvre pas. Dans le nuage de la fiche, le manager voit les salariés de toute l’unité, sans
          nom, pour situer son salarié.
        </p>
      </section>
      <section style={{ marginTop: 28 }}>
        <h2>Délégations</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>De</th>
                <th>À</th>
                <th>Équipe</th>
                <th>Droit</th>
                <th>Période</th>
                <th>Motif</th>
                <th>État</th>
                {adm && <th />}
              </tr>
            </thead>
            <tbody>
              {D.length ? (
                D.map((d, i) => (
                  <tr key={i}>
                    <td>{TEAM[d.team] ? TEAM[d.team].mgr : '–'}</td>
                    <td>{un(d.a)}</td>
                    <td>{TEAM[d.team] ? TEAM[d.team].nom : 'Équipe supprimée'}</td>
                    <td>{d.t === 'saisie' ? 'Saisie et transmission' : 'Lecture seule'}</td>
                    <td className="num">
                      {d.du ? fD(d.du) : '–'} au {d.au ? fD(d.au) : '–'}
                    </td>
                    <td>{d.m || ''}</td>
                    <td>{delAct(d) ? <span className="ck">Active</span> : d.du > today() ? 'À venir' : 'Terminée'}</td>
                    {adm && (
                      <td>
                        <button
                          className="btn sm"
                          onClick={() => {
                            removeDelegation(i, notify);
                            emit();
                          }}
                        >
                          Retirer
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8}>
                    <div className="empty">
                      <b>Aucune délégation.</b>
                      {adm ? 'Ajoutez-en une ci-dessous, par exemple pendant l’absence d’un manager.' : ''}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {adm && <AddForm />}
      </section>
    </>
  );
}
