import { Link, Route, Routes } from 'react-router'
import Catalogue from './pages/Catalogue.jsx'
import Connexion from './pages/Connexion.jsx'
import PremierAdmin from './pages/PremierAdmin.jsx'
import Espace from './pages/Espace.jsx'

// Structure commune à toutes les pages : barre de navigation, contenu, pied de page.
// <Routes> choisit la page à afficher selon l'adresse (c'est le "routeur" côté navigateur).
function App() {
  return (
    <>
      <header className="navbar">
        <Link to="/" className="marque">Station IA</Link>
        <nav>
          <Link to="/">Formations</Link>
          <Link to="/espace">Mon espace</Link>
        </nav>
      </header>

      <main>
        <Routes>
          <Route path="/" element={<Catalogue />} />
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
