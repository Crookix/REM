import { daysBetween, today } from '../domain/calendar';
import { fL, pd } from '../domain/format';
import type { Campaign } from '../domain/types';
import { etapeLib, phase, type CampDate } from '../state/model';

const MS: [CampDate, string][] = [
  ['ouv', 'Ouverture'],
  ['trans', 'Transmission'],
  ['arb', 'Validation finale'],
  ['clo', 'Clôture indicative'],
];

const short = (s: string) => pd(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const days = (n: number) => (n === 0 ? 'aujourd’hui' : n === 1 ? 'demain' : `dans ${n} jours`);

/** Où en est la campagne, en une phrase. */
export function phaseText(c: Campaign): string {
  const t = today();
  switch (phase(c)) {
    case 'preparation':
      return `En préparation. Ouverture de la saisie prévue le ${fL(c.ouv)}.`;
    case 'saisie':
      return `Saisie ouverte. Transmission avant le ${fL(c.trans)}, ${days(daysBetween(t, c.trans))}.`;
    case 'validation':
      return `Validation des dossiers en cours, validation finale avant le ${fL(c.arb)}, ${days(daysBetween(t, c.arb))}.`;
    case 'annonces':
      return `Période des annonces. Clôture manuelle par les RH${c.clo ? ' (date indicative : ' + fL(c.clo) + ')' : ''}.`;
    default:
      return 'Campagne clôturée : consultation et exports seulement.';
  }
}

function span(c: Campaign) {
  const a = pd(c.ouv).getTime(),
    b = pd(c.clo || c.arb).getTime(),
    pc = (iso: string) => Math.max(0, Math.min(100, ((pd(iso).getTime() - a) / (b - a || 1)) * 100));
  return { a, b, pc };
}

/**
 * Frise de campagne : une graduation par semaine, les quatre jalons, une aiguille sur aujourd'hui.
 * Même langage que les jauges d'enveloppe (un cran par NR).
 */
export function Ruler({ c }: { c: Campaign }) {
  const { a, b, pc } = span(c),
    t = today(),
    now = pc(t),
    weeks: number[] = [];
  for (let d = a + 7 * 864e5; d < b; d += 7 * 864e5) weeks.push(((d - a) / (b - a)) * 100);
  const markers = MS.filter(([k]) => !!c[k]);
  const label = `Calendrier de ${c.nom} : ${[
    ...MS.map(([k, l]) => `${etapeLib(k, c, l)}${c[k] ? " le " + fL(c[k]) : " à définir"}`),
    ...(c.jalons || []).map((j) => `${j.lib} le ${fL(j.date)}`),
  ].join(', ')}. Aujourd’hui : ${fL(t)}.`;
  return (
    <div className="ruler" role="img" aria-label={label}>
      <div className="ruler-t">
        <div className="ruler-done" style={{ width: now + '%' }} />
        {weeks.map((w) => (
          <i key={w} className="ruler-wk" style={{ left: w + '%' }} />
        ))}
        {MS.slice(1, 3).map(([k]) => (
          <i key={k} className="ruler-ph" style={{ left: pc(c[k] as string) + '%' }} />
        ))}
        {(c.jalons || []).map((j) => (
          <i key={j.id} className="ruler-jl" style={{ left: pc(j.date) + '%' }} title={`${j.lib}, ${fL(j.date)}`} />
        ))}
        {markers.map(([k, l], i) => (
          <span
            key={k}
            className={'ruler-ms' + (i === markers.length - 1 ? ' end' : '')}
            style={{ left: (i === markers.length - 1 ? 100 : pc(c[k] as string)) + '%' }}
          >
            <b>{etapeLib(k, c, l)}</b>
            {short(c[k] as string)}
          </span>
        ))}
        <div className={'ruler-now' + (now > 88 ? ' end' : now < 8 ? ' start' : '')} style={{ left: now + '%' }}>
          <span>Aujourd’hui</span>
        </div>
      </div>
      <div className="ruler-axis" />
    </div>
  );
}

/** Version compacte de la frise, pour la barre du haut. */
export function MiniRuler({ c }: { c: Campaign }) {
  const { pc } = span(c);
  return (
    <div className="mini">
      <span className="mini-t" aria-hidden="true">
        <i style={{ width: pc(today()) + '%' }} />
        <s style={{ left: pc(c.trans) + '%' }} />
        <s style={{ left: pc(c.arb) + '%' }} />
        <em style={{ left: pc(today()) + '%' }} />
      </span>
      <span>
        <b>{c.nom}</b>. {phaseText(c)}
      </span>
    </div>
  );
}
