import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../../components/Icon';
import { fD } from '../../domain/format';
import {
  ajouter,
  charger,
  type EtatHabilitations,
  habLibelle,
  modifier,
  perimetreConnu,
  perimetresGroupes,
  type Profil,
  PROFILS,
  PROFILS_FORM,
  profilOf,
  retirer,
  type Saisie,
  sansPerimetre,
} from '../../state/habilitations';
import { E, EMP, S, TEAM, user } from '../../state/model';
import { connecte, DEMO_PUBLIQUE, session } from '../../state/session';
import { notify } from '../../state/ui';

/** Ce que permet chaque rôle (lecture seule : les contrôles sont dans l'application). */
const MATRICE: [string, ...Profil[]][] = [
  ['Donner un rôle ou des droits à un salarié, les retirer', 'admin'],
  ['Créer et ouvrir une campagne', 'admin', 'rh'],
  ['Clôturer manuellement une campagne', 'rh'],
  ['Paramétrer calendrier, mesures salariales, alertes et référentiels', 'admin', 'rh'],
  ['Importer le fichier RH, gérer l’organisation et les délégations', 'admin', 'rh'],
  ['Gérer les primes et profils, changer le profil d’un salarié', 'admin', 'rh'],
  ['Attribuer les NR aux directions', 'admin', 'rh'],
  ['Fixer les autres enveloppes', 'admin', 'rh', 'direction'],
  ['Répartir les NR de sa direction', 'manager'],
  ['Saisir et transmettre les propositions de son périmètre', 'manager', 'saisie'],
  ['Ajuster les propositions, valider le dossier ou demander une correction au manager', 'direction', 'manager'],
  ['Signaler une anomalie', 'admin', 'rh'],
  ['Consulter les propositions, fiches, enveloppes, bilans et analyses de son périmètre', 'admin', 'rh', 'direction', 'manager', 'saisie', 'lecteur'],
];
const COLONNES: Profil[] = ['admin', 'rh', 'direction', 'manager', 'saisie', 'lecteur'];

/** Nom d'une personne : celui d'une de ses habilitations, sinon celui du fichier RH. */
const nomPersonne = (e: EtatHabilitations, nni: string) => e.habilitations.find((x) => x.nni === nni && x.nom)?.nom || EMP[nni]?.nom || '';

const VIDE: Saisie = { nni: '', nom: '', profil: 'manager', equipe: '' };

