import { useState } from 'react';
import { CommitInput } from '../../components/CommitInput';
import { frDec, num } from '../../domain/format';
import { formatRefuse, raisonIllisible, readWorkbook } from '../../domain/importRH';
import { ENTETES_PARAMETRES, libPrime, lireParametres, partieAttendue } from '../../domain/referentiel';
import type { Campaign } from '../../domain/types';
import {
  bilanParametres,
  camp,
  canRef,
  commitParametres,
  jddDiv,
  moisMasse,
  plages,
  refC,
  setAge,
  setBasSalaire,
  setCampField,
  setCoeffEch,
  setCoeffNR,
  setCsp,
  setMotifs,
  setNrGF,
  setPasNR,
  setPlage,
  setRefSnb,
  setTuto,
} from '../../state/model';
import { DEMO_PUBLIQUE } from '../../state/session';
import { emit, goAdmin, notify, openModal } from '../../state/ui';
import { Bareme } from './Bareme';

const ok1 = (b: boolean, msg = 'Enregistré.') => {
  if (b) notify(msg, true);
  else notify('Modification impossible : référentiel en lecture seule.');
  emit();
};

/** Lit le fichier Paramètre (onglet Data de l'outil Excel) et propose le bilan avant de remplacer le référentiel (RG-132). */
export async function importParametres(f: File, setMsg: (m: string, err?: boolean) => void) {
  if (DEMO_PUBLIQUE) return notify('L’import du fichier Paramètre est désactivé dans la démonstration publique.');
  const refus = formatRefuse(f.name, f.size, ['.xlsx', '.xlsm', '.xlsb', '.xls']);
  if (refus) return setMsg(`${f.name} : ${refus}`, true);
  setMsg(`Lecture de ${f.name}…`);
  let found: { sheet: string; l: NonNullable<ReturnType<typeof lireParametres>> } | null = null;
  let onglets: string[] = [];
  try {
    const sheets = await readWorkbook(await f.arrayBuffer());
    onglets = sheets.map((s) => s.name);
    const lues = sheets.map((s) => ({ sheet: s.name, l: lireParametres(s.rows) }));
    for (const x of lues) if (x.l && (!found || x.l.lus.length > found.l.lus.length)) found = { sheet: x.sheet, l: x.l };
    // l'intercomparaison est dans un autre onglet (Graphiques) : la reprendre là où elle est
    const f0 = found;
    if (f0)
      (['interco', 'ich'] as const).forEach((k) => {
        const lib = k === 'interco' ? 'Intercomparaison' : 'Macro-emplois ICH';
        const o = !f0.l.ref[k] && lues.find((x) => x.l?.ref[k]);
        if (!o) return;
        (f0.l.ref as Record<string, unknown>)[k] = o.l!.ref[k];
        f0.l.manquants = f0.l.manquants.filter((m) => m !== lib);
        f0.l.lus.push(`${lib} (feuille « ${o.sheet} »)`);
      });
  } catch (e) {
    return setMsg(`${f.name} : ${raisonIllisible(e)}`, true);
  }
  if (!found) {
    const tables = Object.keys(ENTETES_PARAMETRES)
      .slice(0, 5)
      .map((k) => `${k} : ${ENTETES_PARAMETRES[k]}`)
      .join(' ; ');
    setMsg(
      `${f.name} : aucun tableau du fichier Paramètre n’a été trouvé dans ${onglets.length > 1 ? 'les onglets' : 'l’onglet'} ${onglets.map((o) => `« ${o} »`).join(', ') || '(aucun onglet)'}. L’import cherche l’onglet Data de l’outil Reconnaissance, repéré par ses en-têtes, par exemple ${tables}. Vérifiez que ces en-têtes n’ont pas été renommés.`,
      true,
    );
    return;
  }
  setMsg('');
  const { sheet, l } = found;
  openModal({
    title: 'Mettre à jour le référentiel avec ce fichier ?',
    text: `${f.name} · feuille « ${sheet} ». Les salariés et les mesures saisies ne changent pas.`,
    items: [
      ...bilanParametres(l.ref),
      ...l.manquants.map((m) => `Introuvable dans la feuille « ${sheet} », inchangé : ${partieAttendue(m)}.`),
    ],
    noInput: true,
    ok: 'Mettre à jour le référentiel',
    onOk: () => {
      ok1(commitParametres(f.name, l.ref), `Référentiel mis à jour : ${l.lus.length} partie${l.lus.length > 1 ? 's' : ''} lue${l.lus.length > 1 ? 's' : ''}.`);
    },
  });
}

