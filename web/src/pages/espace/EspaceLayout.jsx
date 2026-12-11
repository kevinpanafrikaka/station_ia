import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import {
  IconeCandidatures, IconeDeconnexion, IconeEquipe, IconeFormations, IconeParametres, IconeProfil,
  IconeSitePublic, IconeTableauDeBord,
} from '../../composants/IconesEspace.jsx'

// Titre affiché dans la barre du haut, selon l'adresse.
function titreDeLaPage(pathname) {
  if (pathname.startsWith('/espace/formations')) return 'Formations'
  if (pathname.startsWith('/espace/candidatures')) return 'Candidatures'
  if (pathname.startsWith('/espace/personnel')) return 'Personnel'
  if (pathname.startsWith('/espace/profil')) return 'Profil'
  if (pathname.startsWith('/espace/parametres')) return 'Paramètres'
  return 'Tableau de bord'
}

// Mise en page de l'espace connecté (remplace la navbar et le pied de page publics) :
// - à gauche, le menu bleu nuit sur toute la hauteur de l'écran ;
// - à droite, une barre du haut (titre + personne connectée) puis le contenu (<Outlet />).
// C'est ici, et seulement ici, qu'on vérifie qui est connecté.
function EspaceLayout() {
  const [utilisateur, setUtilisateur] = useState(undefined) // undefined = on ne sait pas encore
  const [version, setVersion] = useState(0) // version + 1 = recharger l'utilisateur
  const [menuProfil, setMenuProfil] = useState(false) // menu déroulant de l'avatar ouvert ?
  const zoneProfil = useRef(null) // l'élément qui contient l'avatar et son menu
  const { pathname } = useLocation()
  const naviguer = useNavigate()

  // Quand le menu est ouvert : un clic en dehors, ou la touche Échap, le referme.
  // On n'écoute ces événements QUE pendant que le menu est ouvert,
  // et la fonction renvoyée (« nettoyage ») retire les écouteurs à la fermeture.
  useEffect(() => {
    if (!menuProfil) return
    function clicDehors(evenement) {
      if (zoneProfil.current && !zoneProfil.current.contains(evenement.target)) setMenuProfil(false)
    }
    function touche(evenement) {
      if (evenement.key === 'Escape') setMenuProfil(false)
    }
    document.addEventListener('mousedown', clicDehors)
    document.addEventListener('keydown', touche)
    return () => {
      document.removeEventListener('mousedown', clicDehors)
      document.removeEventListener('keydown', touche)
    }
  }, [menuProfil])

  // Quand on change de page (par exemple après un clic sur « Profil »), le menu se referme.
  const [pageMenu, setPageMenu] = useState(pathname)
  if (pageMenu !== pathname) {
    setPageMenu(pathname)
    setMenuProfil(false)
  }

  useEffect(() => {
    fetch('/api/auth/moi')
      .then((reponse) => (reponse.ok ? reponse.json() : null))
      .then(setUtilisateur)
      .catch(() => setUtilisateur(null))
  }, [version])

  async function seDeconnecter() {
    await fetch('/api/auth/deconnexion', { method: 'POST' })
    naviguer('/connexion')
  }

  if (utilisateur === undefined) return <p className="chargement-espace">Chargement…</p>
  if (utilisateur === null) return <Navigate to="/connexion" replace />
  // Email pas encore confirmé : pas d'accès à l'application, retour à la carte de vérification.
  if (utilisateur.email_verifie !== 1) return <Navigate to="/verification" replace />

  const admin = utilisateur.role === 'admin'
  const superAdmin = admin && utilisateur.super_admin === 1
  const initiales = `${utilisateur.prenom[0] ?? ''}${utilisateur.nom[0] ?? ''}`.toUpperCase()

  return (
    <div className="espace">
      {/* Menu de gauche (ordinateur et tablette). Sur téléphone, il est caché :
          ses liens deviennent des icônes dans la barre du haut (voir plus bas). */}
      <aside className="menu-espace">
        <img className="logo-espace" src="/logo-station-ia-blanc.png" alt="Station IA – Institut Français de Guinée" />

        {/* "end" : « Tableau de bord » n'est actif que sur /espace exactement. */}
        <nav>
          <NavLink to="/espace" end><IconeTableauDeBord /> Tableau de bord</NavLink>
          {admin && <NavLink to="/espace/formations"><IconeFormations /> Formations</NavLink>}
          {admin && <NavLink to="/espace/candidatures"><IconeCandidatures /> Candidatures</NavLink>}
          {superAdmin && <NavLink to="/espace/personnel"><IconeEquipe /> Personnel</NavLink>}
        </nav>

        {/* margin-top: auto (voir index.css) pousse ce bouton tout en bas de la colonne. */}
        <button className="deconnexion-colonne" onClick={seDeconnecter}>
          <IconeDeconnexion /> Se déconnecter
        </button>
      </aside>

      <div className="zone-espace">
        <header className="barre-espace">
          <h2 className="titre-barre">{titreDeLaPage(pathname)}</h2>
          {/* L'avatar est un bouton : il ouvre le menu déroulant du profil. */}
          <div className="zone-profil" ref={zoneProfil}>
            <button
              className="avatar"
              onClick={() => setMenuProfil(!menuProfil)}
              aria-haspopup="menu"
              aria-expanded={menuProfil}
              aria-label={`Menu de ${utilisateur.prenom} ${utilisateur.nom}`}
            >
              {initiales}
            </button>

            {menuProfil && (
              <div className="menu-profil" role="menu">
                <Link to="/espace/profil" role="menuitem"><IconeProfil /> Profil</Link>
                {superAdmin && <Link to="/espace/parametres" role="menuitem"><IconeParametres /> Paramètres</Link>}
                <Link to="/" role="menuitem"><IconeSitePublic /> Voir le site</Link>
                <button className="deconnexion" onClick={seDeconnecter} role="menuitem">
                  <IconeDeconnexion /> Se déconnecter
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="contenu-espace">
          {/* Chaque page de l'espace reçoit l'utilisateur et une fonction pour le recharger,
              grâce à useOutletContext() : plus besoin que chaque page appelle /api/auth/moi. */}
          <Outlet context={{ utilisateur, recharger: () => setVersion(version + 1) }} />
        </main>

        {/* Téléphone seulement (voir index.css) : barre fixée en BAS de l'écran, avec les pages en icônes.
            « Voir le site » et « Se déconnecter » sont dans le menu de l'avatar.
            title = bulle d'aide, aria-label = nom lu par les lecteurs d'écran. */}
        <nav className="icones-espace">
          <NavLink to="/espace" end title="Tableau de bord" aria-label="Tableau de bord"><IconeTableauDeBord /></NavLink>
          {admin && <NavLink to="/espace/formations" title="Formations" aria-label="Formations"><IconeFormations /></NavLink>}
          {admin && <NavLink to="/espace/candidatures" title="Candidatures" aria-label="Candidatures"><IconeCandidatures /></NavLink>}
          {superAdmin && <NavLink to="/espace/personnel" title="Personnel" aria-label="Personnel"><IconeEquipe /></NavLink>}
        </nav>
      </div>
    </div>
  )
}

export default EspaceLayout
