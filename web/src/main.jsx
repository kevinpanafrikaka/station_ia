import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
// Police Fraunces pour les titres : le fichier est livré avec l'app (pas d'appel à Google Fonts),
// ce qui marche même si un réseau bloque Google et ne transmet rien à un service extérieur.
import '@fontsource-variable/fraunces'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* BrowserRouter permet de changer de page sans recharger tout le site */}
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
