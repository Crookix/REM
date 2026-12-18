/** Un build public n'utilise jamais les données locales de la version de travail/RH. */
export const DEMO_PUBLIQUE = import.meta.env.VITE_DEMO_PUBLIQUE === '1';
export const CLE_ETAT = DEMO_PUBLIQUE ? 'rem-public-demo-v1' : 'rem-demo-v1';
