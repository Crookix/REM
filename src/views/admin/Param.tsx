import { CommitInput } from '../../components/CommitInput';
import { Icon } from '../../components/Icon';
import { frDec, num } from '../../domain/format';
import type { Campaign, EnvKey } from '../../domain/types';
import { camp, canAdm, setCampField, setCampLib } from '../../state/model';
import { emit, notify } from '../../state/ui';

const LIB_LABEL: Record<EnvKey, string> = {
  nr: 'Enveloppe d’avancements',
  pp: 'Premier type de prime',
  pe: 'Second type de prime',
  rc: 'Enveloppe de reconnaissance (non statutaires)',
  gl: 'Enveloppe globale (NR + non statutaires)',
};

export function Param() {
  const c = camp(),
    ok = canAdm() && c.statut !== 'cloturee';
  const order = c.ouv < c.trans && c.trans < c.arb && c.arb <= c.clo;
  const field = (f: keyof Campaign, v: string) => {
    setCampField(f, v, num);
    notify('Paramètre enregistré.', true);
    emit();
  };
  const df = (f: 'ouv' | 'trans' | 'arb' | 'clo' | 'effet' | 'effetPrime', l: string) => (
    <label className="field" htmlFor={`p-${f}`}>
      {l}
      <input id={`p-${f}`} type="date" value={c[f]} disabled={!ok} onChange={(e) => field(f, e.target.value)} />
    </label>
  );
  return (
    <>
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
        </section>
        <section>
          <h2>Dispositifs</h2>
          <div className="fgrid">
            {(['nr', 'pp', 'pe', 'rc', 'gl'] as EnvKey[]).map((k) => (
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
          </ul>
          <p className="note">
            Ces règles viennent du cahier des charges. Les règles d’arrondi et de proratisation restent à confirmer.
          </p>
        </section>
      </div>
    </>
  );
}
