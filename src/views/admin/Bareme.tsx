import { frDec } from '../../domain/format';
import { ECH, ECHL, grid, gridLevels } from '../../domain/grille';
import { E, refC } from '../../state/model';

/** Barème mensuel calculé à partir du référentiel : SNB × coefficients du fichier Paramètre (RG-133). */
export function Bareme() {
  const r = refC(),
    G = grid(),
    used = new Set(E.filter((e) => !e.ns).map((e) => e.nr));
  return (
    <>
      <section>
        <h2 style={{ margin: '0 0 4px' }}>Barème des rémunérations brutes mensuelles</h2>
        <p className="lede">
          Calculé avec le SNB {r.annee} de {frDec(r.snb)} € et les coefficients ci-dessus (35 h, majoration résidentielle
          25 %). Annuel = mensuel × 13. Les NR en gras sont ceux des salariés de l’unité.
        </p>
        <div className="scroll" style={{ maxHeight: 520, overflowY: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th className="stk" style={{ top: 0, position: 'sticky' }}>
                  NR
                </th>
                {ECH.map((x, i) => (
                  <th key={x} className="r" style={{ position: 'sticky', top: 0 }}>
                    Éch. {x}
                    <span className="text-note" style={{ fontWeight: 400 }}>
                      {ECHL[i]}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {gridLevels().map((k) => (
                <tr key={k} style={used.has(k) ? { fontWeight: 600 } : undefined}>
                  <td className="stk num">{k}</td>
                  {G[k].map((v, i) => (
                    <td key={i} className="r num">
                      {v.toLocaleString('fr-FR', { minimumFractionDigits: 2 })}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
