import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'

const LIBELLES_ROLES = { admin: 'Administrateur', formateur: 'Formateur', apprenant: 'Apprenant' }

// Titre affiché dans la barre du haut, selon l'adresse.
function titreDeLaPage(pathname) {
  if (pathname.startsWith('/espace/formations')) return 'Formations'
  if (pathname.startsWith('/espace/equipe')) return 'Équipe'
  return 'Tableau de bord'
}

// Mise en page de l'espace connecté (remplace la navbar et le pied de page publics) :
// - à gauche, le menu bleu nuit sur toute la hauteur de l'écran ;
// - à droite, une barre du haut (titre + personne connectée) puis le contenu (<Outlet />).
// C'est ici, et seulement ici, qu'on vérifie qui est connecté.
function EspaceLayout() {
  const [utilisateur, setUtilisateur] = useState(undefined) // undefined = on ne sait pas encore
  const [version, setVersion] = useState(0) // version + 1 = recharger l'utilisateur
  const [menuOuvert, setMenuOuvert] = useState(false) // menu ouvert sur téléphone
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

  if (utilisateur === undefined) return <p className="chargement-espace">Chargement…</p>
  if (utilisateur === null) return <Navigate to="/connexion" replace />

  const verifie = utilisateur.email_verifie === 1
  const admin = utilisateur.role === 'admin' && verifie
  const superAdmin = admin && utilisateur.super_admin === 1
  const role = utilisateur.super_admin === 1 ? 'Super admin' : LIBELLES_ROLES[utilisateur.role]
  const initiales = `${utilisateur.prenom[0] ?? ''}${utilisateur.nom[0] ?? ''}`.toUpperCase()

  return (
    <div className="espace">
      {/* Menu de gauche. Sur téléphone, il est caché hors de l'écran
          et glisse par-dessus le contenu quand on appuie sur ☰ (classe "ouvert"). */}
      <aside className={menuOuvert ? 'menu-espace ouvert' : 'menu-espace'}>
        <img className="logo-espace" src="/logo-station-ia-blanc.png" alt="Station IA – Institut Français de Guinée" />

        {/* "end" : « Tableau de bord » n'est actif que sur /espace exactement. */}
        <nav>
          <NavLink to="/espace" end>Tableau de bord</NavLink>
          {admin && <NavLink to="/espace/formations">Formations</NavLink>}
          {admin && <span className="lien-bientot" title="Prochaine étape">Candidatures <em>bientôt</em></span>}
          {superAdmin && <NavLink to="/espace/equipe">Équipe</NavLink>}
        </nav>

        {/* margin-top: auto (voir index.css) pousse ce bloc tout en bas du menu. */}
        <div className="bas-menu">
          <Link to="/" className="lien-site">← Voir le site public</Link>
          <button className="bouton-deconnexion" onClick={seDeconnecter}>Se déconnecter</button>
        </div>
      </aside>

      {/* Voile sombre derrière le menu ouvert sur téléphone : un appui dessus le referme. */}
      {menuOuvert && <div className="voile" onClick={() => setMenuOuvert(false)} />}

      <div className="zone-espace">
        <header className="barre-espace">
          {/* Bouton visible seulement sur téléphone (voir index.css) */}
          <button
            className="bouton-menu-espace"
            onClick={() => setMenuOuvert(true)}
            aria-label="Ouvrir le menu"
            aria-expanded={menuOuvert}
          >
            ☰
          </button>
          <h2 className="titre-barre">{titreDeLaPage(pathname)}</h2>
          {/* Seulement l'avatar (choix de Kevin). Le nom et le rôle s'affichent au survol (title). */}
          <span
            className="avatar"
            title={`${utilisateur.prenom} ${utilisateur.nom} – ${role}`}
            aria-label={`${utilisateur.prenom} ${utilisateur.nom}, ${role}`}
          >
            {initiales}
          </span>
        </header>

        <main className="contenu-espace">
          {/* Chaque page de l'espace reçoit l'utilisateur et une fonction pour le recharger,
              grâce à useOutletContext() : plus besoin que chaque page appelle /api/auth/moi. */}
          <Outlet context={{ utilisateur, recharger: () => setVersion(version + 1) }} />
        </main>
      </div>
    </div>
  )
}

export default EspaceLayout
