import { CommitInput } from '../../components/CommitInput';
import { frDec, num } from '../../domain/format';
import type { MType } from '../../domain/types';
import {
  camp,
  canAdm,
  canRes,
  DATE_MODES,
  dateMode,
  E,
  ENVS,
  forfait,
  modePatch,
  REGLE_KEYS,
  regleDate,
  regleOf,
  resetRegles,
  RVI_TAUX,
  rviTaux,
  setRegle,
  setRviTaux,
  TYPES,
  type DateMode,
} from '../../state/model';
import { emit, notify, ui } from '../../state/ui';

/** Les mesures par famille, avec à qui elles s'adressent. */
const FAMILLES: { titre: string; qui: string; keys: string[] }[] = [
  {
    titre: 'Avancements des statutaires',
    qui: 'NR individuels et changements de GF, pris sur l’enveloppe NR de l’équipe.',
    keys: ['NR avt choix', 'NR mobilité', 'GF ADP', 'GF mobilité'],
  },
  {
    titre: 'Augmentations des non statutaires',
    qui: 'Augmentations individuelles, prises sur l’enveloppe de reconnaissance.',
    keys: ['AI Reconnaissance', 'AI Professionnalisation'],
  },
  { titre: 'Primes', qui: 'Saisies en % ou en €, pour tous les salariés.', keys: ['pp', 'pe'] },
  { titre: 'JDD', qui: 'Jours à verser, hors enveloppe.', keys: ['jd'] },
  { titre: 'Réserve de la direction', qui: 'Attribuée par les RH et la Directrice seulement.', keys: ['rs'] },
];
const fixe = (m: DateMode) => m === 'defaut' || m === 'defautMois' || m === 'imposee';

function Carte({ k, ok }: { k: string; ok: boolean }) {
  const c = camp(),
    def = REGLE_KEYS.find((x) => x.k === k)!,
    t: MType = def.t,
    r = regleOf(k),
    mode = dateMode(r),
    e = TYPES[t].env;
  const set = (p: Parameters<typeof setRegle>[1]) => {
    setRegle(k, p, notify);
    emit();
  };
  const rvis = t === 'pp' ? [...new Set([...Object.keys(RVI_TAUX), ...E.map((x) => x.rvid || '').filter(Boolean)])].sort() : [];
  return (
    <article className="nr-card mes-card" aria-labelledby={`m-${k}`}>
      <header>
        <h3 id={`m-${k}`}>{def.l}</h3>
      </header>
      <div className="fgrid">
        <label className="field" htmlFor={`m-${k}-mode`}>
          Date d’effet
          <select
            id={`m-${k}-mode`}
            value={mode}
            disabled={!ok}
            onChange={(ev) => set(modePatch(ev.target.value as DateMode))}
          >
            {DATE_MODES.map((d) => (
              <option key={d.v} value={d.v}>
                {d.l}
              </option>
            ))}
          </select>
        </label>
        {fixe(mode) && (
          <label className="field" htmlFor={`m-${k}-jour`}>
            {mode === 'imposee' ? 'Date imposée' : 'Date proposée'}
            <input
              id={`m-${k}-jour`}
              type="date"
              value={regleDate(k)}
              min={`${c.annee}-01-01`}
              max={`${c.annee}-12-31`}
              disabled={!ok}
              onChange={(ev) => ev.target.value && set({ jour: ev.target.value.slice(5) })}
            />
          </label>
        )}
      </div>
      <p className="note mt0">
        {
          {
            defaut: 'Le manager peut changer la date.',
            defautMois: 'Le manager peut changer de mois ; la date reste un 1er du mois.',
            imposee: 'Le manager ne peut pas la changer.',
            saisieMois: 'Pas de date par défaut : le manager choisit un mois, sinon la mesure ne peut pas être transmise.',
            saisie: 'Pas de date par défaut : le manager la saisit, sinon la mesure ne peut pas être transmise.',
          }[mode]
        }
      </p>
      {e && (
        <label className="chk">
          <input type="checkbox" checked={r.env} disabled={!ok} onChange={(ev) => set({ env: ev.target.checked })} />
          Compte dans l’enveloppe « {ENVS[e].lib} »
        </label>
      )}
      {t === 'jd' && (
        <label className="field" htmlFor="m-jdd" style={{ marginTop: 12 }}>
          Qui peut recevoir des JDD
          <select
            id="m-jdd"
            value={r.jdd || 'hf'}
            disabled={!ok}
            onChange={(ev) => set({ jdd: ev.target.value as 'hf' | 'tous' })}
          >
            <option value="hf">Les salariés hors forfait jours ({E.filter((x) => !forfait(x.nni)).length})</option>
            <option value="tous">Tous les salariés</option>
          </select>
        </label>
      )}
      {t === 'jd' && (
        <p className="note">
          Pour un salarié en particulier, posez une exception « Éligibilité aux JDD ». La valeur d’un JDD se règle dans
          Référentiels.
        </p>
      )}
      {t === 'gf' && (
        <p className="note">Un changement de GF qui fait changer de plage est à valider par les RH (plages dans Référentiels).</p>
      )}
      {rvis.length > 0 && (
        <>
          <h4 style={{ margin: '16px 0 6px' }}>Taux par défaut par dispositif de RVI (%)</h4>
          <div className="fgrid rvi-grid">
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
            Enveloppe de RVI d’un dispositif = masse RVI des salariés concernés × taux. Elle s’affiche dans le tableau de
            bord de l’accueil.
          </p>
        </>
      )}
    </article>
  );
}

/** Paramètres > Mesures salariales : une fiche par mesure, tout ce qui la concerne au même endroit. */
export function Mesures() {
  const c = camp(),
    ok = canAdm() && c.statut !== 'cloturee';
  return (
    <div className="adm one">
      {FAMILLES.filter((f) => !f.keys.includes('rs') || canRes()).map((f) => (
        <section key={f.titre}>
          <h2 style={{ marginBottom: 4 }}>{f.titre}</h2>
          <p className="note mt0">{f.qui}</p>
          <div className="mes-grid">
            {f.keys.map((k) => (
              <Carte key={k} k={k} ok={ok} />
            ))}
          </div>
        </section>
      ))}
      <p className="note">
        Ces réglages valent pour tous les salariés de {c.nom}. Pour un salarié en particulier, passez par{' '}
        <button
          className="lnk"
          onClick={() => {
            ui.AT = 'exceptions';
            emit();
          }}
        >
          Exceptions salariés
        </button>
        . Une date imposée ou un 1er du mois s’applique aussi aux mesures déjà proposées et non validées.
      </p>
      {ok && Object.keys(c.regles || {}).length > 0 && (
        <div>
          <button
            className="btn sm"
            onClick={() => {
              resetRegles(notify);
              emit();
            }}
          >
            Rétablir les réglages par défaut
          </button>
        </div>
      )}
    </div>
  );
}
