import { CommitInput } from '../../components/CommitInput';
import { frDec, num } from '../../domain/format';
import { ALERTE_LIB, alerteCfg, ancGF, ancNR, camp, canAdm, E, exclu, MONTANTS, SEUIL_LIB, seuilCfg, setAlerte, setSeuil, vv, verifMontant } from '../../state/model';
import type { SeuilKey } from '../../domain/types';
import { emit, notify } from '../../state/ui';

/** Paramètres > Alertes : seuils en années sur les salariés, et seuils en % sur les montants proposés. */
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
      <Seuils ok={ok} />
    </div>
  );
}

/** Seuils sur les montants : au-delà, le montant est à vérifier ; au-delà du plafond, il est refusé. */
function Seuils({ ok }: { ok: boolean }) {
  const s = seuilCfg();
  const nb = (k: SeuilKey) =>
    E.filter((e) => !exclu(e.nni)).reduce(
      (acc, e) =>
        acc +
        (k === 'plafond' ? MONTANTS : [k]).filter((t) => {
          const v = verifMontant(e.nni, t as (typeof MONTANTS)[number], +vv(e.nni, t as (typeof MONTANTS)[number]) || 0);
          return k === 'plafond' ? v.niveau === 'refuse' : v.niveau !== 'ok';
        }).length,
      0,
    );
  return (
    <section>
      <h2>Alertes sur les montants</h2>
      <p className="text-note">
        En % du fixe pour une augmentation, de l’assiette de la prime pour une prime. Au-delà du seuil, le montant est signalé
        « à vérifier » au manager et rappelé quand il valide sa saisie. Au-delà du plafond, le montant est refusé. Vide : désactivé.
      </p>
      <div className="scroll">
        <table className="rg-t">
          <thead>
            <tr>
              <th>Montant</th>
              <th>Seuil (%)</th>
              <th className="r">Montants concernés</th>
            </tr>
          </thead>
          <tbody>
            {([...MONTANTS, 'plafond'] as SeuilKey[]).map((k) => (
              <tr key={k}>
                <td>
                  <b>{SEUIL_LIB[k]}</b>
                </td>
                <td>
                  <CommitInput
                    className="cell sm"
                    inputMode="decimal"
                    aria-label={`${SEUIL_LIB[k]}, seuil en pourcentage`}
                    value={s[k] ? frDec(s[k]) : ''}
                    placeholder="désactivé"
                    disabled={!ok}
                    onCommit={(v) => {
                      setSeuil(k, num(v));
                      notify('Seuil enregistré.', true);
                      emit();
                    }}
                  />
                </td>
                <td className="r num">{s[k] ? nb(k) : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