function ImportParametres({ ok }: { ok: boolean }) {
  const [msg, setMsg0] = useState('');
  const [err, setErr] = useState(false);
  const setMsg = (m: string, e = false) => {
    setMsg0(m);
    setErr(e);
  };
  const r = refC();
  const src = r.src
    ? `Dernier import : ${r.src.file}, le ${new Date(r.src.at).toLocaleDateString('fr-FR')}.`
    : `Valeurs du fichier Paramètre ${r.annee}, livrées avec l’application.`;
  return (
    <section>
      <h2>Fichier Paramètre</h2>
      <p className="lede">
        {src} Chaque année, importez le fichier Paramètre (onglet Data de l’outil Excel) : il remplace les tableaux
        qu’il contient. Vous pouvez aussi corriger chaque valeur ci-dessous.
      </p>
      {ok && !DEMO_PUBLIQUE && (
        <div className="bar" style={{ alignItems: 'center' }}>
          <label className="btn" htmlFor="imp-param">
            Importer le fichier Paramètre
          </label>
          <input
            id="imp-param"
            type="file"
            accept=".xlsx,.xlsm,.xlsb,.xls"
            style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void importParametres(f, setMsg);
            }}
          />
          <span className="mut" style={{ fontSize: 14 }} aria-live="polite">
            {err ? '' : msg}
          </span>
          <span className="err" role="alert" style={{ marginTop: 0 }}>
            {err ? msg : ''}
          </span>
        </div>
      )}
    </section>
  );
}

