import { useState } from 'react';
import { fD, num } from '../../domain/format';
import { camp, canAdm, createCamp, S, setCampStatus, STATUTS, switchCamp } from '../../state/model';
import { emit, notify, openModal, ui } from '../../state/ui';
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
        const msg = createCamp(
          {
            nom: f.nom.trim(),
            an: num(f.an.trim()),
            ouv: f.ouv,
            trans: f.trans,
            arb: f.arb,
            clo: f.clo,
            copy: f.copy,
          },
          notify,
        );
        if (msg) {
          setErr(msg);
          return;
        }
        ui.AT = 'param';
        emit();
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
          Arbitrage final
          <input id="nc-arb" type="date" value={f.arb} onChange={upd('arb')} />
        </label>
        <label className="field" htmlFor="nc-clo">
          Clôture
          <input id="nc-clo" type="date" value={f.clo} onChange={upd('clo')} />
        </label>
      </div>
      <label className="chk" htmlFor="nc-copy">
        <input id="nc-copy" type="checkbox" checked={f.copy} onChange={upd('copy')} />
        Reprendre les libellés, règles et enveloppes de {camp().nom}
      </label>
      <div className="err" role="alert">
        {err}
      </div>
      <button className="btn pri">Créer la campagne</button>
      <p className="note">
        La campagne démarre en préparation : les managers ne la voient qu’en lecture tant que vous n’avez pas ouvert la
        saisie.
      </p>
    </form>
  );
}

export function Campagnes() {
  const cnt = (id: string) => Object.keys(id === S.cur ? S.m : S.store[id] || {}).length;
  const nx = Math.max(...S.camps.map((c) => c.annee)) + 1;
  return (
    <>
      <section>
        <h2>Campagnes</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Campagne</th>
                <th>Saisie</th>
                <th>Arbitrage final</th>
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
