import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router'
import Accueil from './pages/Accueil.jsx'
import Catalogue from './pages/Catalogue.jsx'
import Connexion from './pages/Connexion.jsx'
import PremierAdmin from './pages/PremierAdmin.jsx'
import Espace from './pages/Espace.jsx'

// Structure commune à toutes les pages : barre de navigation, contenu, pied de page.
// <Routes> choisit la page à afficher selon l'adresse (c'est le "routeur" côté navigateur).
function App() {
  // null = pas connecté ; un objet = la personne connectée.
  const [utilisateur, setUtilisateur] = useState(null)
  // L'adresse actuelle. Elle change quand on navigue (ex. après connexion ou déconnexion).
  const { pathname } = useLocation()

  // À chaque changement de page, on redemande à l'API qui est connecté,
  // pour que le bouton de droite affiche « Se connecter » ou « Mon espace ».
  useEffect(() => {
    fetch('/api/auth/moi')
      .then((reponse) => (reponse.ok ? reponse.json() : null))
      .then((donnees) => setUtilisateur(donnees))
      .catch(() => setUtilisateur(null))
  }, [pathname])

  return (
    <>
      <header className="navbar">
        {/* Le logo n'est PAS un lien (choix de Kevin). Le fichier est dans web/public/. */}
        <img className="marque" src="/logo-station-ia.png" alt="Station IA – Institut Français de Guinée" />

        {/* Les onglets. NavLink ajoute la classe "active" à l'onglet de la page affichée. */}
        <nav className="onglets">
          <NavLink to="/" end>Accueil</NavLink>
          <NavLink to="/formations">Formations</NavLink>
        </nav>

        {/* Le bouton d'action, séparé des onglets. */}
        {utilisateur ? (
          <Link to="/espace" className="bouton-nav">Mon espace</Link>
        ) : (
          <Link to="/connexion" className="bouton-nav">Se connecter</Link>
        )}
      </header>

      <main>
        <Routes>
          <Route path="/" element={<Accueil />} />
          <Route path="/formations" element={<Catalogue />} />
          <Route path="/connexion" element={<Connexion />} />
          <Route path="/premier-admin" element={<PremierAdmin />} />
          <Route path="/espace" element={<Espace />} />
          <Route path="*" element={<p>Page introuvable.</p>} />
        </Routes>
      </main>

      <footer className="pied">
        Station IA ·{' '}
        <a href="https://institutfrancais-guinee.fr/" target="_blank" rel="noreferrer">
          Institut Français de Guinée
        </a>
      </footer>
    </>
  )
}

export default App