function Formulaire({
  etat,
  edite,
  onFini,
}: {
  etat: EtatHabilitations;
  edite: number | null;
  onFini: (msg?: string) => void;
}) {
  const h = edite ? etat.habilitations.find((x) => x.id === edite) : undefined;
  const [s, setS] = useState<Saisie>(
    h ? { nni: h.nni, nom: h.nom || '', profil: profilOf(h), equipe: h.equipe || '' } : VIDE,
  );
  const [err, setErr] = useState('');
  const [sal, setSal] = useState('');
  const [enCours, setEnCours] = useState(false);
  const p = PROFILS.find((x) => x.v === s.profil)!;
  const groupes = perimetresGroupes(s.profil);
  const horsListe = !!s.equipe && !groupes.some((g) => g.options.includes(s.equipe));
  // Une personne déjà habilitée : on reprend son nom en tapant son NNI.
  const connu = h ? undefined : etat.habilitations.find((x) => x.nni === s.nni.trim().toUpperCase());
  const envoyer = async () => {
    setErr('');
    setEnCours(true);
    try {
      if (h) await modifier(h.id, s, etat);
      else await ajouter({ ...s, nom: s.nom || connu?.nom || '' }, etat);
      onFini(h ? 'Habilitation modifiée.' : `Rôle ${p.l} ajouté pour ${s.nom || connu?.nom || s.nni.trim().toUpperCase()}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setEnCours(false);
    }
  };
  return (
    <div className="hab-form">
      <h3>{h ? `Modifier le rôle de ${h.nom || h.nni}` : 'Ajouter un rôle'}</h3>
      <div className="bar" style={{ alignItems: 'flex-end', flexWrap: 'wrap' }}>
        {h ? (
          <label className="field" htmlFor="hb-nni">
            NNI
            <input id="hb-nni" type="text" value={s.nni} disabled />
          </label>
        ) : (
          <label className="field" htmlFor="hb-sal">
            Salarié
            <input
              id="hb-sal"
              type="search"
              list="hb-sal-l"
              autoComplete="off"
              placeholder={DEMO_PUBLIQUE ? "Salarié fictif ou NNI de profil" : "Nom ou NNI"}
              value={sal}
              onChange={(e) => {
                const v = e.target.value;
                setSal(v);
                setErr('');
                const nni = /\(([^()]+)\)\s*$/.exec(v)?.[1];
                if (nni && EMP[nni]) setS({ ...s, nni, nom: EMP[nni].nom });
                else setS({ ...s, nni: v.trim(), nom: '' });
              }}
            />
            <datalist id="hb-sal-l">
              {E.map((x) => (
                <option key={x.nni} value={`${x.nom} (${x.nni})`}>
                  {TEAM[x.team]?.nom || ''}
                </option>
              ))}
            </datalist>
          </label>
        )}
        {!DEMO_PUBLIQUE && (h || (/^(?=.*\d)[A-Za-z0-9._-]+$/.test(s.nni) && !EMP[s.nni] && !connu)) && (
          <label className="field" htmlFor="hb-nom">
            Nom
            <input
              id="hb-nom"
              type="text"
              autoComplete="off"
              placeholder="Prénom Nom"
              value={s.nom}
              onChange={(e) => setS({ ...s, nom: e.target.value })}
            />
          </label>
        )}
        <label className="field" htmlFor="hb-role">
          Rôle
          <select
            id="hb-role"
            value={s.profil}
            onChange={(e) => { setErr(''); setS({ ...s, profil: e.target.value as Profil, equipe: '' }); }}
          >
            {PROFILS_FORM.map((x) => (
              <option key={x.v} value={x.v}>
                {x.l}
              </option>
            ))}
          </select>
        </label>
        {p.perimetre && (
          <label className="field" htmlFor="hb-eq">
            {p.perimetre}
            {groupes.length ? (
              <select id="hb-eq" value={s.equipe} onChange={(e) => { setErr(''); setS({ ...s, equipe: e.target.value }); }}>
                <option value="">Choisir…</option>
                {horsListe && <option value={s.equipe}>{s.equipe}</option>}
                {groupes.map((g) => (
                  <optgroup key={g.titre} label={g.titre}>
                    {g.options.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            ) : (
              <input id="hb-eq" type="text" value={s.equipe} onChange={(e) => setS({ ...s, equipe: e.target.value })} />
            )}
          </label>
        )}
        <button className="btn pri" disabled={enCours} onClick={() => void envoyer()}>
          {h ? 'Enregistrer' : 'Ajouter'}
        </button>
        {h && (
          <button className="btn" onClick={() => onFini()}>
            Annuler
          </button>
        )}
      </div>
      {err && (
        <p className="err" role="alert">
          {err}
        </p>
      )}
    </div>
  );
}

export function Droits() {
  const [etat, setEtat] = useState<EtatHabilitations | null>(null);
  const [erreur, setErreur] = useState('');
  const [q, setQ] = useState('');
  const [filtre, setFiltre] = useState<Profil | ''>('');
  const [edite, setEdite] = useState<number | null>(null);
  const [aRetirer, setARetirer] = useState<number | null>(null);
  const [cle, setCle] = useState(0);

  const recharger = () =>
    charger()
      .then((e) => {
        setEtat(e);
        setErreur('');
      })
      .catch((e: unknown) => setErreur(e instanceof Error ? e.message : String(e)));
  useEffect(() => {
    void recharger();
  }, [user().id, S.imp, S.habLocal]);

  const nomDe = (nni: string) => (etat ? nomPersonne(etat, nni) : '');
  const lignes = useMemo(() => {
    if (!etat) return [];
    const n = q.trim().toLowerCase();
    const ordre = (r: Profil) => COLONNES.indexOf(r);
    return etat.habilitations
      .filter((h) => !filtre || profilOf(h) === filtre || (filtre === 'manager' && (profilOf(h) === 'codir' || profilOf(h) === 'mdm')))
      .filter((h) => !n || nomDe(h.nni).toLowerCase().includes(n) || h.nni.toLowerCase().includes(n) || (h.equipe || '').toLowerCase().includes(n))
      // par personne (nom puis NNI), ses rôles à la suite dans l'ordre des colonnes
      .sort((a, b) => (nomDe(a.nni) || a.nni).localeCompare(nomDe(b.nni) || b.nni, 'fr') || a.nni.localeCompare(b.nni) || ordre(profilOf(a)) - ordre(profilOf(b)));
  }, [etat, q, filtre]);
  const nbRoles = (nni: string) => etat?.habilitations.filter((h) => h.nni === nni).length || 0;
  const fini = (msg?: string) => {
    setEdite(null);
    setCle((k) => k + 1);
    if (msg) notify(msg);
    void recharger();
  };
  const retrait = async (id: number) => {
    if (!etat) return;
    try {
      await retirer(id, etat);
      notify('Rôle retiré.');
      setCle((k) => k + 1);
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e));
    }
    setARetirer(null);
    void recharger();
  };
  const mod = !!etat?.modifiable;
  // Sa propre ligne : pas de modification ni de retrait de ses propres droits.
  const moiNni = session.k === 'connecte' ? session.moi.nni : etat?.habilitations.find((h) => h.nom === user().nom && profilOf(h) === 'admin')?.nni;

  return (
    <>
      <section>
        <h2>Habilitations</h2>
        {!connecte() && (
          <div className="callout b">
            <Icon n="info" s={18} />
            <div>{DEMO_PUBLIQUE
              ? "Démo publique : uniquement les identités fictives du scénario, sans accès d’entreprise. Les droits sont réinitialisés avec les autres données de démo."
              : "Simulation locale : ces habilitations appartiennent au jeu de données courant et ne donnent aucun accès au serveur d’entreprise."}</div>
          </div>
        )}
        {erreur && (
          <div className="callout w" role="alert">
            <Icon n="alert" s={18} />
            <div>{erreur}</div>
          </div>
        )}
        {etat && (
          <>
            <div className="bar" style={{ alignItems: 'flex-end' }}>
              <label className="field" htmlFor="hb-q">
                Rechercher
                <input id="hb-q" type="search" placeholder="Nom, NNI ou périmètre" value={q} onChange={(e) => setQ(e.target.value)} />
              </label>
              <label className="field" htmlFor="hb-f">
                Rôle
                <select id="hb-f" value={filtre} onChange={(e) => setFiltre(e.target.value as Profil | '')}>
                  <option value="">Tous les rôles</option>
                  {PROFILS_FORM.map((x) => (
              <option key={x.v} value={x.v}>
                {x.l}
              </option>
            ))}
                </select>
              </label>
            </div>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Nom</th>
                    <th>NNI</th>
                    <th>Rôle</th>
                    <th>Périmètre</th>
                    <th>Modifié le</th>
                    {mod && <th />}
                  </tr>
                </thead>
                <tbody>
                  {lignes.length ? (
                    lignes.map((h) => (
                      <tr key={h.id}>
                        <td>
                          <b>{nomDe(h.nni) || '–'}</b>
                          {nbRoles(h.nni) > 1 && <span className="tag">{nbRoles(h.nni)} rôles</span>}
                        </td>
                        <td className="num">{h.nni}</td>
                        <td>{habLibelle(h)}</td>
                        <td>
                          {h.equipe || (sansPerimetre(profilOf(h)) ? 'Toute l’unité' : '–')}
                          {!perimetreConnu(h) && <span className="hab-warn">Introuvable dans l’organisation</span>}
                        </td>
                        <td className="num">{h.maj_le ? fD(h.maj_le.slice(0, 10)) : '–'}</td>
                        {mod && (
                          <td style={{ whiteSpace: 'nowrap' }}>
                            {h.nni === moiNni ? null : aRetirer === h.id ? (
                              <>
                                <button
                                  className="btn sm"
                                  aria-label={`Confirmer le retrait du rôle ${habLibelle(h)} de ${h.nom || h.nni}`}
                                  onClick={() => void retrait(h.id)}
                                >
                                  Confirmer le retrait
                                </button>{' '}
                                <button
                                  className="btn sm"
                                  aria-label={`Annuler le retrait du rôle ${habLibelle(h)} de ${h.nom || h.nni}`}
                                  onClick={() => setARetirer(null)}
                                >
                                  Annuler
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  className="btn sm"
                                  aria-label={`Modifier le rôle ${habLibelle(h)} de ${h.nom || h.nni}`}
                                  onClick={() => setEdite(h.id)}
                                >
                                  Modifier
                                </button>{' '}
                                <button
                                  className="btn sm"
                                  aria-label={`Retirer le rôle ${habLibelle(h)} de ${h.nom || h.nni}`}
                                  onClick={() => setARetirer(h.id)}
                                >
                                  Retirer
                                </button>
                              </>
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6}>
                        <div className="empty">
                          <b>Aucune habilitation{q || filtre ? ' pour cette recherche' : ''}.</b>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {mod && <Formulaire key={`${edite ?? 'n'}-${cle}`} etat={etat} edite={edite} onFini={fini} />}
            {etat.historique.length > 0 && (
              <details style={{ marginTop: 16 }}>
                <summary>Derniers changements</summary>
                <ul className="hab-histo">
                  {etat.historique.slice(0, 20).map((l, i) => (
                    <li key={i}>
                      <span className="num">{fD(l.quand.slice(0, 10))}</span> · {l.detail} <span className="mut">par {l.nni || 'la console'}</span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </section>
      <section style={{ marginTop: 28 }}>
        <h2>Ce que permet chaque rôle</h2>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Action</th>
                {COLONNES.map((c) => (
                  <th key={c}>{PROFILS.find((p) => p.v === c)!.l}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MATRICE.map(([a, ...r]) => (
                <tr key={a}>
                  <td>{a}</td>
                  {COLONNES.map((x) => (
                    <td key={x}>{r.includes(x) ? <span className="ck">Oui</span> : <span className="mut">–</span>}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
