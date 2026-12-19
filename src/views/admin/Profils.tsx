import { useState } from 'react';
import { CommitInput } from '../../components/CommitInput';
import { frDec, num, plural as s } from '../../domain/format';
import { envPrime, libPrime } from '../../domain/referentiel';
import type { Employee, Profil, RegleProfil } from '../../domain/types';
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
  profilCorrige,
  profilOf,
  profils,
  refC,
  renameProfil,
  S,
  SANS_RVI,
  sansProfil,
  setDisp,
  setProfilEmp,
  setRegleProfil,
  TEAM,
  togglePrime,
} from '../../state/model';
import { emit, notify, openFiche } from '../../state/ui';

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
const AUTONOMIES: [string, string][] = [
  ['', 'Indifférente'],
  ['pvpa', 'PVPA'],
  ['jdd', 'JDD'],
  ['aucune', 'Aucune'],
];
const FORFAITS: [string, string][] = [
  ['', 'Indifférent'],
  ['oui', 'Au forfait jours'],
  ['non', 'Hors forfait jours'],
];

/** Valeur du rattachement d'un salarié : '' selon la règle, l'id du profil choisi par les RH, ou 'aucun'. */
const rattache = (n: string) => (profilCorrige(n) ? S.profEmp![n] || 'aucun' : '');
/** Applique un rattachement à des salariés (RG-142). */
const reaffecter = (nnis: string[], v: string) =>
  done(
    setProfilEmp(nnis, v === '' ? null : v === 'aucun' ? '' : v),
    nnis.length > 1 ? `${nnis.length} salariés réaffectés.` : 'Profil enregistré.',
  );

function OptionsProfil() {
  return (
    <>
      <option value="">Selon la règle</option>
      {profils().map((x) => (
        <option key={x.id} value={x.id}>
          {x.nom}
        </option>
      ))}
      <option value="aucun">Aucun profil</option>
    </>
  );
}

/** Salariés d'un profil (ou sans profil) : consultation, et réaffectation un par un ou par lot (RH). */
export function SalariesProfil({ es, k, ok }: { es: Employee[]; k: string; ok: boolean }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const [cible, setCible] = useState('');
  const t = q.trim().toLowerCase(),
    l = (t ? es.filter((e) => e.nom.toLowerCase().includes(t) || e.nni.toLowerCase().includes(t)) : es)
      .slice()
      .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
    cochés = sel.filter((n) => es.some((e) => e.nni === n)),
    tous = l.length > 0 && l.every((e) => cochés.includes(e.nni));
  const id = (x: string) => `sp-${k}-${x}`;
  return (
    <div className="prof-sal">
      <div className="prof-bar">
        <label className="field" htmlFor={id('q')}>
          Rechercher
          <input id={id('q')} type="search" value={q} placeholder="Nom ou NNI" onChange={(e) => setQ(e.target.value)} />
        </label>
        {ok && (
          <>
            <label className="field" htmlFor={id('cible')}>
              Réaffecter la sélection à
              <select id={id('cible')} value={cible} onChange={(e) => setCible(e.target.value)}>
                <OptionsProfil />
              </select>
            </label>
            <button
              className="btn"
              disabled={!cochés.length}
              onClick={() => {
                reaffecter(cochés, cible);
                setSel([]);
              }}
            >
              Réaffecter {cochés.length ? `(${cochés.length})` : ''}
            </button>
          </>
        )}
        <span className="count">
          {l.length} sur {es.length}
        </span>
      </div>
      <div className="scroll" style={{ maxHeight: 420, overflowY: 'auto' }}>
        <table>
          <thead>
            <tr>
              {ok && (
                <th>
                  <input
                    type="checkbox"
                    aria-label="Tout sélectionner"
                    checked={tous}
                    onChange={(e) =>
                      setSel(e.target.checked ? [...new Set([...cochés, ...l.map((x) => x.nni)])] : cochés.filter((n) => !l.some((x) => x.nni === n)))
                    }
                  />
                </th>
              )}
              <th>Salarié</th>
              <th>Équipe</th>
              <th>Profil</th>
            </tr>
          </thead>
          <tbody>
            {l.length ? (
              l.map((e) => (
                <tr key={e.nni}>
                  {ok && (
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Sélectionner ${e.nom}`}
                        checked={cochés.includes(e.nni)}
                        onChange={(ev) => setSel(ev.target.checked ? [...cochés, e.nni] : cochés.filter((n) => n !== e.nni))}
                      />
                    </td>
                  )}
                  <td>
                    <button className="nm" onClick={() => openFiche(e.nni)}>
                      {e.nom}
                    </button>
                    <span className="text-note">{e.nni}</span>
                  </td>
                  <td>{TEAM[e.team]?.nom || '–'}</td>
                  <td>
                    {ok ? (
                      <select className="osel" aria-label={`Profil de ${e.nom}`} value={rattache(e.nni)} onChange={(ev) => reaffecter([e.nni], ev.target.value)}>
                        <OptionsProfil />
                      </select>
                    ) : (
                      profilOf(e.nni)?.nom || 'Aucun profil'
                    )}
                    {profilCorrige(e.nni) && <span className="text-note">choisi par les RH</span>}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={ok ? 4 : 3}>
                  <div className="empty">
                    <b>Aucun salarié ne correspond.</b>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CarteProfil({ p, i, n, ok }: { p: Profil; i: number; n: number; ok: boolean }) {
  const D = refC().disp,
    es = E.filter((e) => profilOf(e.nni)?.id === p.id),
    nb = es.length;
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
            {p.data && ' · créé d’après les codes DATA'}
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
            <option value={SANS_RVI}>Sans RVI</option>
          </select>
        </label>
        <label className="field" htmlFor={id('au')}>
          Autonomie du code DATA
          <select id={id('au')} value={p.regle.autonomie || ''} disabled={!ok} onChange={(e) => set('autonomie', (e.target.value || undefined) as RegleProfil['autonomie'])}>
            {AUTONOMIES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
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
      {nb > 0 && (
        <details className="prof-details">
          <summary>
            Voir les {nb} salarié{s(nb)} du profil
          </summary>
          <SalariesProfil es={es} k={p.id} ok={ok} />
        </details>
      )}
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
          « Indifférent » ne filtre pas). Vous pouvez réaffecter un salarié depuis la liste du profil ou depuis sa fiche ; ce choix est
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
        {sans.length > 0 && (
          <article className="nr-card mes-card" aria-labelledby="pr-sans-t">
            <h3 id="pr-sans-t" style={{ margin: 0 }}>
              Sans profil
              <span className="text-note">
                {sans.length} salarié{s(sans.length)}
              </span>
            </h3>
            <SalariesProfil es={sans} k="sans" ok={ok} />
          </article>
        )}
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
