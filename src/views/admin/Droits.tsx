const R2: [string, ...string[]][] = [
  ['Créer, ouvrir et clôturer une campagne', 'rh', 'coord'],
  ['Paramétrer calendrier, dispositifs et alertes', 'rh', 'coord'],
  ['Attribuer les NR aux regroupements', 'rh'],
  ['Répartir les NR de ses regroupements', 'dir'],
  ['Fixer les autres enveloppes', 'rh', 'coord', 'dir'],
  ['Importer le fichier RH et le barème', 'rh', 'coord'],
  ['Gérer rattachements et droits', 'rh', 'coord'],
  ['Valider ou renvoyer une mesure', 'dir'],
  ['Signaler une anomalie', 'rh'],
];

export function Droits() {
  return (
    <section>
      <h2>Droits par action</h2>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Action</th>
              <th>RH</th>
              <th>Direction</th>
              <th>Coordination</th>
            </tr>
          </thead>
          <tbody>
            {R2.map(([a, ...r]) => (
              <tr key={a}>
                <td>{a}</td>
                {['rh', 'dir', 'coord'].map((x) => (
                  <td key={x}>{r.includes(x) ? <span className="ck">Oui</span> : <span className="mut">–</span>}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note">
        Proposition à valider. Managers : saisie et transmission sur leur équipe. Manager de managers : lecture de toutes
        ses équipes. Ces restrictions s’appliquent aussi aux exports et à la recherche.
      </p>
    </section>
  );
}
