import '@fontsource-variable/archivo/wght.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { Acces } from './views/Acces';
import { load } from './state/model';
import { DEMO_PUBLIQUE, connecte, ouvrirSession } from './state/session';
import './styles.css';

load();
const root = createRoot(document.getElementById('root')!);

ouvrirSession().then((s) => {
  if (s.k === 'redirection') return;
  root.render(<StrictMode>{s.k === 'demo' || s.k === 'connecte' ? <App /> : <Acces etat={s} />}</StrictMode>);
});

// Ne pas restaurer une page authentifiée depuis le cache de navigation après déconnexion.
window.addEventListener('pageshow', (event) => {
  if (event.persisted && (DEMO_PUBLIQUE || connecte())) location.reload();
});
