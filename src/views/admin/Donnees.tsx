import { useState } from 'react';
import { TeamSelect } from '../../components/OrgSelects';
import { grid } from '../../domain/grille';
import { analyseFile, formatRefuse } from '../../domain/importRH';
import { bilanImport, canAdm, commitImport, libBilanImport, E, S, TEAM, TEAMS } from '../../state/model';
import { DEMO_PUBLIQUE } from '../../state/session';
import { confirmDemoReset, emit, notify, openFiche, openModal, ui } from '../../state/ui';

export async function importFile(f: File) {
  if (DEMO_PUBLIQUE) return notify('L’import de fichiers RH est désactivé dans la démonstration publique.');
  const refus = formatRefuse(f.name, f.size, ['.xlsb', '.xlsx', '.xlsm', '.xls', '.csv']);
  ui.impMsg = refus ? `${f.name} : ${refus}` : `Lecture de ${f.name}…`;
  ui.impErr = !!refus;
  emit();
  if (refus) return;
  const out = await analyseFile(await f.arrayBuffer(), (nr) => !!grid()[nr]);
  if (!out.ok) {
    ui.impMsg = `${f.name} : ${out.message}`;
    ui.impErr = true;
    emit();
    return;
  }
  ui.impMsg = '';
  emit();
  const res = out.result;
  openModal({
    title: 'Remplacer les données par ce fichier ?',
    text: `${f.name} · feuille « ${out.sheet} »`,
    items: [
      ...libBilanImport(bilanImport(res)),
      ...(res.mgrs?.length ? [`Onglet des managers : ${res.mgrs.length} cadre${res.mgrs.length > 1 ? 's' : ''}, rôle déduit de l’emploi (Direction, directions, chefs de service, managers d’équipe ; adjoints ignorés).`] : []),
      ...(res.resp?.length ? [`Onglet « Organisation » : ${res.resp.length} responsable${res.resp.length > 1 ? 's' : ''} à nommer (Direction, directions, services).`] : []),
    ],
    noInput: true,
    ok: 'Remplacer les données',
    onOk: () => {
      const ignorees = commitImport(f.name, out.sheet, res);
      ui.F.team = '';
      ui.F.grp = '';
      notify(
        `${res.emps.length} salariés importés depuis « ${out.sheet} ».` +
          (ignorees.length ? ` Responsables : ${ignorees.length} ligne${ignorees.length > 1 ? 's' : ''} ignorée${ignorees.length > 1 ? 's' : ''}. ${ignorees.slice(0, 3).join(' ')}` : ''),
        !ignorees.length,
      );
    },
  });
}

