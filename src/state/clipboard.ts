import { notify } from './ui';

/** Copie un texte et le confirme par un message. */
export function copy(txt: string, msg?: string) {
  const done = () => notify(msg || 'Copié dans le presse-papiers.');
  try {
    navigator.clipboard
      .writeText(txt)
      .then(done, () => notify('Copie refusée par le navigateur. Sélectionnez le texte de l’aperçu.'));
  } catch {
    notify('Copie indisponible ici.');
  }
}
