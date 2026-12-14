import { CommitInput } from '../../components/CommitInput';
import { frDec, num } from '../../domain/format';
import type { Campaign } from '../../domain/types';
import { camp, canAdm, jddDiv, moisMasse, plages, setCampField, setPlage } from '../../state/model';
import { emit, notify } from '../../state/ui';
import { Bareme } from './Bareme';

/** Paramètres > Référentiels : les valeurs de référence de l'année, hors règles des mesures. */
export function Referentiels() {
  const c = camp(),
    ok = canAdm() && c.statut !== 'cloturee';
  const field = (f: keyof Campaign, v: string) => {
    setCampField(f, v, num);
    notify('Enregistré.', true);
    emit();
  };
  return (
    <div className="adm one">
      <Bareme />
      <section>
        <h2>Salaire national de base (SNB)</h2>
        <div className="fgrid">
          <label className="field" htmlFor="p-snb">
            Revalorisation du SNB (%)
            <CommitInput
              id="p-snb"
              inputMode="decimal"
              value={frDec(c.snb || 0)}
              disabled={!ok}
              onCommit={(v) => field('snb', v)}
            />
          </label>
          <label className="field" htmlFor="p-snbEffet">
            Date d’effet
            <input
              id="p-snbEffet"
              type="date"
              value={c.snbEffet || `${c.annee}-01-01`}
              disabled={!ok}
              onChange={(e) => e.target.value && field('snbEffet', e.target.value)}
            />
          </label>
        </div>
        <p className="note">
          Revalorise la grille IEG à partir de cette date, pour la projection de la fiche et du bilan. Il ne compte ni
          dans le coût des mesures ni dans les enveloppes. Laissez 0 % si la grille intègre déjà la revalorisation.
        </p>
      </section>
      <section>
        <h2>Plages de GF par position M3E</h2>
        <div className="scroll">
          <table className="plg">
            <thead>
              <tr>
                <th>Position</th>
                <th className="r">GF mini</th>
                <th className="r">GF maxi</th>
              </tr>
            </thead>
            <tbody>
              {plages().map((p) => (
                <tr key={p.m3e}>
                  <td>{p.m3e}</td>
                  {(['min', 'max'] as const).map((f) => (
                    <td className="r" key={f}>
                      <CommitInput
                        className="cell"
                        inputMode="numeric"
                        aria-label={`Plage ${p.m3e}, GF ${f === 'min' ? 'mini' : 'maxi'}`}
                        value={p[f]}
                        disabled={!ok}
                        onCommit={(v) => {
                          setPlage(p.m3e, f, num(v));
                          notify('Plage enregistrée.', true);
                          emit();
                        }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          Un changement de GF qui sort de la plage du salarié est « à valider par les RH ». Quand le nouveau GF appartient
          à deux plages, le manager choisit la plage visée.
        </p>
      </section>
      <section>
        <h2>Assiette des primes et valeur du JDD</h2>
        <div className="fgrid">
          <label className="field" htmlFor="p-moisMasse">
            Mois couverts par l’extraction
            <CommitInput
              id="p-moisMasse"
              inputMode="numeric"
              value={String(moisMasse())}
              disabled={!ok}
              onCommit={(v) => field('moisMasse', v)}
            />
          </label>
          <label className="field" htmlFor="p-jddDiv">
            Jours pour valoriser un JDD
            <CommitInput
              id="p-jddDiv"
              inputMode="decimal"
              value={frDec(jddDiv())}
              disabled={!ok}
              onCommit={(v) => field('jddDiv', v)}
            />
          </label>
        </div>
        <p className="note">
          Les taux de RVI et de PVPA se calculent sur les masses RVI et PVPA de l’extraction, projetées sur 12 mois (avec
          10 mois couverts, elles sont multipliées par 12/10). Un JDD vaut le salaire mensuel brut (fixe annuel ÷ 13)
          divisé par le nombre de jours indiqué.
        </p>
      </section>
    </div>
  );
}
