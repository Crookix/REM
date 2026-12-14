import { ReviewSettings } from '../../components/ReviewFlow';
import { CommitInput } from '../../components/CommitInput';
import { Icon } from '../../components/Icon';
import { frDec, num } from '../../domain/format';
import type { Campaign, EnvKey } from '../../domain/types';
import { camp, canAdm, canRes, E, moisMasse, plages, rviTaux, setPlage, setRviTaux, setCampField, setCampLib } from '../../state/model';
import { emit, notify } from '../../state/ui';

const LIB_LABEL: Record<EnvKey, string> = {
  nr: 'Enveloppe d’avancements',
  pp: 'Premier type de prime',
  pe: 'Second type de prime',
  rc: 'Enveloppe de reconnaissance (non statutaires)',
  gl: 'Enveloppe globale (NR + non statutaires)',
  rs: 'Réserve de la direction (NR stratégiques)',
};

export function Param() {
  const c = camp(),
    ok = canAdm() && c.statut !== 'cloturee';
  const rvis = [...new Set(E.map((e) => e.rvid || '').filter(Boolean))].sort();
  const order = c.ouv < c.trans && c.trans < c.arb && c.arb <= c.clo;
  const field = (f: keyof Campaign, v: string) => {
    setCampField(f, v, num);
    notify('Paramètre enregistré.', true);
    emit();
  };
  const df = (f: 'ouv' | 'trans' | 'arb' | 'clo' | 'effet' | 'effetPrime' | 'snbEffet', l: string) => (
    <label className="field" htmlFor={`p-${f}`}>
      {l}
      <input
        id={`p-${f}`}
        type="date"
        value={c[f] || c.effet}
        disabled={!ok}
        onChange={(e) => field(f, e.target.value)}
      />
    </label>
  );
  return (
    <>
      <ReviewSettings />
      {!order && (
        <div className="callout">
          <Icon n="alert" s={18} />
          <div>
            Les dates ne se suivent pas : vérifiez que l’ouverture précède la transmission, puis l’arbitrage et la
            clôture.
          </div>
        </div>
      )}
      <div className="adm">
        <section>
          <h2>Identité et calendrier</h2>
          <div className="fgrid">
            <label className="field" htmlFor="p-nom">
              Nom de la campagne
              <CommitInput id="p-nom" value={c.nom} disabled={!ok} onCommit={(v) => field('nom', v)} />
            </label>
            {df('ouv', 'Ouverture de la saisie')}
            {df('trans', 'Limite de transmission')}
            {df('arb', 'Arbitrage final')}
            {df('clo', 'Clôture')}
          </div>
          <h3 style={{ marginTop: 18 }}>Dates d’effet proposées par défaut</h3>
          <div className="fgrid">
            {df('effet', 'Avancements (NR, GF)')}
            {df('effetPrime', 'Primes')}
          </div>
          <p className="note">
            Les managers peuvent changer la date d’effet de chaque mesure ; ces valeurs servent de point de départ.
          </p>
          <h3 style={{ marginTop: 18 }}>Salaire national de base (SNB)</h3>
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
            {df('snbEffet', 'Date d’effet du SNB')}
          </div>
          <p className="note">
            Le taux revalorise toute la grille IEG à partir de cette date. Il entre dans la projection de la fiche
            salarié et du bilan, pas dans le coût des mesures ni dans les enveloppes. Laissez 0 % si la grille chargée
            dans le barème intègre déjà la revalorisation de l’année.
          </p>
          <h3 style={{ marginTop: 18 }}>Assiette des primes</h3>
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
          </div>
          <p className="note">
            Les taux de RVI et de PVPA se calculent sur la masse salariale RVI et la masse salariale PVPA de
            l’extraction. L’extraction étant faite avant la fin de l’année, ces masses sont projetées sur 12 mois :
            avec 10 mois couverts, elles sont multipliées par 12/10. Mettez 12 si l’extraction couvre l’année entière.
          </p>
        </section>
        <section>
          <h2>Dispositifs</h2>
          <div className="fgrid">
            {(['nr', 'pp', 'pe', 'rc', 'gl', ...(canRes() ? ['rs'] : [])] as EnvKey[]).map((k) => (
              <label className="field" htmlFor={`p-l-${k}`} key={k}>
                {LIB_LABEL[k]}
                <CommitInput
                  id={`p-l-${k}`}
                  value={c.lib[k]}
                  disabled={!ok}
                  onCommit={(v) => {
                    setCampLib(k, v);
                    notify('Libellé enregistré.', true);
                    emit();
                  }}
                />
              </label>
            ))}
          </div>
          {rvis.length > 0 && (
            <>
              <h3 style={{ marginTop: 18 }}>Taux d’enveloppe de RVI par dispositif (%)</h3>
              <div className="fgrid">
                {rvis.map((d) => (
                  <label className="field" htmlFor={`p-rvi-${d}`} key={d}>
                    {d}
                    <CommitInput
                      id={`p-rvi-${d}`}
                      inputMode="decimal"
                      value={frDec(rviTaux(d))}
                      disabled={!ok}
                      onCommit={(v) => {
                        setRviTaux(d, num(v));
                        notify('Taux enregistré.', true);
                        emit();
                      }}
                    />
                  </label>
                ))}
              </div>
              <p className="note">
                Utilisés par le tableau de bord de l’accueil : enveloppe d’un dispositif = masse des salariés concernés ×
                taux.
              </p>
            </>
          )}
          <h3 style={{ marginTop: 18 }}>Plages de GF par position M3E</h3>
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
            Un changement de GF qui sort de la plage du salarié (sa position M3E) déclenche « Changement de plage, à
            valider par RH ». Quand le nouveau GF appartient à deux plages, le manager choisit la plage visée.
          </p>
          <h3 style={{ marginTop: 18 }}>Alertes RH automatiques</h3>
          <div className="fgrid">
            <label className="field" htmlFor="p-pl">
              Repère de taux pour « {c.lib.pp} » (%)
              <CommitInput
                id="p-pl"
                inputMode="decimal"
                value={frDec(c.plafond)}
                disabled={!ok}
                onCommit={(v) => field('plafond', v)}
              />
            </label>
            <label className="field" htmlFor="p-de">
              Délai minimal entre deux avancements (années)
              <CommitInput
                id="p-de"
                inputMode="numeric"
                value={c.delai}
                disabled={!ok}
                onCommit={(v) => field('delai', v)}
              />
            </label>
          </div>
          <p className="note">
            Une alerte n’empêche jamais la transmission. La direction peut l’outrepasser avec une justification.
          </p>
        </section>
        <section>
          <h2>Règles de calcul</h2>
          <ul className="rules">
            <li>Chaque NR individuel consomme 1 unité de l’enveloppe d’avancements.</li>
            <li>Un changement de GF ajoute 2 NR et consomme 2 unités ; les NR individuels s’y ajoutent.</li>
            <li>Nouveau salaire calculé avec le barème RH.</li>
            <li>Prime : montant = fixe annuel brut de référence × taux ÷ 100, sur le fixe avant campagne.</li>
            <li>Un dépassement d’enveloppe déclenche une alerte sans bloquer la transmission.</li>
            <li>
              Chaque avancement porte une priorité, obligatoire pour transmettre. P1 compte dans la campagne ; P2 et P3
              sont indicatives pour la suite de l’année : hors enveloppe, hors bilan et hors fichier SI RH.
            </li>
            <li>Non statutaires : l’AI reconnaissance prend effet au 1er janvier, l’AI professionnalisation à la date saisie.</li>
            <li>Un passage d’échelon prévu dans l’année (date du prochain échelon) entre dans la projection du fixe.</li>
          </ul>
          <p className="note">
            Ces règles viennent du cahier des charges. Les règles d’arrondi et de proratisation restent à confirmer.
          </p>
        </section>
      </div>
    </>
  );
}