/** Tableau à deux colonnes de nombres, replié par défaut (coefficients). */
function Coeffs({
  titre,
  col,
  rows,
  ok,
  onSet,
}: {
  titre: string;
  col: string;
  rows: [number, number][];
  ok: boolean;
  onSet: (k: number, v: number) => boolean;
}) {
  return (
    <details style={{ marginTop: 10 }}>
      <summary>
        {titre} ({rows.length})
      </summary>
      <div className="scroll" style={{ maxHeight: 360, overflowY: 'auto' }}>
        <table className="plg">
          <thead>
            <tr>
              <th>{col}</th>
              <th className="r">Coefficient</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k}>
                <td className="num">{k}</td>
                <td className="r">
                  <CommitInput
                    className="cell"
                    inputMode="decimal"
                    aria-label={`${titre}, ${col} ${k}`}
                    value={frDec(v)}
                    disabled={!ok}
                    onCommit={(x) => ok1(onSet(k, num(x)), 'Coefficient enregistré, barème recalculé.')}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function CspTable({ ok }: { ok: boolean }) {
  const r = refC(),
    csp = r.csp;
  const [q, setQ] = useState('');
  if (!csp) {
    return (
      <p className="text-note">
        Aucune table des unités : importez le fichier Paramètre pour découper les exports de paie par CSP.
      </p>
    );
  }
  const unites = [...new Set([...Object.keys(csp.em), ...Object.keys(csp.cadre)])].sort();
  const ql = q.trim().toUpperCase();
  const vus = unites.filter((u) => !ql || u.includes(ql)).slice(0, 50);
  return (
    <details>
      <summary>
        {unites.length} unités, avec leur CSP exécution-maîtrise et cadres
      </summary>
      <label className="field" htmlFor="csp-q" style={{ maxWidth: 260, margin: '10px 0' }}>
        Rechercher une unité
        <input id="csp-q" type="search" value={q} placeholder="Code unité" onChange={(e) => setQ(e.target.value)} />
      </label>
      <div className="scroll">
        <table className="plg">
          <thead>
            <tr>
              <th>Unité</th>
              <th>CSP exécution-maîtrise</th>
              <th>CSP cadres</th>
            </tr>
          </thead>
          <tbody>
            {vus.map((u) => (
              <tr key={u}>
                <td className="num">{u}</td>
                {(['em', 'cadre'] as const).map((k) => (
                  <td key={k}>
                    <CommitInput
                      className="cell"
                      aria-label={`Unité ${u}, CSP ${k === 'em' ? 'exécution-maîtrise' : 'cadres'}`}
                      value={csp[k][u] || ''}
                      disabled={!ok}
                      onCommit={(v) => ok1(setCsp(k, u, v), 'CSP enregistrée.')}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {vus.length < unites.filter((u) => !ql || u.includes(ql)).length && (
        <p className="text-note">Les 50 premières unités sont affichées : précisez la recherche.</p>
      )}
    </details>
  );
}

/** Paramètres > Référentiels : les valeurs de référence de l'année (onglet Data du fichier Paramètre, spec 003). */
export function Referentiels() {
  const c = camp(),
    r = refC(),
    ok = canRef();
  const field = (f: keyof Campaign, v: string) => {
    setCampField(f, v, num);
    notify('Enregistré.', true);
    emit();
  };
  const [motifs, setMotifsTxt] = useState<string | null>(null);
  return (
    <div className="adm one">
      <ImportParametres ok={ok} />
      <section>
        <h2>Salaire national de base (SNB)</h2>
        <div className="fgrid">
          <label className="field" htmlFor="p-snbBase">
            SNB {r.annee} (€)
            <CommitInput
              id="p-snbBase"
              inputMode="decimal"
              value={frDec(r.snb)}
              disabled={!ok}
              onCommit={(v) => ok1(setRefSnb(num(v)), 'SNB enregistré, barème recalculé.')}
            />
          </label>
          <label className="field" htmlFor="p-snb">
            Revalorisation de l’année (%)
            <CommitInput
              id="p-snb"
              inputMode="decimal"
              value={frDec(c.snb || 0)}
              disabled={!ok}
              onCommit={(v) => field('snb', v)}
            />
          </label>
          <label className="field" htmlFor="p-snbEffet">
            Date d’effet de la revalorisation
            <input
              id="p-snbEffet"
              type="date"
              value={c.snbEffet || `${c.annee}-01-01`}
              disabled={!ok}
              onChange={(e) => e.target.value && field('snbEffet', e.target.value)}
            />
          </label>
        </div>
        <p className="text-note">
          Salaire mensuel = SNB × coefficient du NR / 100 × coefficient de l’échelon × (1 + majoration résidentielle). La
          majoration vient de l’extraction RH, 25 % à défaut.
        </p>
        <Coeffs
          titre="Coefficients par NR"
          col="NR"
          rows={Object.entries(r.coeffNR).map(([k, v]) => [+k, v] as [number, number]).sort((a, b) => a[0] - b[0])}
          ok={ok}
          onSet={setCoeffNR}
        />
        <Coeffs
          titre="Coefficients par échelon"
          col="Échelon"
          rows={Object.entries(r.coeffEch).map(([k, v]) => [+k, v] as [number, number]).sort((a, b) => a[0] - b[0])}
          ok={ok}
          onSet={setCoeffEch}
        />
      </section>
      <Bareme />
      <section>
        <h2>Taux des primes</h2>
        <p className="lede">
          {Object.entries(r.disp)
            .map(([d, x]) => `${libPrime(d)} ${frDec(x.taux)} % (max. ${frDec(x.max)} %)`)
            .join(', ')}
          .{' '}
          <button type="button" className="btn quiet sm" onClick={() => goAdmin('profils')}>
            Modifier dans Primes et profils
          </button>
        </p>
      </section>
      <section>
        <h2>NR mini et maxi par GF</h2>
        <p className="lede">
          Une mesure qui ferait sortir le NR de ces bornes est refusée. Les salariés déjà hors bornes à l’import ne sont
          pas signalés.
        </p>
        <details>
          <summary>{Object.keys(r.nrGF).length} GF</summary>
          <div className="scroll">
            <table className="plg">
              <thead>
                <tr>
                  <th>GF</th>
                  <th className="r">NR mini</th>
                  <th className="r">NR maxi</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(r.nrGF)
                  .sort((a, b) => +a[0] - +b[0])
                  .map(([g, b]) => (
                    <tr key={g}>
                      <td className="num">{g}</td>
                      {(['min', 'max'] as const).map((f) => (
                        <td className="r" key={f}>
                          <CommitInput
                            className="cell"
                            inputMode="numeric"
                            aria-label={`GF ${g}, NR ${f === 'min' ? 'mini' : 'maxi'}`}
                            value={b[f]}
                            disabled={!ok}
                            onCommit={(v) => ok1(setNrGF(+g, f, num(v)), 'Borne enregistrée.')}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
      <section>
        <h2>Plages de GF par position M3E</h2>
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
      </section>
      <section>
        <h2>Repères RH</h2>
        <p className="lede">Visibles des RH et de l’administrateur seulement.</p>
        <div className="fgrid">
          <label className="field" htmlFor="p-pasNR">
            Pas NR moyen (%)
            <CommitInput
              id="p-pasNR"
              inputMode="decimal"
              value={frDec(r.pasNR)}
              disabled={!ok}
              onCommit={(v) => ok1(setPasNR(num(v)))}
            />
          </label>
          <label className="field" htmlFor="p-basSal">
            Plafond bas salaire (€ annuels)
            <CommitInput
              id="p-basSal"
              inputMode="numeric"
              value={r.basSalaire ? String(r.basSalaire) : ''}
              placeholder="Non renseigné"
              disabled={!ok}
              onCommit={(v) => ok1(setBasSalaire(num(v) || 0))}
            />
          </label>
        </div>
        <p className="text-note">
          Les statutaires dont le salaire annuel calculé est sous le plafond sont signalés « Bas salaire ».
        </p>
      </section>
      <section>
        <h2>Tranches d’âge</h2>
        <details>
          <summary>{r.ages.length} tranches, pour les reportings et le filtre des RH</summary>
          <div className="scroll">
            <table className="plg">
              <thead>
                <tr>
                  <th>Code</th>
                  <th className="r">À partir de (ans)</th>
                  <th>Libellé</th>
                </tr>
              </thead>
              <tbody>
                {r.ages.map((a) => (
                  <tr key={a.code}>
                    <td>{a.code}</td>
                    <td className="r">
                      <CommitInput
                        className="cell"
                        inputMode="numeric"
                        aria-label={`Tranche ${a.code}, âge de début`}
                        value={a.min}
                        disabled={!ok}
                        onCommit={(v) => ok1(setAge(a.code, 'min', num(v)))}
                      />
                    </td>
                    <td>
                      <CommitInput
                        className="cell"
                        aria-label={`Tranche ${a.code}, libellé`}
                        value={a.lib}
                        disabled={!ok}
                        onCommit={(v) => ok1(setAge(a.code, 'lib', v))}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
      <section>
        <h2>Motifs d’anomalie</h2>
        <p className="lede">
          La liste proposée aux RH pour signaler un salarié. Les motifs Champ manquant, Non statutaire, Butée de plage,
          Bas salaire et Long malade sont aussi repérés automatiquement.
        </p>
        <label className="field" htmlFor="p-motifs">
          Un motif par ligne
          <textarea
            id="p-motifs"
            style={{ minHeight: 140 }}
            value={motifs ?? r.motifs.join('\n')}
            disabled={!ok}
            onChange={(e) => setMotifsTxt(e.target.value)}
            onBlur={() => {
              if (motifs == null) return;
              ok1(setMotifs(motifs.split('\n')), 'Motifs enregistrés.');
              setMotifsTxt(null);
            }}
          />
        </label>
      </section>
      {!DEMO_PUBLIQUE && (
        <section>
          <h2>Unités et CSP</h2>
          <p className="lede">
            Les exports de paie sont découpés par CSP : celle des cadres pour le collège cadre, celle d’exécution-maîtrise
            sinon.
          </p>
          <CspTable ok={ok} />
        </section>
      )}
      {!DEMO_PUBLIQUE && (
        <section>
          <h2>Liens d’aide</h2>
          <p className="lede">Affichés dans l’Aide. Adresse en https uniquement.</p>
          {[...(r.tutos || []), { lib: '', url: '' }].map((t, i) => (
            <div className="fgrid" key={i}>
              <label className="field" htmlFor={`p-tuto-l${i}`}>
                Libellé
                <CommitInput
                  id={`p-tuto-l${i}`}
                  value={t.lib}
                  disabled={!ok}
                  onCommit={(v) => ok1(setTuto(i, 'lib', v), 'Lien enregistré.')}
                />
              </label>
              <label className="field" htmlFor={`p-tuto-u${i}`}>
                Adresse
                <CommitInput
                  id={`p-tuto-u${i}`}
                  inputMode="url"
                  value={t.url}
                  placeholder="https://…"
                  disabled={!ok}
                  onCommit={(v) => {
                    if (v.trim() && !/^https:\/\//i.test(v.trim())) return notify('Adresse refusée : elle doit commencer par https://.');
                    ok1(setTuto(i, 'url', v), 'Lien enregistré.');
                  }}
                />
              </label>
            </div>
          ))}
        </section>
      )}
      <section>
        <h2>Assiette des primes et valeur du JDD</h2>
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
          <label className="field" htmlFor="p-jddDiv">
            Jours pour valoriser un JDD
            <CommitInput
              id="p-jddDiv"
              inputMode="decimal"
              value={frDec(jddDiv())}
              disabled={!ok}
              onCommit={(v) => field('jddDiv', v)}
            />
          </label>
        </div>
      </section>
    </div>
  );
}
