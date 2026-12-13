import type { EtatSession } from '../state/session';

/** Page affichée quand le serveur refuse l'accès ou ne répond pas comme prévu. */
export function Acces({ etat }: { etat: EtatSession }) {
  const refuse = etat.k === 'refuse';
  return (
    <main className="acces" id="main">
      <h1>{refuse ? 'Votre accès à REM n’est pas encore ouvert' : 'REM ne peut pas vous identifier'}</h1>
      {refuse ? (
        <>
          <p>
            Vous êtes bien connecté{etat.nom ? `, ${etat.nom}` : ''}, mais aucun profil REM n’est rattaché à votre NNI{' '}
            <b>{etat.nni}</b>.
          </p>
          <p>Demandez à votre correspondant RH de vous habiliter, en lui donnant ce NNI.</p>
        </>
      ) : (
        <>
          <p>Le serveur n’a pas transmis votre identité. Rechargez la page dans quelques instants.</p>
          <p>Si le problème continue, signalez-le à l’équipe qui héberge REM.</p>
        </>
      )}
      <p>
        <button className="btn pri" onClick={() => location.reload()}>
          Recharger la page
        </button>
      </p>
    </main>
  );
}
