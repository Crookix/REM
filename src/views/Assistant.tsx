import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { fE } from '../domain/format';
import type { EnvKey } from '../domain/types';
import {
  alertOpen,
  disp,
  E,
  EMP,
  ENTITE,
  env,
  ENVS,
  inScope,
  isMod,
  measuresOf,
  scopeMeasures,
  scopeTeams,
  stM,
  TEAM,
  TYPES,
} from '../state/model';
import { copy } from '../state/clipboard';
import { emit, ui } from '../state/ui';

const SUG = [
  'Quelle enveloppe NR reste disponible dans mon périmètre ?',
  'Quelles propositions ont changé depuis leur transmission ?',
  'Prépare une synthèse des mesures restant à arbitrer.',
  'Comment se calcule un changement de GF ?',
];

function Synth({ txt }: { txt: string }) {
  const [v, setV] = useState(txt);
  return (
    <>
      <textarea
        aria-label="Synthèse modifiable"
        style={{ marginTop: 8, minHeight: 190 }}
        value={v}
        onChange={(e) => setV(e.target.value)}
      />
      <button className="btn sm" style={{ marginTop: 6 }} onClick={() => copy(v, 'Synthèse copiée.')}>
        Copier la synthèse
      </button>
    </>
  );
}

/**
 * Réponses calculées à partir des données du périmètre (aucun appel à un modèle) :
 * enveloppes, propositions modifiées, synthèse d'arbitrage, règles, ou un salarié.
 */