function Moves() {
  const adm = canAdm(),
    o = (S.org || {}).mv || {},
    OF = ui.OF;
  const [q, setQ] = useState(OF.aq);
  const ql = q.toLowerCase();
  const es = E.filter((e) => (!ql || (e.nom + ' ' + e.nni).toLowerCase().includes(ql)) && (!OF.at || e.team === OF.at)).sort(
    (a, b) => TEAM[a.team].nom.localeCompare(TEAM[b.team].nom) || a.nom.localeCompare(b.nom),
  );
  const nMv = Object.keys(o).length;
  return (
    <section style={{ marginTop: 28 }}>
      <h2>Équipe de chaque salarié</h2>
      <div className="bar">
        <label className="field" htmlFor="aq">
          Rechercher
          <input
            id="aq"
            type="search"
            placeholder="Nom ou NNI"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              OF.aq = e.target.value;
            }}
          />
        </label>
        <label className="field" htmlFor="at">
          Équipe
          <select
            id="at"
            value={OF.at}
            onChange={(e) => {
              OF.at = e.target.value;
              emit();
            }}
          >
            <option value="">Toutes</option>
            {TEAMS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nom}
              </option>
            ))}
          </select>
        </label>
        <span className="count">
          {es.length} sur {E.length} salariés
          {nMv ? `, ${nMv} changé${nMv > 1 ? 's' : ''} d’équipe` : ''}
        </span>
      </div>
      <div className="scroll" style={{ maxHeight: 520, overflowY: 'auto' }}>
        <table>
          <thead>
            <tr>
              <th>Salarié</th>
              <th className="r">GF</th>
              <th className="r">NR</th>
              <th>Équipe</th>
              <th>Manager</th>
            </tr>
          </thead>
          <tbody>
            {es.length ? (
              es.map((e) => (
                <tr key={e.nni}>
                  <td>
                    <button className="nm" onClick={() => openFiche(e.nni)}>
                      {e.nom}
                    </button>
                    <span className="text-note">
                      {e.nni}
                      {o[e.nni] ? ', changé d’équipe' : ''}
                    </span>
                  </td>
                  <td className="r num">{e.ns ? 'NS' : e.gf}</td>
                  <td className="r num">{e.ns ? '–' : e.nr}</td>
                  <td>{adm ? <TeamSelect e={e} cls="osel" /> : TEAM[e.team].nom}</td>
                  <td>{TEAM[e.team].mgr}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5}>
                  <div className="empty">
                    <b>Aucun salarié ne correspond.</b>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function Donnees() {
  const d = S.imp,
    adm = canAdm();
  return (
    <>
      <div className="adm one">
        <section>
          <h2>Import du fichier RH</h2>
          <div className="drop">
            {d ? (
              <>
                <b>
                  Importé le {d.date} : {d.file}
                </b>
                <span className="mut" style={{ fontSize: 14 }}>
                  Onglet « {d.sheet} », {d.emps.length} salariés, {TEAMS.length} équipes, {d.found} colonnes reconnues.
                </span>
              </>
            ) : (
              <>
                <b>Données de démonstration</b>
                <span className="mut" style={{ fontSize: 14 }}>
                  {E.length} salariés fictifs. {DEMO_PUBLIQUE
                    ? "L’import de fichiers RH est désactivé dans cette démonstration publique."
                    : "Importez l’extraction « Outil Reconnaissance » pour travailler sur vos données."}
                </span>
              </>
            )}
            {adm && !DEMO_PUBLIQUE && (
              <>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                  <label className="btn sm pri" htmlFor="imp">
                    Importer un fichier Excel
                  </label>
                  {d && (
                    <button
                      className="btn sm"
                      onClick={confirmDemoReset}
                    >
                      Effacer les données importées
                    </button>
                  )}
                </div>
                <input
                  id="imp"
                  type="file"
                  accept=".xlsb,.xlsx,.xlsm,.xls,.csv"
                  style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void importFile(f);
                  }}
                />
                <span className="mut" style={{ fontSize: 14 }} aria-live="polite">
                  {ui.impErr ? '' : ui.impMsg}
                </span>
                <span className="err" role="alert" style={{ marginTop: 0 }}>
                  {ui.impErr ? ui.impMsg : ''}
                </span>
              </>
            )}
          </div>
          {d && d.pb.length > 0 && (
            <details style={{ marginTop: 10 }}>
              <summary>
                {d.pb.length} point{d.pb.length > 1 ? 's' : ''} à vérifier dans le fichier
              </summary>
              <ul style={{ fontSize: 14, margin: '6px 0', paddingLeft: 18 }}>
                {d.pb.slice(0, 60).map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </details>
          )}
          <p className="note">
            Le fichier est lu dans votre navigateur : rien n’est envoyé sur un serveur. Les données restent dans ce
            navigateur jusqu’à « Effacer les données importées ».
          </p>
          <h3 style={{ marginTop: 18 }}>Colonnes lues dans l’extraction</h3>
          <p className="note" style={{ marginTop: 0 }}>
            Obligatoires : <b>Nom-Prénom - NNI</b> (le NNI est extrait), <b>GF</b>, <b>NR</b>. Utilisées si présentes :
            Nom - Prénom, Manager-NNI (manager de l’équipe), Emploi, Position M3E, Collège, Masse salariale annuelle
            réelle (fixe), Echelon, Date du prochain échelon, Âge, Ancienneté dans le GF et dans le NR, Date du dernier NR, Coeff temps de travail, Forfait jours (sinon déduit du collège, pour les JDD),
            Dispositif et montants de RVI A-1, PVPA A-1, Masse salariale RVI et PVPA (assiette des taux de prime, projetée sur 12 mois), DUM, SDUM et FSDUM (libellés), Sexe, Commentaire 1, absences.
            Les autres colonnes sont ignorées.
          </p>
        </section>
      </div>
      <Moves />
    </>
  );
}
