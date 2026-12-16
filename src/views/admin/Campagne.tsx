import { useState } from 'react';
import { today } from '../../domain/calendar';
import { fD, num } from '../../domain/format';
import { CommitInput } from '../../components/CommitInput';
import { Icon } from '../../components/Icon';
import type { Campaign } from '../../domain/types';
import {
  addJalon,
  camp,
  campCount,
  campDatePhase,
  canAdm,
  checkCampDate,
  checkNewCamp,
  createCamp,
  deleteCamp,
  phase,
  PHASE_LIB,
  type CampDate,
  type NewCampInput,
  type Phase,
  jalons,
  removeJalon,
  S,
  setCampField,
  setCampStatus,
  setJalon,
  STATUTS,
  switchCamp,
} from '../../state/model';
import { emit, notify, openModal } from '../../state/ui';
import { openCamp } from '../Admin';

function NewCampForm() {
  const nx = Math.max(...S.camps.map((c) => c.annee)) + 1;
  const [f, setF] = useState({
    nom: `Campagne ${nx}`,
    an: String(nx),
    ouv: `${nx - 1}-12-01`,
    trans: `${nx}-01-21`,
    arb: `${nx}-02-11`,
    clo: `${nx}-03-31`,
    copy: true,
  });
  const [err, setErr] = useState('');
  const upd = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const x: NewCampInput = {
          nom: f.nom.trim(),
          an: num(f.an.trim()),
          ouv: f.ouv,
          trans: f.trans,
          arb: f.arb,
          clo: f.clo,
          copy: f.copy,
        };
        const msg = checkNewCamp(x);
        setErr(msg || '');
        if (msg) return;
        const nom = x.nom || 'Campagne ' + Math.round(x.an);
        openModal({
          title: `Créer ${nom} ?`,
          text:
            `Année d’effet ${Math.round(x.an)}. Saisie du ${fD(x.ouv)} au ${fD(x.trans)}, validation finale le ${fD(x.arb)}, clôture le ${fD(x.clo)}. ` +
            (x.copy
              ? `Paramétrage des mesures et enveloppes repris de ${camp().nom}. `
              : 'Paramétrage des mesures par défaut, sans enveloppes. ') +
            'Elle restera en préparation : les managers ne la verront pas avant l’ouverture de la saisie.',
          noInput: true,
          ok: 'Créer la campagne',
          onOk: () => {
            const m = createCamp(x, notify);
            if (m) setErr(m);
            emit();
          },
        });
      }}
    >
      <div className="fgrid">
        <label className="field" htmlFor="nc-nom">
          Nom
          <input id="nc-nom" value={f.nom} onChange={upd('nom')} />
        </label>
        <label className="field" htmlFor="nc-an">
          Année d’effet des mesures
          <input id="nc-an" inputMode="numeric" value={f.an} onChange={upd('an')} />
        </label>
        <label className="field" htmlFor="nc-ouv">
          Ouverture de la saisie
          <input id="nc-ouv" type="date" value={f.ouv} onChange={upd('ouv')} />
        </label>
        <label className="field" htmlFor="nc-trans">
          Limite de transmission
          <input id="nc-trans" type="date" value={f.trans} onChange={upd('trans')} />
        </label>
        <label className="field" htmlFor="nc-arb">
          Validation finale
          <input id="nc-arb" type="date" value={f.arb} onChange={upd('arb')} />
        </label>
        <label className="field" htmlFor="nc-clo">
          Clôture
          <input id="nc-clo" type="date" value={f.clo} onChange={upd('clo')} />
        </label>
      </div>
      <label className="chk" htmlFor="nc-copy">
        <input id="nc-copy" type="checkbox" checked={f.copy} onChange={upd('copy')} />
        Reprendre le paramétrage des mesures et les enveloppes de {camp().nom}
      </label>
      <div className="err" role="alert">
        {err}
      </div>
      <button className="btn pri">Créer la campagne</button>
    </form>
  );
}

