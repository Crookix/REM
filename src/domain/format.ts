const NF = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

/** Montant en euros arrondi à l'euro. */
export const fE = (n: number) => NF.format(Math.round(n)) + ' €';
/** Pourcentage à deux décimales au plus. */
export const fP = (n: number) => (Math.round(n * 100) / 100).toLocaleString('fr-FR') + ' %';
/** Date ISO (aaaa-mm-jj) en date locale, sans décalage de fuseau. */
export const pd = (s: string) => {
  const [a, b, c] = s.split('-').map(Number);
  return new Date(a, b - 1, c);
};
export const fL = (s?: string) =>
  s ? pd(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
/** Date ISO en toutes lettres pour un texte adressé au salarié : « 1er janvier 2027 », « 15 mars 2027 ». */
export const fLong = (s?: string) => {
  if (!s) return '';
  const d = pd(s);
  return d.getDate() === 1 ? '1er ' + d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) : fL(s);
};
export const fD = (s?: string) =>
  s ? pd(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
export const now = () =>
  new Date()
    .toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    .replace(',', '');
export const ini = (n: string) =>
  n
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2);
/** Durée en années, en toutes lettres. */
export const fAn = (y: number) =>
  y < 1 ? 'moins d’un an' : Math.floor(y) + (Math.floor(y) > 1 ? ' ans' : ' an');
/** Nombre saisi à la française (espaces, virgule). 0 si illisible. */
export const num = (v: unknown) => {
  const x = parseFloat(String(v).replace(/\s| /g, '').replace(',', '.'));
  return isNaN(x) ? 0 : x;
};
/** Normalise un libellé de colonne : sans accents, minuscules, alphanumérique. */
export const nrm = (x: unknown) =>
  String(x ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
export const frDec = (n: number) => String(n).replace('.', ',');
export const plural = (n: number, s = 's') => (n > 1 ? s : '');
/** Libellé en début de phrase passé en minuscule, sauf sigle : « Augmentation individuelle » devient « augmentation individuelle », « NR individuel » ne change pas. */
export const lc = (x: string) => (x.length > 1 && x[1] === x[1].toLowerCase() ? x[0].toLowerCase() + x.slice(1) : x);
