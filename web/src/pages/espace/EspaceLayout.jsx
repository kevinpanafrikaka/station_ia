import { useEffect, useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'

const LIBELLES_ROLES = { admin: 'Administrateur', formateur: 'Formateur', apprenant: 'Apprenant' }

// Mise en page commune à toutes les pages /espace/... :
// un menu à gauche, et à droite la page demandée (l'<Outlet />).
// C'est ici, et seulement ici, qu'on vérifie qui est connecté.
function EspaceLayout() {
  const [utilisateur, setUtilisateur] = useState(undefined) // undefined = on ne sait pas encore
  const [version, setVersion] = useState(0) // version + 1 = recharger l'utilisateur
  const [menuOuvert, setMenuOuvert] = useState(false) // menu replié sur téléphone
  const { pathname } = useLocation()
  const naviguer = useNavigate()

  useEffect(() => {
    fetch('/api/auth/moi')
      .then((reponse) => (reponse.ok ? reponse.json() : null))
      .then(setUtilisateur)
      .catch(() => setUtilisateur(null))
  }, [version])

  // Sur téléphone, on referme le menu dès qu'on change de page.
  const [pageMenu, setPageMenu] = useState(pathname)
  if (pageMenu !== pathname) {
    setPageMenu(pathname)
    setMenuOuvert(false)
  }

  async function seDeconnecter() {
    await fetch('/api/auth/deconnexion', { method: 'POST' })
    naviguer('/connexion')
  }

  if (utilisateur === undefined) return <p>Chargement…</p>
  if (utilisateur === null) return <Navigate to="/connexion" replace />

  const verifie = utilisateur.email_verifie === 1
  const admin = utilisateur.role === 'admin' && verifie
  const superAdmin = admin && utilisateur.super_admin === 1

  return (
    <div className="espace">
      <aside className="menu-espace">
        {/* Bouton visible seulement sur téléphone (voir index.css) */}
        <button
          className="bouton-menu-espace"
          onClick={() => setMenuOuvert(!menuOuvert)}
          aria-expanded={menuOuvert}
        >
          {menuOuvert ? '✕' : '☰'} Menu de l'espace
        </button>

        <div className={menuOuvert ? 'contenu-menu ouvert' : 'contenu-menu'}>
          <div className="profil">
            <strong>{utilisateur.prenom} {utilisateur.nom}</strong>
            <span>{utilisateur.super_admin === 1 ? 'Super admin' : LIBELLES_ROLES[utilisateur.role]}</span>
          </div>

          {/* "end" : « Tableau de bord » n'est actif que sur /espace exactement. */}
          <nav>
            <NavLink to="/espace" end>Tableau de bord</NavLink>
            {admin && <NavLink to="/espace/formations">Formations</NavLink>}
            {admin && <span className="lien-bientot" title="Prochaine étape">Candidatures <em>bientôt</em></span>}
            {superAdmin && <NavLink to="/espace/equipe">Équipe</NavLink>}
          </nav>

          <button className="bouton-deconnexion" onClick={seDeconnecter}>Se déconnecter</button>
        </div>
      </aside>

      <section className="contenu-espace">
        {/* Chaque page de l'espace reçoit l'utilisateur et une fonction pour le recharger,
            grâce à useOutletContext() : plus besoin que chaque page appelle /api/auth/moi. */}
        <Outlet context={{ utilisateur, recharger: () => setVersion(version + 1) }} />
      </section>
    </div>
  )
}

export default EspaceLayout
