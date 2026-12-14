import { useState } from 'react';
import type { ExcKind } from '../../domain/types';
import { addExcs, E, EMP, EXC_LIB, EXC_POSABLES, excOf, excs, excVal, grps, gOf, jddOk, removeExc, S, TEAM, TEAMS, user } from '../../state/model';
import { emit, notify, openFiche } from '../../state/ui';

const sansAccent = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Ajout d'une exception : on filtre les salariés comme dans la saisie, on coche, puis on pose l'exception. */
function Ajout() {
  const [f, setF] = useState({ q: '', grp: '', team: '', gf: '' });
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [k, setK] = useState<ExcKind>('jdd');
  const [v, setV] = useState('oui');
  const [perm, setPerm] = useState(false);
  const [motif, setMotif] = useState('');
  const q = sansAccent(f.q.trim());
  const teams = TEAMS.filter((t) => !f.grp || gOf(t.id) === f.grp).sort((a, b) => a.nom.localeCompare(b.nom));
  const gfs = [...new Set(E.map((e) => (e.ns ? 'NS' : String(e.gf))))].sort((a, b) => (a === 'NS' ? 1 : b === 'NS' ? -1 : +a - +b));
  const list = E.filter(
    (e) =>
      (!f.grp || gOf(e.team) === f.grp) &&
      (!f.team || e.team === f.team) &&
      (!f.gf || (f.gf === 'NS' ? e.ns : !e.ns && String(e.gf) === f.gf)) &&
      (!q || sansAccent(e.nom + ' ' + e.nni).includes(q)),
  ).sort((a, b) => a.nom.localeCompare(b.nom));
  const upd = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const toggle = (n: string) => {
    const s = new Set(sel);
    if (s.has(n)) s.delete(n);
    else s.add(n);
    setSel(s);
  };
  const allOn = list.length > 0 && list.every((e) => sel.has(e.nni));
  const pose = () => {
    const { n, refus } = addExcs([...sel], { k, v: k === 'jdd' ? v === 'oui' : undefined, motif, perm });
    notify(
      `${n ? `${n} exception${n > 1 ? 's' : ''} posée${n > 1 ? 's' : ''}.` : 'Aucune exception posée.'}${refus.length ? ' ' + refus.join(' ') : ''}`,
      n > 0,
    );
    if (n) {
      setSel(new Set());
      setMotif('');
    }
    emit();
  };
  const etat = (nni: string) =>
    excOf(nni, 'exclu') ? 'Exclu de la campagne' : jddOk(nni) ? 'JDD possibles' : 'Pas de JDD';
  return (
    <section>
      <h2>Ajouter une exception</h2>
      <h3 style={{ marginTop: 6 }}>1. Choisir les salariés</h3>
      <div className="bar" role="search" aria-label="Filtrer les salariés" style={{ alignItems: 'flex-end' }}>
        <label className="field" htmlFor="xa-q">
          Rechercher
          <input id="xa-q" type="search" placeholder="Nom ou NNI" value={f.q} onChange={(e) => upd({ q: e.target.value })} />
        </label>
        <label className="field" htmlFor="xa-g">
          Direction
          <select id="xa-g" value={f.grp} onChange={(e) => upd({ grp: e.target.value, team: '' })}>
            <option value="">Toutes</option>
            {grps().map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <label className="field" htmlFor="xa-t">
          Équipe
          <select id="xa-t" value={f.team} onChange={(e) => upd({ team: e.target.value })}>
            <option value="">Toutes</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nom}
              </option>
            ))}
          </select>
        </label>
        <label className="field" htmlFor="xa-gf">
          GF
          <select id="xa-gf" value={f.gf} onChange={(e) => upd({ gf: e.target.value })}>
            <option value="">Tous</option>
            {gfs.map((g) => (
              <option key={g} value={g}>
                {g === 'NS' ? 'Non statutaires' : g}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="scroll exc-pick">
        <table>
          <thead>
            <tr>
              <th className="ck">
                <input
                  type="checkbox"
                  aria-label="Cocher tous les salariés affichés"
                  checked={allOn}
                  onChange={() => {
                    const s = new Set(sel);
                    list.forEach((e) => (allOn ? s.delete(e.nni) : s.add(e.nni)));
                    setSel(s);
                  }}
                />
              </th>
              <th>Salarié</th>
              <th>Équipe</th>
              <th>GF</th>
              <th>Aujourd’hui</th>
            </tr>
          </thead>
          <tbody>
            {list.map((e) => (
              <tr key={e.nni} className={sel.has(e.nni) ? 'on' : ''}>
                <td className="ck">
                  <input
                    type="checkbox"
                    id={`xa-${e.nni}`}
                    checked={sel.has(e.nni)}
                    onChange={() => toggle(e.nni)}
                  />
                </td>
                <td>
                  <label htmlFor={`xa-${e.nni}`}>
                    <b>{e.nom}</b> <span className="mut">{e.nni}</span>
                  </label>
                </td>
                <td>{TEAM[e.team]?.nom}</td>
                <td>{e.ns ? 'NS' : e.gf}</td>
                <td className="mut">{etat(e.nni)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="count" aria-live="polite">
        {list.length} salarié{list.length > 1 ? 's' : ''} affiché{list.length > 1 ? 's' : ''}, {sel.size} coché
        {sel.size > 1 ? 's' : ''}
        {sel.size > 0 && (
          <>
            {' · '}
            <button className="linkbtn" onClick={() => setSel(new Set())}>
              Tout décocher
            </button>
          </>
        )}
      </p>
      <h3 style={{ marginTop: 18 }}>2. Décrire l’exception</h3>
      <div className="bar" style={{ alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <label className="field" htmlFor="xa-k">
          Exception
          <select id="xa-k" value={k} onChange={(e) => setK(e.target.value as ExcKind)}>
            {EXC_POSABLES.map((x) => (
              <option key={x} value={x}>
                {EXC_LIB[x]}
              </option>
            ))}
          </select>
        </label>
        {k === 'jdd' && (
          <label className="field" htmlFor="xa-v">
            JDD
            <select id="xa-v" value={v} onChange={(e) => setV(e.target.value)}>
              <option value="oui">Éligible aux JDD</option>
              <option value="non">Non éligible aux JDD</option>
            </select>
          </label>
        )}
        <label className="field" htmlFor="xa-d">
          Durée
          <select id="xa-d" value={perm ? 'p' : 'c'} onChange={(e) => setPerm(e.target.value === 'p')}>
            <option value="c">Cette campagne seulement</option>
            <option value="p">Permanente, jusqu’à son retrait</option>
          </select>
        </label>
        <label className="field" htmlFor="xa-m" style={{ flex: '1 1 260px' }}>
          Motif (obligatoire)
          <input
            id="xa-m"
            placeholder={k === 'exclu' ? 'Absence longue, départ, détachement…' : 'Régime horaire, accord individuel…'}
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
          />
        </label>
        <button className="btn pri" disabled={!sel.size || !motif.trim()} onClick={pose}>
          {sel.size > 1 ? `Poser pour ${sel.size} salariés` : 'Poser l’exception'}
        </button>
      </div>
      <p className="note">
        {k === 'exclu'
          ? 'Un salarié exclu n’apparaît plus comme « à examiner » et ne peut recevoir aucune mesure. Retirez d’abord ses mesures s’il en a.'
          : 'Remplace la règle des JDD (Mesures salariales) pour ces salariés : éligibles même au forfait jours, ou non éligibles.'}
      </p>
    </section>
  );
}

/** Paramètres > Exceptions salariés : ajout direct, puis la liste de toutes les exceptions. */
export function Exceptions() {
  const [k, setK] = useState<'' | ExcKind>('');
  const all = excs().sort((a, b) => EMP[a.nni].nom.localeCompare(EMP[b.nni].nom));
  const l = all.filter((x) => !k || x.k === k);
  const rh = user().role === 'rh';
  const kinds = (Object.keys(EXC_LIB) as ExcKind[]).filter((x) => EXC_POSABLES.includes(x) || all.some((o) => o.k === x));
  const list = [...new Set(l.map((x) => x.nni))];
  return (
    <div className="adm one">
      {rh && <Ajout />}
      <section>
        <h2>Exceptions en cours ({all.length})</h2>
        <div className="bar" style={{ alignItems: 'flex-end' }}>
          <label className="field" htmlFor="ex-k">
            Exception
            <select id="ex-k" value={k} onChange={(ev) => setK(ev.target.value as '' | ExcKind)}>
              <option value="">Toutes ({all.length})</option>
              {kinds.map((x) => (
                <option key={x} value={x}>
                  {EXC_LIB[x]} ({all.filter((o) => o.k === x).length})
                </option>
              ))}
            </select>
          </label>
        </div>
        {l.length === 0 ? (
          <p className="mut">Aucune exception{k ? ' de ce genre' : ''}.</p>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Salarié</th>
                  <th>Équipe</th>
                  <th>Exception</th>
                  <th>Durée</th>
                  <th>Motif</th>
                  <th>Posée par</th>
                  {rh && <th aria-label="Actions" />}
                </tr>
              </thead>
              <tbody>
                {l.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <button className="nm" onClick={() => openFiche(x.nni, list)}>
                        {EMP[x.nni].nom}
                      </button>
                    </td>
                    <td>{TEAM[EMP[x.nni].team]?.nom || ''}</td>
                    <td>
                      <b>{EXC_LIB[x.k]}</b> : {excVal(x)}
                    </td>
                    <td>{x.c ? S.camps.find((c) => c.id === x.c)?.nom || 'Campagne' : 'Permanente'}</td>
                    <td>{x.motif}</td>
                    <td className="mut">
                      {x.by}
                      {x.at ? `, ${x.at}` : ''}
                    </td>
                    {rh && (
                      <td>
                        <button
                          className="btn sm"
                          onClick={() => {
                            removeExc(x.id, notify);
                            emit();
                          }}
                        >
                          Retirer
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="note">
          Les RH posent les exceptions ; la direction les voit. Le manager voit leur effet dans la fiche du salarié, sans
          le motif. Elles priment sur les réglages des mesures et figurent dans l’export.
        </p>
      </section>
    </div>
  );
}
