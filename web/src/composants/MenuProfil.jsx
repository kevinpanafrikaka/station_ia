import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { IconeDeconnexion, IconeProfil, IconeSitePublic } from './IconesEspace.jsx'

// Ici, un super admin est affiché « Admin » (choix de Kevin) : la différence se voit
// dans le menu (onglet Paramètres) et sur la page Membres.
function libelleRole(utilisateur) {
  return { admin: 'Admin', formateur: 'Formateur', apprenant: 'Apprenant' }[utilisateur.role]
}

// Le bouton du profil et son menu (Profil, Voir le site, Se déconnecter).
// Il existe en deux versions :
// - « colonne » (ordinateur) : en bas du menu bleu, avec initiales + prénom + rôle ; le menu s'ouvre vers le HAUT ;
// - « mobile » (téléphone) : l'avatar seul, dernier élément de la barre du bas ; le menu s'ouvre vers le haut.
// Le CSS affiche l'une ou l'autre selon la largeur de l'écran.
function MenuProfil({ utilisateur, variante, seDeconnecter }) {
  const [ouvert, setOuvert] = useState(false)
  const zone = useRef(null) // l'élément qui contient le bouton et son menu
  const { pathname } = useLocation()

  // Quand le menu est ouvert : un clic en dehors, ou la touche Échap, le referme.
  // On n'écoute ces événements QUE pendant que le menu est ouvert,
  // et la fonction renvoyée (« nettoyage ») retire les écouteurs à la fermeture.
  useEffect(() => {
    if (!ouvert) return
    function clicDehors(evenement) {
      if (zone.current && !zone.current.contains(evenement.target)) setOuvert(false)
    }
    function touche(evenement) {
      if (evenement.key === 'Escape') setOuvert(false)
    }
    document.addEventListener('mousedown', clicDehors)
    document.addEventListener('keydown', touche)
    return () => {
      document.removeEventListener('mousedown', clicDehors)
      document.removeEventListener('keydown', touche)
    }
  }, [ouvert])

  // Quand on change de page (par exemple après un clic sur « Profil »), le menu se referme.
  const [page, setPage] = useState(pathname)
  if (page !== pathname) {
    setPage(pathname)
    setOuvert(false)
  }

  const initiales = `${utilisateur.prenom[0] ?? ''}${utilisateur.nom[0] ?? ''}`.toUpperCase()

  return (
    <div className={`zone-profil ${variante}`} ref={zone}>
      <button
        className={variante === 'colonne' ? 'bouton-profil-colonne' : 'avatar'}
        onClick={() => setOuvert(!ouvert)}
        aria-haspopup="menu"
        aria-expanded={ouvert}
        aria-label={`Menu de ${utilisateur.prenom} ${utilisateur.nom}`}
      >
        {variante === 'colonne' ? (
          <>
            <span className="avatar" aria-hidden="true">{initiales}</span>
            {/* Prénom et rôle sur une seule ligne : « Kevin · Admin » */}
            <span className="identite">
              <strong>{utilisateur.prenom}</strong>
              <span className="role"> · {libelleRole(utilisateur)}</span>
            </span>
            {/* Petite flèche : tournée quand le menu est ouvert (voir index.css). */}
            <svg className="chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m18 15-6-6-6 6" />
            </svg>
          </>
        ) : (
          initiales
        )}
      </button>

      {ouvert && (
        <div className="menu-profil" role="menu">
          <Link to="/espace/profil" role="menuitem"><IconeProfil /> Profil</Link>
          <Link to="/" role="menuitem"><IconeSitePublic /> Voir le site</Link>
          <button className="deconnexion" onClick={seDeconnecter} role="menuitem">
            <IconeDeconnexion /> Se déconnecter
          </button>
        </div>
      )}
    </div>
  )
}

export default MenuProfil
