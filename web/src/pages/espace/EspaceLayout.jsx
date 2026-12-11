import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import {
  IconeDeconnexion, IconeEquipe, IconeFormations, IconeParametres, IconeProfil,
  IconePlus, IconeSitePublic, IconeTableauDeBord,
} from '../../composants/IconesEspace.jsx'

// Titre affiché dans la barre du haut, selon l'adresse.
function titreDeLaPage(pathname) {
  if (pathname.startsWith('/espace/formations')) return 'Mes formations'
  if (pathname.startsWith('/espace/membres')) return 'Membres'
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
  const [aTraiter, setATraiter] = useState(null) // nombre de candidatures en attente (admins)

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

  // Admins : nombre de candidatures en attente, affiché dans la barre du haut.
  // Recalculé à chaque changement de page, pour suivre les candidatures qu'on vient de traiter.
  const estAdmin = utilisateur?.role === 'admin' && utilisateur?.email_verifie === 1
  useEffect(() => {
    if (!estAdmin) return
    fetch('/api/admin/formations')
      .then((reponse) => (reponse.ok ? reponse.json() : []))
      .then((formations) => setATraiter(formations.reduce((total, f) => total + f.candidatures_en_attente, 0)))
      .catch(() => {})
  }, [estAdmin, pathname])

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
          {/* Tout le monde a « Mes formations » ; le contenu dépend du rôle (voir MesFormations.jsx). */}
          <NavLink to="/espace/formations"><IconeFormations /> Mes formations</NavLink>
          {admin && <NavLink to="/espace/membres"><IconeEquipe /> Membres</NavLink>}
          {superAdmin && <NavLink to="/espace/parametres"><IconeParametres /> Paramètres</NavLink>}
        </nav>

        {/* margin-top: auto (voir index.css) pousse ce bouton tout en bas de la colonne. */}
        <button className="deconnexion-colonne" onClick={seDeconnecter}>
          <IconeDeconnexion /> Se déconnecter
        </button>
      </aside>

      <div className="zone-espace">
        <header className="barre-espace">
          <h2 className="titre-barre">{titreDeLaPage(pathname)}</h2>
          {/* Actions rapides des admins, juste avant l'avatar. */}
          {admin && (
            <div className="actions-barre">
              <Link to="/espace/formations" className="a-traiter-barre" title="Candidatures en attente">
                <span className="libelle">À traiter</span>
                <span className={`compteur${aTraiter > 0 ? ' actif' : ''}`}>{aTraiter ?? '…'}</span>
              </Link>
              <Link to="/espace/formations/nouvelle" className="bouton-creer" title="Nouvelle formation">
                <IconePlus /> <span className="libelle">Nouvelle formation</span>
              </Link>
            </div>
          )}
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
          <NavLink to="/espace/formations" title="Mes formations" aria-label="Mes formations"><IconeFormations /></NavLink>
          {admin && <NavLink to="/espace/membres" title="Membres" aria-label="Membres"><IconeEquipe /></NavLink>}
          {superAdmin && <NavLink to="/espace/parametres" title="Paramètres" aria-label="Paramètres"><IconeParametres /></NavLink>}
        </nav>
      </div>
    </div>
  )
}

export default EspaceLayout
