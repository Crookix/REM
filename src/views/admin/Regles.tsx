import { CommitInput } from '../../components/CommitInput';
import type { Regle } from '../../domain/types';
import { camp, canAdm, canRes, ENVS, REGLE_KEYS, REGLES0, regleOf, resetRegles, setRegle, TYPES } from '../../state/model';
import { emit, notify } from '../../state/ui';

const DATES: { v: Regle['date']; l: string }[] = [
  { v: 'libre', l: 'Libre' },
  { v: 'mois', l: 'Toujours le 1er du mois' },
  { v: 'imposee', l: 'Imposée' },
];

/** Paramètres > Règles des mesures : une ligne par type de mesure, enregistrée à chaque changement. */
export function Regles() {
  const c = camp(),
    ok = canAdm() && c.statut !== 'cloturee';
  const set = (k: string, p: Partial<Regle>) => {
    setRegle(k, p, notify);
    emit();
  };
  const keys = REGLE_KEYS.filter((r) => r.t !== 'rs' || canRes());
  const diff = (k: string, f: keyof Regle) => (c.regles?.[k]?.[f] !== undefined && c.regles[k][f] !== REGLES0[k][f]);
  const nb = Object.keys(c.regles || {}).length;
  return (
    <div className="adm one">
      <section>
        <h2>Règles par type de mesure</h2>
        <p className="note mt0">
          Ce qui vaut pour tout le monde dans {c.nom}. Un nouveau cas se règle ici, sans développement. Pour un seul
          salarié, posez plutôt une exception depuis sa fiche.
        </p>
        <div className="scroll">
          <table className="rg-t">
            <thead>
              <tr>
                <th>Type de mesure</th>
                <th>Date d’effet</th>
                <th>Saisie de la date</th>
                <th>Compte dans l’enveloppe</th>
                <th>Code d’export</th>
              </tr>
            </thead>
            <tbody>
              {keys.map(({ k, t, l }) => {
                const r = regleOf(k),
                  e = TYPES[t].env;
                return (
                  <tr key={k}>
                    <td>
                      <b>{l}</b>
                      {nb > 0 && Object.keys(c.regles?.[k] || {}).length > 0 && <span className="sub"> · modifiée</span>}
                    </td>
                    <td>
                      <span className="row" style={{ gap: 6 }}>
                        <select
                          className={'cell sel sm' + (diff(k, 'date') ? ' on' : '')}
                          aria-label={`${l}, règle de date d’effet`}
                          value={r.date}
                          disabled={!ok}
                          onChange={(ev) => set(k, { date: ev.target.value as Regle['date'] })}
                        >
                          {DATES.map((d) => (
                            <option key={d.v} value={d.v}>
                              {d.l}
                            </option>
                          ))}
                        </select>
                        {r.date === 'imposee' && (
                          <input
                            className="cell d sm"
                            type="date"
                            aria-label={`${l}, date imposée`}
                            value={`${c.annee}-${r.jour || '01-01'}`}
                            min={`${c.annee}-01-01`}
                            max={`${c.annee}-12-31`}
                            disabled={!ok}
                            onChange={(ev) => ev.target.value && set(k, { jour: ev.target.value.slice(5) })}
                          />
                        )}
                      </span>
                    </td>
                    <td>
                      {r.date === 'imposee' ? (
                        <span className="mut">sans objet</span>
                      ) : (
                        <select
                          className="cell sel sm"
                          aria-label={`${l}, saisie de la date`}
                          value={r.saisie ? 'oui' : 'non'}
                          disabled={!ok}
                          onChange={(ev) => set(k, { saisie: ev.target.value === 'oui' })}
                        >
                          <option value="non">Date de la campagne par défaut</option>
                          <option value="oui">À saisir, sans défaut</option>
                        </select>
                      )}
                    </td>
                    <td>
                      {e ? (
                        <label className="chk">
                          <input
                            type="checkbox"
                            checked={r.env}
                            disabled={!ok}
                            onChange={(ev) => set(k, { env: ev.target.checked })}
                          />
                          {ENVS[e].lib}
                        </label>
                      ) : (
                        <span className="mut">hors enveloppe</span>
                      )}
                    </td>
                    <td>
                      <CommitInput
                        className="cell sm"
                        aria-label={`${l}, code d’export`}
                        value={r.code}
                        placeholder={t === 'pp' ? 'selon le dispositif' : ''}
                        disabled={!ok}
                        onCommit={(v) => set(k, { code: v.trim() })}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <h3 style={{ marginTop: 18 }}>Éligibilité aux JDD</h3>
        <div className="fgrid">
          <label className="field" htmlFor="rg-jdd">
            Qui peut recevoir des JDD
            <select
              id="rg-jdd"
              value={regleOf('jd').jdd || 'hf'}
              disabled={!ok}
              onChange={(ev) => set('jd', { jdd: ev.target.value as 'hf' | 'tous' })}
            >
              <option value="hf">Les salariés hors forfait jours</option>
              <option value="tous">Tous les salariés</option>
            </select>
          </label>
        </div>
        <p className="note">
          Date libre : la date par défaut de la campagne, modifiable par le manager. 1er du mois : le manager choisit
          un mois. Imposée : la même date pour tous, non modifiable. « À saisir, sans défaut » laisse la date vide
          : la mesure ne peut pas être transmise tant qu’elle n’est pas saisie. Une date imposée ou un 1er du mois
          s’applique aussi aux mesures déjà proposées et non validées. Le code d’export est le motif Ariel ACR (NR, GF),
          la rubrique EVIC (primes, JDD) ou le motif FG Non Stat (augmentations individuelles). Pour la prime de
          performance, laissez vide pour prendre la rubrique du dispositif RVI du salarié.
        </p>
        {ok && nb > 0 && (
          <button
            className="btn sm"
            onClick={() => {
              resetRegles(notify);
              emit();
            }}
          >
            Rétablir les règles par défaut
          </button>
        )}
      </section>
    </div>
  );
}
