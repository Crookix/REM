import { CommitInput } from '../../components/CommitInput';
import { camp, canAdm, canRes, REGLE_KEYS, regleOf, setRegle } from '../../state/model';
import { emit, notify } from '../../state/ui';

/** Administration > Codes d'export : le code de chaque mesure dans les fichiers transmis aux SI de paie. */
export function Codes() {
  const ok = canAdm() && camp().statut !== 'cloturee';
  return (
    <div className="adm one">
      <section>
        <h2>Codes d’export</h2>
        <div className="scroll">
          <table className="rg-t">
            <thead>
              <tr>
                <th>Mesure</th>
                <th>Code</th>
              </tr>
            </thead>
            <tbody>
              {REGLE_KEYS.filter((r) => r.t !== 'rs' || canRes()).map(({ k, t, l }) => (
                <tr key={k}>
                  <td>
                    <b>{l}</b>
                  </td>
                  <td>
                    <CommitInput
                      className="cell sm"
                      aria-label={`${l}, code d’export`}
                      value={regleOf(k).code}
                      placeholder={t === 'pp' ? 'selon le dispositif de RVI' : ''}
                      disabled={!ok}
                      onCommit={(v) => {
                        setRegle(k, { code: v.trim() }, notify);
                        emit();
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          Réglage technique, à ne changer qu’à la demande des SI RH : motif Ariel ACR pour les NR et les GF, rubrique de
          paie pour les primes et les JDD, motif FG Non Stat pour les augmentations individuelles. Pour la prime de
          performance, laissez vide pour reprendre la rubrique du dispositif de RVI du salarié.
        </p>
      </section>
    </div>
  );
}
