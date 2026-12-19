/**
 * Téléchargement des bordereaux et des faits générateurs en classeurs Excel (SheetJS, chargé à la demande).
 * Tout se fait dans le navigateur : rien n'est envoyé à un serveur.
 */
import type { Cell, FaitGenerateur, Feuille } from './bordereaux';

const largeurs = (rows: Cell[][]) =>
  rows[0]?.map((_, i) => ({ wch: Math.min(40, Math.max(8, ...rows.map((r) => String(r[i] ?? '').length + 2))) })) || [];

/** Lignes d'un bordereau : en-tête, colonnes, puis les salariés (ou « NÉANT »). */
export const lignesFeuille = (f: Feuille): Cell[][] => [
  ...f.entete.map((t) => [t]),
  [],
  f.cols,
  ...(f.rows.length ? f.rows : [['', '', 'NÉANT']]),
];

/** Un classeur, un onglet par bordereau. */
export async function telechargerBordereaux(fichier: string, feuilles: Feuille[]) {
  const X = await import('xlsx');
  const wb = X.utils.book_new();
  feuilles.forEach((f) => {
    const ws = X.utils.aoa_to_sheet(lignesFeuille(f));
    ws['!cols'] = largeurs([f.cols, ...f.rows]);
    X.utils.book_append_sheet(wb, ws, f.nom.slice(0, 31));
  });
  X.writeFile(wb, fichier + '.xlsx');
}

/** Un fichier par fait générateur, colonnes en texte pour garder les zéros et les dates AAAA-MM-JJ. */
export async function telechargerFG(fg: FaitGenerateur[]) {
  const X = await import('xlsx');
  for (const f of fg) {
    const wb = X.utils.book_new(),
      ws = X.utils.aoa_to_sheet([f.cols, ...(f.rows.length ? f.rows : [['', '', 'NEANT']])]);
    ws['!cols'] = largeurs([f.cols, ...f.rows]);
    X.utils.book_append_sheet(wb, ws, f.fichier.split('_')[0]);
    X.writeFile(wb, f.fichier + '.xlsx');
  }
}
