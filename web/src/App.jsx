import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router'
import PiedDePage from './PiedDePage.jsx'
import Invitation from './pages/Invitation.jsx'
import Membres from './pages/admin/Membres.jsx'
import Reserve from './composants/Reserve.jsx'
import MesFormations from './pages/espace/MesFormations.jsx'
import FicheFormation from './pages/admin/FicheFormation.jsx'
import DetailCandidature from './pages/admin/DetailCandidature.jsx'
import Accueil from './pages/Accueil.jsx'
import Catalogue from './pages/Catalogue.jsx'
import FormationPublique from './pages/FormationPublique.jsx'
import Verification from './pages/Verification.jsx'
import InscriptionCandidat from './pages/InscriptionCandidat.jsx'
import Connexion from './pages/Connexion.jsx'
import PremierAdmin from './pages/PremierAdmin.jsx'
import Espace from './pages/Espace.jsx'
import EspaceLayout from './pages/espace/EspaceLayout.jsx'
import Profil from './pages/espace/Profil.jsx'
import Parametres from './pages/espace/Parametres.jsx'

// Mise en page du SITE PUBLIC : barre de navigation, contenu, pied de page.
// La page demandée s'affiche à la place de <Outlet />.
// L'espace connecté (/espace) n'utilise PAS cette mise en page : il a la sienne (EspaceLayout).
function MiseEnPagePublique() {
  // null = pas connecté ; un objet = la personne connectée.
  const [utilisateur, setUtilisateur] = useState(null)
  // L'adresse actuelle. Elle change quand on navigue (ex. après connexion ou déconnexion).
  const { pathname } = useLocation()
  // Sur téléphone : le menu ☰ est-il ouvert ?
  const [menuOuvert, setMenuOuvert] = useState(false)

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

        {/* Bouton ☰ : visible seulement sur téléphone (voir index.css). */}
        <button
          className="bouton-menu"
          onClick={() => setMenuOuvert(!menuOuvert)}
          aria-expanded={menuOuvert}
          aria-controls="menu-principal"
          aria-label={menuOuvert ? 'Fermer le menu' : 'Ouvrir le menu'}
        >
          {menuOuvert ? '✕' : '☰'}
        </button>

        {/* Le menu : onglets + bouton d'action.
            Sur ordinateur, il est toujours visible ; sur téléphone, seulement si menuOuvert. */}
        {/* onClick sur le conteneur : un clic sur n'importe quel lien du menu le referme. */}
        <div
          id="menu-principal"
          className={menuOuvert ? 'menu ouvert' : 'menu'}
          onClick={() => setMenuOuvert(false)}
        >
          {/* NavLink ajoute la classe "active" à l'onglet de la page affichée. */}
          <nav className="onglets">
            <NavLink to="/" end>Accueil</NavLink>
            <NavLink to="/formations">Formations</NavLink>
          </nav>

          {utilisateur ? (
            <Link to="/espace" className="bouton-nav">Mon espace</Link>
          ) : (
            <Link to="/connexion" className="bouton-nav">Se connecter</Link>
          )}
        </div>
      </header>

      <main>
        <Outlet />
      </main>

      <PiedDePage />
    </>
  )
}

// <Routes> choisit la page à afficher selon l'adresse (c'est le "routeur" côté navigateur).
// Deux groupes de routes, chacun avec sa mise en page :
// - le site public, dans MiseEnPagePublique (navbar + pied de page) ;
// - l'espace connecté, dans EspaceLayout (menu bleu à gauche + barre du haut).
function App() {
  return (
    <Routes>
      {/* Route sans "path" : elle ne change pas l'adresse, elle sert seulement
          à envelopper toutes les pages publiques dans la même mise en page. */}
      <Route element={<MiseEnPagePublique />}>
        <Route path="/" element={<Accueil />} />
        <Route path="/formations" element={<Catalogue />} />
        <Route path="/formations/:slug" element={<FormationPublique />} />
        <Route path="/connexion" element={<Connexion />} />
        <Route path="/premier-admin" element={<PremierAdmin />} />
        <Route path="/invitation/:jeton" element={<Invitation />} />
        <Route path="/verification" element={<Verification />} />
        <Route path="/inscription/:jeton" element={<InscriptionCandidat />} />
        <Route path="*" element={<p>Page introuvable.</p>} />
      </Route>

      {/* Routes « imbriquées » : toutes les pages /espace/... s'affichent DANS
          EspaceLayout, à l'endroit de son <Outlet />. */}
      <Route path="/espace" element={<EspaceLayout />}>
        <Route index element={<Espace />} />
        <Route path="formations" element={<MesFormations />} />
        <Route path="formations/:id" element={<Reserve admin><FicheFormation /></Reserve>} />
        <Route path="formations/:id/candidatures/:candidatureId" element={<Reserve admin><DetailCandidature /></Reserve>} />
        <Route path="membres" element={<Reserve admin><Membres /></Reserve>} />
        {/* Anciennes adresses : on renvoie vers les nouvelles pages. */}
        <Route path="candidatures" element={<Navigate to="/espace/formations" replace />} />
        <Route path="personnel" element={<Navigate to="/espace/membres" replace />} />
        <Route path="profil" element={<Profil />} />
        <Route path="parametres" element={<Reserve superAdmin><Parametres /></Reserve>} />
      </Route>
    </Routes>
  )
}

export default App
