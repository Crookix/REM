const R2: [string, ...string[]][] = [
  ['Créer, ouvrir et clôturer une campagne', 'rh', 'coord'],
  ['Paramétrer calendrier, mesures salariales, alertes et référentiels', 'rh', 'coord'],
  ['Poser une exception sur un salarié', 'rh'],
  ['Attribuer les NR aux directions', 'rh'],
  ['Répartir les NR de sa direction', 'dum'],
  ['Valider ou renvoyer un dossier', 'mdm', 'dum', 'dir'],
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
              <th>Directrice</th><th>Direction</th><th>Chef de service</th>
              <th>Coordination</th>
            </tr>
          </thead>
          <tbody>
            {R2.map(([a, ...r]) => (
              <tr key={a}>
                <td>{a}</td>
                {['rh', 'dir', 'dum', 'mdm', 'coord'].map((x) => (
                  <td key={x}>{r.includes(x) ? <span className="ck">Oui</span> : <span className="mut">–</span>}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