function Liste() {
  const cnt = campCount;
  const nx = Math.max(...S.camps.map((c) => c.annee)) + 1;
  return (
    <>
      <section className="sec">
        <h2>Toutes les campagnes</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Campagne</th>
                <th>Saisie</th>
                <th>Validation finale</th>
                <th>Statut</th>
                <th className="r">Mesures</th>
                <th className="r">Actions</th>
              </tr>
            </thead>
            <tbody>
              {S.camps
                .slice()
                .sort((a, b) => b.annee - a.annee)
                .map((x) => (
                  <tr key={x.id}>
                    <td>
                      <b>{x.nom}</b>
                      {x.id === S.cur && <span className="sub">Affichée actuellement</span>}
                    </td>
                    <td className="num">
                      {fD(x.ouv)} au {fD(x.trans)}
                    </td>
                    <td className="num">{fD(x.arb)}</td>
                    <td>
                      <span className={'pill ' + (x.statut === 'ouverte' ? 'tr' : x.statut === 'cloturee' ? 'va' : '')}>
                        {STATUTS[x.statut]}
                      </span>
                    </td>
                    <td className="r num">{cnt(x.id)}</td>
                    <td>
                      <div className="acts">
                        {x.id !== S.cur && (
                          <button
                            className="btn sm"
                            onClick={() => {
                              switchCamp(x.id);
                              notify(`Vous consultez ${camp().nom}.`);
                            }}
                          >
                            Afficher
                          </button>
                        )}
                        {canAdm() && x.statut === 'preparation' && (
                          <button
                            className="btn sm pri"
                            onClick={() => {
                              openCamp(x.id);
                              emit();
                            }}
                          >
                            Ouvrir la saisie
                          </button>
                        )}
                        {canAdm() && x.statut === 'preparation' && S.camps.length > 1 && (
                          <button
                            className="btn sm"
                            aria-label={`Supprimer ${x.nom}`}
                            onClick={() => {
                              const n = cnt(x.id);
                              openModal({
                                title: `Supprimer ${x.nom} ?`,
                                text:
                                  'Son calendrier et son paramétrage seront supprimés.' +
                                  (n ? ` Ses ${n} mesure${n > 1 ? 's' : ''} aussi.` : '') +
                                  (x.id === S.cur ? ' Vous reviendrez à la campagne la plus récente.' : ''),
                                noInput: true,
                                ok: 'Supprimer la campagne',
                                onOk: () => {
                                  deleteCamp(x.id, notify);
                                },
                              });
                            }}
                          >
                            Supprimer
                          </button>
                        )}
                        {canAdm() && x.statut === 'ouverte' && (
                          <button
                            className="btn sm"
                            onClick={() =>
                              openModal({
                                title: `Clôturer ${x.nom} ?`,
                                text: 'Plus aucune mesure ne pourra être saisie ni modifiée. Les données restent consultables et exportables.',
                                noInput: true,
                                ok: 'Clôturer la campagne',
                                onOk: () => {
                                  setCampStatus(x.id, 'cloturee');
                                  notify(`${x.nom} clôturée.`, true);
                                },
                              })
                            }
                          >
                            Clôturer
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
      {canAdm() && (
        <section className="sec">
          <h2>Créer une campagne</h2>
          <NewCampForm key={nx} />
        </section>
      )}
    </>
  );
}

/** Ce qui change tout de suite pour les utilisateurs quand la campagne ouverte change d'étape. */
function effet(ph: Phase): string {
  const avant = phase();
  if (ph === 'saisie') return 'la saisie rouvre tout de suite pour tous les managers.';
  if (ph === 'validation')
    return avant === 'saisie'
      ? 'la saisie se termine tout de suite pour tous les managers.'
      : 'la validation des dossiers reprend tout de suite.';
  return 'la validation des dossiers se termine tout de suite : la campagne passe aux annonces.';
}

/** Calendrier de la campagne affichée : les quatre dates de pilotage, puis les dates ajoutées par les RH. */
function Calendrier() {
  const c = camp(),
    ok = canAdm() && c.statut !== 'cloturee';
  const [lib, setLib] = useState('');
  const [date, setDate] = useState('');
  const [dErr, setDErr] = useState('');
  const order = c.ouv < c.trans && c.trans < c.arb && c.arb <= c.clo;
  const field = (f: keyof Campaign, v: string) => {
    setCampField(f, v, num);
    notify('Enregistré.', true);
    emit();
  };
  const commitDate = (f: CampDate, v: string) => {
    if (!v) return;
    const err = checkCampDate(f, v);
    setDErr(err || '');
    if (err) return;
    const ph = campDatePhase(f, v);
    if (!ph) return field(f, v);
    openModal({
      title: `Passer la campagne ${PHASE_LIB[ph]} ?`,
      text: `${v < today() ? `Le ${fD(v)} est déjà passé` : `Avec le ${fD(v)}`} : ${effet(ph)}`,
      noInput: true,
      ok: 'Enregistrer quand même',
      onOk: () => field(f, v),
    });
  };
  const df = (f: CampDate, l: string) => (
    <tr>
      <td>
        <b>{l}</b>
      </td>
      <td>
        <CommitInput
          className="cell d"
          type="date"
          aria-label={l}
          value={c[f]}
          disabled={!ok}
          onCommit={(v) => commitDate(f, v)}
        />
      </td>
      <td />
    </tr>
  );
  return (
    <section>
      <h2>{c.nom}</h2>
      <div className="fgrid">
        <label className="field" htmlFor="p-nom">
          Nom de la campagne
          <CommitInput id="p-nom" value={c.nom} disabled={!ok} onCommit={(v) => field('nom', v)} />
        </label>
        <div className="field">
          Statut
          <span>
            <span className={'pill ' + (c.statut === 'ouverte' ? 'tr' : c.statut === 'cloturee' ? 'va' : '')}>
              {STATUTS[c.statut]}
            </span>
          </span>
        </div>
      </div>
      <h3 style={{ marginTop: 18 }}>Calendrier</h3>
      {!order && (
        <div className="callout">
          <Icon n="alert" s={18} />
          <div>Les dates ne se suivent pas : l’ouverture précède la transmission, puis la validation finale et la clôture.</div>
        </div>
      )}
      <div className="scroll">
        <table className="rg-t">
          <thead>
            <tr>
              <th>Étape</th>
              <th>Date</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {df('ouv', 'Ouverture de la saisie')}
            {df('trans', 'Limite de transmission')}
            {df('arb', 'Validation finale')}
            {df('clo', 'Clôture')}
            {jalons().map((j) => (
              <tr key={j.id}>
                <td>
                  <CommitInput
                    className="cell"
                    aria-label="Nom de la date"
                    value={j.lib}
                    disabled={!ok}
                    onCommit={(v) => {
                      setJalon(j.id, { lib: v });
                      emit();
                    }}
                  />
                </td>
                <td>
                  <input
                    className="cell d"
                    type="date"
                    aria-label={j.lib}
                    value={j.date}
                    disabled={!ok}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      setJalon(j.id, { date: e.target.value });
                      emit();
                    }}
                  />
                </td>
                <td>
                  {ok && (
                    <button
                      className="btn sm"
                      onClick={() => {
                        removeJalon(j.id);
                        notify('Date retirée.', true);
                        emit();
                      }}
                    >
                      Retirer
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="err" role="alert">
        {dErr}
      </div>
      {ok && (
        <form
          className="bar"
          style={{ alignItems: 'flex-end', marginTop: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (addJalon(lib, date, notify)) {
              setLib('');
              setDate('');
            }
            emit();
          }}
        >
          <label className="field" htmlFor="j-lib" style={{ flex: '1 1 220px' }}>
            Ajouter une date
            <input
              id="j-lib"
              placeholder="Réunion CODIR, annonces aux salariés…"
              value={lib}
              onChange={(e) => setLib(e.target.value)}
            />
          </label>
          <label className="field" htmlFor="j-date">
            Le
            <input id="j-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <button className="btn" disabled={!lib.trim() || !date}>
            Ajouter
          </button>
        </form>
      )}
    </section>
  );
}

export function Campagne() {
  return (
    <div className="adm one">
      <Calendrier key={camp().id} />
      <Liste />
    </div>
  );
}
