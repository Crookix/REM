import { useState } from 'react';
import { num } from '../../domain/format';
import { ECH, ECHL, grid, gridLevels, parseGrid } from '../../domain/grille';
import { canAdm, E, replaceGrid, S } from '../../state/model';
import { notify } from '../../state/ui';

export function Bareme() {
  const own = !!S.grid,
    ok = canAdm(),
    G = grid(),
    used = new Set(E.filter((e) => !e.ns).map((e) => e.nr));
  const [txt, setTxt] = useState('');
  const [err, setErr] = useState('');
  const apply = () => {
    const { grid: g, count: n, bad } = parseGrid(txt, num);
    if (n < 2) {
      setErr(
        'Collez au moins deux lignes : le NR puis les 9 montants mensuels (échelons 4 à 12), séparés par des tabulations ou des points-virgules.',
      );
      return;
    }
    replaceGrid(g);
    setTxt('');
    setErr('');
    notify(
      `Grille remplacée : ${n} niveaux de NR${bad ? `, ${bad} ligne${bad > 1 ? 's' : ''} ignorée${bad > 1 ? 's' : ''}` : ''}. Salaires recalculés.`,
      true,
    );
  };
  return (
    <>
      <section>
        <div className="head" style={{ marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: '0 0 4px' }}>Grille des rémunérations brutes mensuelles</h2>
            <p className="lede">
              {own
                ? 'Grille importée manuellement.'
                : 'Grille IEG au 1er janvier 2027 (35 h, majoration résidentielle 25 %, salaire national de base 550,24 €), fichier « CFE janv 27 ».'}{' '}
              Annuel = mensuel × 13. Les NR en gras sont ceux des salariés de l’unité.
            </p>
          </div>
          {own && (
            <button
              className="btn sm"
              onClick={() => {
                replaceGrid(null);
                notify('Grille IEG du 1er janvier 2027 rétablie.', true);
              }}
            >
              Revenir à la grille IEG 2027
            </button>
          )}
        </div>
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
                    <span className="sub" style={{ fontWeight: 400 }}>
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
        <p className="note">
          Avancer d’un NR, c’est passer à la ligne suivante de la grille à échelon constant. L’échelon dépend de
          l’ancienneté ; dans la démo, il est estimé à partir de l’âge. NR 50 et 55 retirés (plus utilisés depuis le 1er
          décembre 2026). Les niveaux hors grille NR (CA à KB) ne sont pas repris.
        </p>
      </section>
      {ok && (
        <section className="sec">
          <h2>Importer une nouvelle grille</h2>
          <label className="field" htmlFor="gridtxt" style={{ marginBottom: 6 }}>
            Une ligne par NR : le NR puis les 9 montants mensuels des échelons 4 à 12. Un copier-coller depuis Excel
            fonctionne.
          </label>
          <textarea
            id="gridtxt"
            style={{ minHeight: 160, fontVariantNumeric: 'tabular-nums' }}
            placeholder={'NR\tÉch. 4\t…\tÉch. 12\n120\t2 507,00\t…\t3 059,00'}
            value={txt}
            onChange={(e) => setTxt(e.target.value)}
          />
          <div className="err" role="alert">
            {err}
          </div>
          <button className="btn pri" onClick={apply}>
            Remplacer la grille
          </button>
        </section>
      )}
    </>
  );
}
