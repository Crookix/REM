import { fD, fE, fP } from '../domain/format';
import { bilanData, exportTxt, masseProj, snb, snbEffet, scopeEmps, scopeTeams, TEAM, Y, type ExportKind } from '../state/model';
import { copy } from '../state/clipboard';
import { emit, openFiche, ui } from '../state/ui';

const OUTPUTS: [ExportKind | 'fiche', string, string][] = [
  ['csv', 'Excel consolidé', 'Toutes les mesures, décisions et contrôles, une ligne par mesure.'],
  [
    'si',
    'Fichier d’intégration SI RH',
    'Mesures validées, aux formats Ariel ACR (NR, GF), EVIC (RVI, PVPA) et FG Non Stat de l’outil actuel. Codes motif à confirmer.',
  ],
  ['dir', 'Bilan pour la direction', 'Synthèse chiffrée de la campagne, prête à coller dans une note.'],
  [
    'fiche',
    'Fiche individuelle',
    'Pour préparer l’annonce au salarié : ouvrez une fiche salarié puis « Préparer l’annonce ».',
  ],
];

export function Bilan() {
  const b = bilanData(ui.BM),
    tids = scopeTeams(),
    mx = Math.max(1, ...tids.map((id) => b.teams[id].full));
  const seg = (k: 'prop' | 'val', l: string) => (
    <button
      aria-pressed={ui.BM === k}
      onClick={() => {
        ui.BM = k;
        emit();
      }}
    >
      {l}
    </button>
  );
  const first = scopeEmps()[0];
  return (
    <>
      <div className="head">
        <div>
          <h1>Bilan de campagne</h1>
          <p className="lede">
            Surcoût de rémunération brute uniquement, hors charges employeur. Les primes sont présentées à part des
            augmentations pérennes.
          </p>
        </div>
        <div className="seg" role="group" aria-label="Mesures prises en compte">
          {seg('prop', 'Toutes les propositions')}
          {seg('val', 'Validées seulement')}
        </div>
      </div>
      <div className="figs">
        <div>
          <div className="ilab">Surcoût sur {Y()}</div>
          <div className="ifig">{fE(b.yr)}</div>
          <div className="isub">
            Selon les dates d’effet
          </div>
        </div>
        <div>
          <div className="ilab">Surcoût en année pleine</div>
          <div className="ifig">{fE(b.full)}</div>
          <div className="isub">
            Augmentations entièrement appliquées
          </div>
        </div>
        <div>
          <div className="ilab">Primes attribuées</div>
          <div className="ifig">{fE(b.pr)}</div>
          <div className="isub">
            Versement ponctuel
          </div>
        </div>
        <div>
          <div className="ilab">Bénéficiaires</div>
          <div className="ifig">
            {b.ben.size}
            <small> sur {scopeEmps().length}</small>
          </div>
          <div className="isub">
            Au moins une mesure
          </div>
        </div>
      </div>
      <div className="cols">
        <section>
          <h2>Surcoût des augmentations par équipe</h2>
          {tids.map((id) => {
            const T = b.teams[id];
            return (
              <div className="hb" key={id}>
                <span>{TEAM[id].nom}</span>
                <div className="tr2" data-tip={`${TEAM[id].nom} : ${fE(T.yr)} sur ${Y()}, ${fE(T.full)} en année pleine`}>
                  <div className="full" style={{ width: (T.full / mx) * 100 + '%' }} />
                  <div className="yr" style={{ width: (T.yr / mx) * 100 + '%' }} />
                </div>
                <span className="num">{fE(T.full)}</span>
              </div>
            );
          })}
          <div className="gleg">
            <span>
              <i className="sw-k" />
              Part sur {Y()}
            </span>
            <span>
              <i className="sw-g" />
              Reste de l’année pleine
            </span>
          </div>
          <p className="note">
            Chaque mesure est proratisée depuis sa date d’effet. Un salarié avec un changement de GF au 1er janvier et un
            NR au 1er juillet compte chaque augmentation une seule fois, à sa propre date.
          </p>
        </section>
        <section>
          <h2>Répartition des mesures</h2>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Équipe</th>
                  <th className="r">NR</th>
                  <th className="r">GF</th>
                  <th className="r">Prime perf.</th>
                  <th className="r">Prime exc.</th>
                  <th className="r">Bénéf.</th>
                </tr>
              </thead>
              <tbody>
                {tids.map((id) => {
                  const c = b.teams[id].cnt;
                  return (
                    <tr key={id}>
                      <td>{TEAM[id].nom}</td>
                      <td className="r num">{c.nr}</td>
                      <td className="r num">{c.gf}</td>
                      <td className="r num">{c.pp}</td>
                      <td className="r num">{c.pe}</td>
                      <td className="r num">{b.teams[id].ben.size}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <MasseProj />
      <section className="sec">
        <h2>Sorties</h2>
        <p className="lede">
          Chaque sortie ne contient que les salariés de votre périmètre.
        </p>
        <div className="out">
          {OUTPUTS.map(([k, t, p]) => (
            <div key={k}>
              <h3>{t}</h3>
              <p>{p}</p>
              {k === 'fiche' ? (
                first && (
                  <button className="btn sm" onClick={() => openFiche(first.nni)}>
                    Ouvrir une fiche
                  </button>
                )
              ) : (
                <>
                  <button
                    className="btn sm"
                    onClick={() => copy(exportTxt(k), 'Contenu copié. Collez-le dans Excel ou dans votre note.')}
                  >
                    Copier le contenu
                  </button>
                  <details>
                    <summary>Aperçu</summary>
                    <pre>{exportTxt(k).split('\n').slice(0, 8).join('\n')}</pre>
                  </details>
                </>
              )}
            </div>
          ))}
        </div>
        <p className="note">
          Le prototype copie le contenu dans le presse-papiers. La version de production générera de vrais fichiers .xlsx
          et le format du SI RH.
        </p>
      </section>
    </>
  );
}

/** Masse salariale fixe projetée : échelons, mesures de la campagne et SNB. */
function MasseProj() {
  const p = masseProj(ui.BM === 'val'),
    y = Y(),
    t = snb();
  const sg = (x: number) => (x >= 0 ? '+' : '−') + fE(Math.abs(x));
  const pc = (x: number) => (p.base ? ` (${fP((x / p.base) * 100)})` : '');
  return (
    <section className="sec">
      <h2>Masse salariale fixe projetée au 31 décembre {y}</h2>
      <table className="proj w-md">
        <tbody>
          <tr>
            <th scope="row">Masse fixe actuelle</th>
            <td className="r num">{fE(p.base)}</td>
          </tr>
          <tr>
            <th scope="row">
              Passages d’échelon <span className="mut">({p.nPass} salarié{p.nPass > 1 ? 's' : ''})</span>
            </th>
            <td className="r num">
              {sg(p.ech)}
              <span className="mut">{pc(p.ech)}</span>
            </td>
          </tr>
          <tr>
            <th scope="row">Mesures de la campagne</th>
            <td className="r num">
              {sg(p.mes)}
              <span className="mut">{pc(p.mes)}</span>
            </td>
          </tr>
          <tr>
            <th scope="row">
              SNB {t.toLocaleString('fr-FR')} % <span className="mut">au {fD(snbEffet())}</span>
            </th>
            <td className="r num">
              {sg(p.snb)}
              <span className="mut">{pc(p.snb)}</span>
            </td>
          </tr>
          <tr className="tot">
            <th scope="row">Masse fixe au 31 décembre</th>
            <td className="r num">{fE(p.fin)}</td>
          </tr>
        </tbody>
      </table>
      <p className="note">
        En année pleine, hors primes et hors charges employeur. Versé réellement sur {y}, au prorata des dates d’effet :{' '}
        {fE(p.an)}. Le SNB revalorise la grille IEG, il ne s’applique pas aux non statutaires.
      </p>
    </section>
  );
}
