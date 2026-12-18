import { useState } from 'react';
import { CommitInput } from '../../components/CommitInput';
import { frDec, num, plural as s } from '../../domain/format';
import { envPrime, libPrime } from '../../domain/referentiel';
import type { Profil, RegleProfil } from '../../domain/types';
import {
  addPrime,
  addProfil,
  camp,
  canProf,
  delPrime,
  delProfil,
  dispositifsRVI,
  E,
  JDD,
  moveProfil,
  profilOf,
  profils,
  refC,
  renameProfil,
  sansProfil,
  setDisp,
  setRegleProfil,
  togglePrime,
} from '../../state/model';
import { emit, notify } from '../../state/ui';

const done = (ok: boolean, msg = 'Enregistré.') => {
  notify(ok ? msg : 'Modification impossible : paramètres en lecture seule.', ok);
  emit();
};

/** Catalogue des primes : celles du fichier Paramètre et celles créées par les RH (RG-140). */
function Catalogue({ ok }: { ok: boolean }) {
  const D = refC().disp;
  const [nom, setNom] = useState('');
  const [env, setEnv] = useState<'rvi' | 'pvpa'>('rvi');
  const [taux, setTaux] = useState('');
  const [max, setMax] = useState('');
  const [rub, setRub] = useState('');
  const ajouter = () => {
    const n = nom.trim();
    if (!n) return notify('Indiquez le nom de la prime.');
    if (D[n] || n === JDD) return notify(`La prime ${n} existe déjà.`);
    if (!addPrime(n, env, num(taux) || 0, num(max) || 15, rub)) return done(false);
    setNom('');
    setTaux('');
    setMax('');
    setRub('');
    done(true, `Prime ${n} créée : cochez-la dans les profils concernés.`);
  };
  return (
    <section>
      <h2>Catalogue des primes</h2>
      <p className="lede">
        Les primes du fichier Paramètre, et celles que vous créez. Le taux réglementaire calcule l’enveloppe, le taux
        maximum bloque la saisie au-delà. Les JDD se cochent dans les profils et comptent dans l’enveloppe PVPA.
      </p>
      <div className="scroll">
        <table className="plg">
          <thead>
            <tr>
              <th>Prime</th>
              <th>Enveloppe</th>
              <th className="r">Taux réglementaire (%)</th>
              <th className="r">Taux maximum (%)</th>
              <th>Rubrique de paie</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(D).map(([d, x]) => (
              <tr key={d}>
                <td>
                  {libPrime(d)}
                  {x.rh && <span className="text-note">créée par les RH</span>}
                </td>
                <td>{envPrime(d, x) === 'pvpa' ? 'PVPA' : 'RVI'}</td>
                {(['taux', 'max'] as const).map((f) => (
                  <td className="r" key={f}>
                    <CommitInput
                      className="cell"
                      inputMode="decimal"
                      aria-label={`${libPrime(d)}, ${f === 'taux' ? 'taux réglementaire' : 'taux maximum'}`}
                      value={frDec(x[f])}
                      disabled={!ok}
                      onCommit={(v) => done(setDisp(d, f, num(v)), 'Taux enregistré.')}
                    />
                  </td>
                ))}
                <td>
                  <CommitInput
                    className="cell"
                    aria-label={`${libPrime(d)}, rubrique de paie`}
                    value={x.rub}
                    disabled={!ok}
                    onCommit={(v) => done(setDisp(d, 'rub', v), 'Rubrique enregistrée.')}
                  />
                </td>
                <td>
                  {ok && x.rh && (
                    <button className="btn quiet sm" onClick={() => done(delPrime(d), `Prime ${d} retirée.`)}>
                      Retirer
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {ok && (
        <div className="fgrid" style={{ marginTop: 14, alignItems: 'end' }}>
          <label className="field" htmlFor="np-nom">
            Nouvelle prime
            <input id="np-nom" value={nom} placeholder="Nom de la prime" onChange={(e) => setNom(e.target.value)} />
          </label>
          <label className="field" htmlFor="np-env">
            Enveloppe
            <select id="np-env" value={env} onChange={(e) => setEnv(e.target.value as 'rvi' | 'pvpa')}>
              <option value="rvi">RVI</option>
              <option value="pvpa">PVPA</option>
            </select>
          </label>
          <label className="field" htmlFor="np-taux">
            Taux réglementaire (%)
            <input id="np-taux" inputMode="decimal" value={taux} onChange={(e) => setTaux(e.target.value)} />
          </label>
          <label className="field" htmlFor="np-max">
            Taux maximum (%)
            <input id="np-max" inputMode="decimal" value={max} placeholder="15" onChange={(e) => setMax(e.target.value)} />
          </label>
          <label className="field" htmlFor="np-rub">
            Rubrique de paie
            <input id="np-rub" value={rub} onChange={(e) => setRub(e.target.value)} />
          </label>
          <button className="btn" onClick={ajouter}>
            Ajouter la prime
          </button>
        </div>
      )}
    </section>
  );
}

const STATUTS: [string, string][] = [
  ['', 'Tous'],
  ['st', 'Statutaires'],
  ['ns', 'Non statutaires'],
];
const COLLEGES: [string, string][] = [
  ['', 'Tous'],
  ['cadre', 'Cadres'],
  ['em', 'Exécution-maîtrise'],
];
const FORFAITS: [string, string][] = [
  ['', 'Indifférent'],
  ['oui', 'Au forfait jours'],
  ['non', 'Hors forfait jours'],
];

function CarteProfil({ p, i, n, ok }: { p: Profil; i: number; n: number; ok: boolean }) {
  const D = refC().disp,
    nb = E.filter((e) => profilOf(e.nni)?.id === p.id).length;
  const set = <K extends keyof RegleProfil>(k: K, v: RegleProfil[K] | undefined) =>
    done(setRegleProfil(p.id, k, v), 'Règle enregistrée.');
  const id = (x: string) => `pr-${p.id}-${x}`;
  return (
    <article className="nr-card mes-card" aria-labelledby={id('t')}>
      <header style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
        <h3 id={id('t')} style={{ margin: 0 }}>
          {i + 1}. {p.nom}
          <span className="text-note">
            {nb} salarié{s(nb)} rattaché{s(nb)}
          </span>
        </h3>
        {ok && (
          <span style={{ display: 'flex', gap: 4 }}>
            <button className="btn quiet sm" disabled={i === 0} onClick={() => done(moveProfil(p.id, -1), 'Ordre enregistré.')} aria-label={`Monter ${p.nom}`}>
              Monter
            </button>
            <button className="btn quiet sm" disabled={i === n - 1} onClick={() => done(moveProfil(p.id, 1), 'Ordre enregistré.')} aria-label={`Descendre ${p.nom}`}>
              Descendre
            </button>
            <button className="btn quiet sm" onClick={() => done(delProfil(p.id), `Profil « ${p.nom} » supprimé.`)} aria-label={`Supprimer ${p.nom}`}>
              Supprimer
            </button>
          </span>
        )}
      </header>
      <div className="fgrid">
        <label className="field" htmlFor={id('nom')}>
          Nom
          <CommitInput id={id('nom')} value={p.nom} disabled={!ok} onCommit={(v) => done(renameProfil(p.id, v), 'Profil renommé.')} />
        </label>
        <label className="field" htmlFor={id('st')}>
          Statut
          <select id={id('st')} value={p.regle.statut || ''} disabled={!ok} onChange={(e) => set('statut', (e.target.value || undefined) as RegleProfil['statut'])}>
            {STATUTS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="field" htmlFor={id('col')}>
          Collège
          <select id={id('col')} value={p.regle.college || ''} disabled={!ok} onChange={(e) => set('college', (e.target.value || undefined) as RegleProfil['college'])}>
            {COLLEGES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="field" htmlFor={id('fj')}>
          Forfait jours
          <select
            id={id('fj')}
            value={p.regle.fj == null ? '' : p.regle.fj ? 'oui' : 'non'}
            disabled={!ok}
            onChange={(e) => set('fj', e.target.value ? e.target.value === 'oui' : undefined)}
          >
            {FORFAITS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="field" htmlFor={id('rv')}>
          Dispositif de RVI de l’extraction
          <select id={id('rv')} value={p.regle.rvid || ''} disabled={!ok} onChange={(e) => set('rvid', e.target.value || undefined)}>
            <option value="">Indifférent</option>
            {dispositifsRVI().map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="prof-primes">
        <legend>Primes auxquelles ce profil donne droit</legend>
        {[...Object.keys(D), JDD].map((d) => (
          <label key={d} className="chk">
            <input type="checkbox" checked={p.primes.includes(d)} disabled={!ok} onChange={(e) => done(togglePrime(p.id, d, e.target.checked), 'Primes du profil enregistrées.')} />
            {d === JDD ? 'JDD' : libPrime(d)}
          </label>
        ))}
      </fieldset>
    </article>
  );
}

/** Paramètres › Primes et profils (spec 004). */
export function Profils() {
  const ok = canProf(),
    l = profils(),
    sans = sansProfil();
  const [nom, setNom] = useState('');
  return (
    <div className="adm one">
      {!ok && camp().statut === 'cloturee' && (
        <p className="callout" role="status">
          Campagne clôturée : les primes et les profils sont en lecture seule.
        </p>
      )}
      <Catalogue ok={ok} />
      <section>
        <h2>Profils de salariés</h2>
        <p className="lede">
          Chaque salarié prend le premier profil, dans cet ordre, dont la règle lui correspond (un critère « Tous » ou
          « Indifférent » ne filtre pas). Vous pouvez aussi choisir le profil d’un salarié depuis sa fiche ; ce choix est
          gardé au réimport. Le manager ne peut proposer que les primes cochées dans le profil.
        </p>
        <p className={sans.length ? 'callout' : 'text-note'} role="status">
          {sans.length
            ? `${sans.length} salarié${s(sans.length)} sans profil : aucune prime ne peut leur être proposée.`
            : 'Tous les salariés ont un profil.'}
        </p>
        {l.map((p, i) => (
          <CarteProfil key={p.id} p={p} i={i} n={l.length} ok={ok} />
        ))}
        {ok && (
          <div className="bar" style={{ alignItems: 'end' }}>
            <label className="field" htmlFor="np-prof">
              Nouveau profil
              <input id="np-prof" value={nom} placeholder="Ex. Cadre au forfait jours" onChange={(e) => setNom(e.target.value)} />
            </label>
            <button
              className="btn"
              onClick={() => {
                if (!nom.trim()) return notify('Indiquez le nom du profil.');
                done(!!addProfil(nom), `Profil « ${nom.trim()} » créé : définissez sa règle et ses primes.`);
                setNom('');
              }}
            >
              Créer le profil
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
