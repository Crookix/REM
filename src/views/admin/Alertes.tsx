import { CommitInput } from '../../components/CommitInput';
import { frDec, num } from '../../domain/format';
import { ALERTE_LIB, alerteCfg, ancGF, ancNR, camp, canAdm, E, exclu, setAlerte } from '../../state/model';
import { emit, notify } from '../../state/ui';

/** Paramètres > Alertes : deux seuils, en années, qui signalent les salariés à regarder en priorité. */
export function Alertes() {
  const c = camp(),
    ok = canAdm() && c.statut !== 'cloturee',
    a = alerteCfg(),
    st = E.filter((e) => !e.ns && !exclu(e.nni));
  const nb = (k: 'sansNR' | 'tempsGF') =>
    a[k] ? st.filter((e) => ((k === 'sansNR' ? ancNR(e.nni) : ancGF(e.nni)) ?? 0) >= a[k]).length : 0;
  return (
    <div className="adm one">
      <section>
        <h2>Alertes sur les salariés</h2>
        <div className="scroll">
          <table className="rg-t">
            <thead>
              <tr>
                <th>Alerte</th>
                <th>Seuil (années)</th>
                <th className="r">Salariés concernés</th>
              </tr>
            </thead>
            <tbody>
              {(['sansNR', 'tempsGF'] as const).map((k) => (
                <tr key={k}>
                  <td>
                    <b>{ALERTE_LIB[k]}</b>
                  </td>
                  <td>
                    <CommitInput
                      className="cell sm"
                      inputMode="decimal"
                      aria-label={`${ALERTE_LIB[k]}, seuil en années`}
                      value={a[k] ? frDec(a[k]) : ''}
                      placeholder="désactivée"
                      disabled={!ok}
                      onCommit={(v) => {
                        setAlerte(k, num(v));
                        notify('Alerte enregistrée.', true);
                        emit();
                      }}
                    />
                  </td>
                  <td className="r num">{a[k] ? nb(k) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
