import { useState } from 'react';
import { seDeconnecter, type EtatSession } from '../state/session';

/** Page affichée quand le serveur refuse l'accès ou ne répond pas comme prévu. */
export function Acces({ etat }: { etat: EtatSession }) {
  const refuse = etat.k === 'refuse';
  const [msg, setMsg] = useState('');
  const copier = () => {
    if (etat.k !== 'refuse') return;
    try {
      navigator.clipboard.writeText(etat.nni).then(
        () => setMsg('NNI copié.'),
        () => setMsg('Copie refusée par le navigateur : notez le NNI affiché.'),
      );
    } catch {
      setMsg('Copie indisponible ici : notez le NNI affiché.');
    }
  };
  return (
    <main className="acces" id="main">
      <h1>{refuse ? 'Votre accès à REMCO n’est pas encore ouvert' : 'REMCO ne peut pas vous identifier'}</h1>
      {etat.k === 'refuse' ? (
        <>
          <p>
            Vous êtes bien connecté{etat.nom ? `, ${etat.nom}` : ''}, mais aucun profil REMCO n’est rattaché à votre NNI{' '}
            <b>{etat.nni}</b>.
          </p>
          <p>Demandez à votre correspondant RH de vous habiliter, en lui donnant ce NNI.</p>
          {etat.contactRh && (
            <p>
              Votre correspondant RH : <b>{etat.contactRh}</b>
            </p>
          )}
        </>
      ) : (
        <>
          <p>Le serveur n’a pas transmis votre identité. Rechargez la page dans quelques instants.</p>
          <p>Si le problème continue, signalez-le à l’équipe qui héberge REMCO.</p>
        </>
      )}
      <p className="acces-acts">
        {refuse && (
          <button className="btn" onClick={copier}>
            Copier mon NNI
          </button>
        )}
        <button className="btn pri" onClick={() => location.reload()}>
          Recharger la page
        </button>
        {refuse && (
          <button className="btn" onClick={() => void seDeconnecter().catch(() => setMsg("Déconnexion impossible. Réessayez."))}>
            Se déconnecter
          </button>
        )}
      </p>
      <p role="status" className="mut">
        {msg}
      </p>
    </main>
  );
}