export function answer(q: string): { body: ReactNode; src: string } {
  const t = q.toLowerCase(),
    tids = scopeTeams(),
    per = tids.length > 1 ? ENTITE : TEAM[tids[0]].nom,
    ts = 'Calcul au ' + new Date().toLocaleDateString('fr-FR');
  const hit = E.find(
    (e) =>
      t.includes(e.nom.toLowerCase()) ||
      (e.nom.split(' ')[1] && t.includes(e.nom.split(' ')[1].toLowerCase())) ||
      t.includes(e.nni.toLowerCase()),
  );
  if (hit) {
    if (!inScope(hit.nni))
      return { body: 'Je n’ai pas accès à ce salarié : il est hors de votre périmètre.', src: 'Règle d’accès par périmètre' };
    const ms = measuresOf(hit.nni).filter((m) => m.val);
    return {
      body: (
        <>
          <b>{hit.nom}</b>, {hit.ns ? 'non statutaire' : `GF ${hit.gf}, NR ${hit.nr}`}, fixe {fE(hit.fixe)}.
          <ul>
            {ms.length ? (
              ms.map((m) => (
                <li key={m.t}>
                  {TYPES[m.t].lib} : {disp(m.t, m.val, m.nni)}, {stM(m).l.toLowerCase()}
                  {alertOpen(m) ? ', alerte RH ouverte' : ''}
                </li>
              ))
            ) : (
              <li>Aucune mesure proposée.</li>
            )}
          </ul>
        </>
      ),
      src: `Fiche salarié ${hit.nni}. ${ts}`,
    };
  }
  if (/enveloppe|reste|solde|dispon/.test(t)) {
    const k: EnvKey[] = /prime/.test(t) ? (/except/.test(t) ? ['pe'] : ['pp', 'pe']) : ['nr'];
    return {
      body: (
        <>
          <ul>
            {k.map((x) => {
              const d = env(tids, x),
                f = (v: number) => (ENVS[x].u === 'nr' ? v + ' NR' : fE(v));
              return (
                <li key={x}>
                  {ENVS[x].lib} : dotation {f(d.dot)}, {f(d.prop)} proposés dont {f(d.val)} validés.{' '}
                  {d.prop > d.dot ? (
                    <b>Dépassement de {f(d.prop - d.dot)}.</b>
                  ) : (
                    <>
                      Il reste <b>{f(d.dot - d.prop)}</b>.
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          {k[0] === 'nr' ? 'Chaque NR individuel consomme 1 unité, un changement de GF en consomme 2.' : ''}
        </>
      ),
      src: `Suivi des enveloppes, ${per}. ${ts}`,
    };
  }
  if (/chang|modifi/.test(t) && !/gf|calcul|comment/.test(t)) {
    const ms = scopeMeasures().filter(isMod);
    return {
      body: ms.length ? (
        <>
          {ms.length} proposition{ms.length > 1 ? 's ont' : ' a'} changé depuis la transmission :
          <ul>
            {ms.map((m) => (
              <li key={m.nni + m.t}>
                {EMP[m.nni].nom}, {TYPES[m.t].lib.toLowerCase()} : {disp(m.t, m.sent, m.nni)} devenu{' '}
                {disp(m.t, m.val, m.nni)}
              </li>
            ))}
          </ul>
        </>
      ) : (
        'Aucune proposition n’a changé depuis sa transmission.'
      ),
      src: `Historique des mesures, ${per}. ${ts}`,
    };
  }
  if (/synth|arbitr/.test(t)) {
    const ms = scopeMeasures().filter((m) => m.st === 'transmise'),
      al = ms.filter(alertOpen),
      md = ms.filter(isMod);
    const s = (n: number) => (n > 1 ? 's' : '');
    const txt = `Mesures restant à arbitrer (${per}) : ${ms.length}.\n${tids
      .map((id) => {
        const n = ms.filter((m) => EMP[m.nni].team === id).length;
        return n ? `- ${TEAM[id].nom} : ${n}` : '';
      })
      .filter(Boolean)
      .join('\n')}\n\nPoints d’attention :\n- ${al.length} mesure${s(al.length)} avec une alerte RH ouverte${al.length ? ' (' + al.map((m) => EMP[m.nni].nom).slice(0, 4).join(', ') + ')' : ''}.\n- ${md.length} proposition${s(md.length)} modifiée${s(md.length)} depuis la transmission.\n${(['nr', 'pp', 'pe'] as EnvKey[])
      .map((k) => {
        const d = env(tids, k);
        return d.prop > d.dot
          ? `- ${ENVS[k].lib} en dépassement de ${ENVS[k].u === 'nr' ? d.prop - d.dot + ' NR' : fE(d.prop - d.dot)}.`
          : '';
      })
      .filter(Boolean)
      .join('\n')}`;
    return {
      body: (
        <>
          Voici un brouillon, modifiable avant copie :
          <Synth txt={txt} />
        </>
      ),
      src: `Mesures en arbitrage et contrôles RH, ${per}. ${ts}`,
    };
  }
  if (/gf|calcul|règle|regle|prime|assiette|comment/.test(t))
    return {
      body: (
        <ul>
          <li>Chaque NR individuel consomme 1 unité de l’enveloppe NR.</li>
          <li>
            Un changement de GF ajoute automatiquement 2 NR et consomme 2 unités. Les NR individuels s’y ajoutent : GF + 1
            NR = 3 NR, 3 unités.
          </li>
          <li>Le nouveau salaire se calcule avec le barème RH.</li>
          <li>
            Prime : montant = fixe annuel brut de référence × taux ÷ 100. Saisir l’un recalcule l’autre, et un avancement
            ne change pas l’assiette.
          </li>
          <li>Un dépassement affiche une alerte mais n’empêche pas la transmission.</li>
        </ul>
      ),
      src: 'Règles de calcul du cahier des charges, section 4',
    };
  return {
    body: 'Je peux vous aider sur les enveloppes, les propositions modifiées, les synthèses d’arbitrage, les règles de calcul ou un salarié de votre périmètre (nom ou NNI).',
    src: '',
  };
}

const INTRO = {
  ai: true,
  body: 'Je réponds à partir des données de votre périmètre et des règles de la campagne. Les textes que je prépare restent modifiables.',
};

export function ask(q: string) {
  if (!q) return;
  ui.chat.push({ ai: false, body: q });
  const r = answer(q);
  ui.chat.push({ ai: true, body: r.body, src: r.src });
  emit();
}

export function Assistant({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const db = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const msgs = [INTRO, ...ui.chat];
  useLayoutEffect(() => {
    if (db.current) db.current.scrollTop = db.current.scrollHeight;
  }, [msgs.length]);
  useEffect(() => {
    if (ui.chat.length) input.current?.focus();
  }, [ui.chat.length]);
  return (
    <>
      <div className="dh">
        <div>
          <h2 id="dtitle" style={{ margin: 0 }}>
            Assistant
          </h2>
          <div className="mut" style={{ fontSize: 14 }}>
            Données limitées à votre périmètre
          </div>
        </div>
        <button className="x" onClick={onClose} aria-label="Fermer l’assistant">
          <Icon n="x" s={18} />
        </button>
      </div>
      <div className="db" ref={db}>
        <div className="chat" aria-live="polite">
          {msgs.map((c, i) => (
            <div key={i} className={'msg ' + (c.ai ? 'ai' : 'me')}>
              {c.body}
              {'src' in c && c.src ? <span className="src">Source : {c.src}</span> : null}
            </div>
          ))}
          <div className="sugg">
            {SUG.map((s) => (
              <button key={s} onClick={() => ask(s)}>
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>
      <form
        className="ask"
        onSubmit={(e) => {
          e.preventDefault();
          ask(q.trim());
          setQ('');
        }}
      >
        <label htmlFor="askq" className="skip">
          Votre question
        </label>
        <input
          id="askq"
          ref={input}
          placeholder="Posez une question sur la campagne"
          autoComplete="off"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button className="btn pri">Envoyer</button>
      </form>
    </>
  );
}
