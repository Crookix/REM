import { fLong, fE, frDec, pd, lc } from '../domain/format';
import { camp, deltaFull, EMP, jddEur, libMesure, liveMeasures, TYPES } from '../state/model';
import { copy } from '../state/clipboard';
import { openModal } from '../state/ui';

const first = (nom: string) => nom.split(' ')[0];

/** Texte d'entretien d'annonce : mesures validées, nouveau fixe, puis une place pour la motivation. */
export function annonceText(n: string) {
  const e = EMP[n],
    ms = liveMeasures(n),
    ok = ms.filter((m) => m.st === 'validee'),
    cn = camp().nom.toLowerCase();
  const lines = ok.map((m) =>
    m.t === 'nr'
      ? `- un avancement de ${m.val} NR, à compter du ${fLong(m.date)}`
      : m.t === 'gf'
        ? `- un changement de groupe fonctionnel (GF ${e.gf} à ${e.gf + 1}, soit 2 NR), à compter du ${fLong(m.date)}`
        : m.t === 'ai'
          ? `- une augmentation individuelle de ${fE(+m.val)} brut par an, à compter du ${fLong(m.date)}`
          : m.t === 'jd'
            ? `- le versement de ${frDec(+m.val)} JDD, soit ${fE(jddEur(n, +m.val))} brut, en ${pd(m.date).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`
            : m.t === 'pp' && libMesure(n, 'pp') !== TYPES.pp.lib
              ? `- une rémunération variable individuelle (${libMesure(n, 'pp')}) de ${fE(+m.val)}, versée en ${pd(m.date).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`
              : `- une ${lc(TYPES[m.t].lib)} de ${fE(+m.val)}, versée en ${pd(m.date).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`,
  );
  const perenne = ok.some((m) => m.t === 'nr' || m.t === 'gf' || m.t === 'ai');
  const gain = ok.reduce((a, m) => a + deltaFull(m), 0);
  const body = ok.length
    ? `Dans le cadre de la ${cn}, les mesures suivantes ont été retenues pour vous :\n${lines.join('\n')}` +
      (perenne
        ? `\n\nVotre salaire fixe annuel brut passe de ${fE(e.fixe)} à ${fE(e.fixe + gain)} une fois ces mesures appliquées.`
        : '')
    : `Dans le cadre de la ${cn}, aucune mesure individuelle n’a été retenue pour vous cette année.`;
  const why = ok.length
    ? '[Ajoutez ici ce qui a motivé ces décisions.]'
    : '[Expliquez ici ce qui a guidé cette décision et ce qui pourrait la faire évoluer.]';
  return `Entretien d’annonce, ${cn}\n${e.nom} (NNI ${e.nni}), ${e.poste}\n\nBonjour ${first(e.nom)},\n\n${body}\n\n${why}`;
}

/** Ouvre le texte d'annonce, modifiable, à copier. */
export function prepareAnnonce(n: string) {
  const ms = liveMeasures(n),
    wait = ms.filter((m) => m.st !== 'validee').length;
  openModal({
    title: `Annonce à ${EMP[n].nom}`,
    text: wait
      ? `${wait} mesure${wait > 1 ? 's sont' : ' est'} encore en validation : ${wait > 1 ? 'elles n’apparaissent' : 'elle n’apparaît'} pas dans ce texte.`
      : 'Relisez et complétez le texte avant de le copier. Rien n’est envoyé au salarié.',
    label: 'Texte de l’entretien',
    value: annonceText(n),
    tall: true,
    ok: 'Copier le texte',
    onOk: (v) => {
      copy(v, 'Texte de l’annonce copié.');
      return true;
    },
  });
}
