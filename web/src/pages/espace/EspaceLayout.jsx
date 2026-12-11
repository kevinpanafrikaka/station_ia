import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import {
  IconeCandidatures, IconeDeconnexion, IconeEquipe, IconeFormations, IconeSitePublic, IconeTableauDeBord,
} from '../../composants/IconesEspace.jsx'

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
  const { pathname } = useLocation()
  const naviguer = useNavigate()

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

  const verifie = utilisateur.email_verifie === 1
  const admin = utilisateur.role === 'admin' && verifie
  const superAdmin = admin && utilisateur.super_admin === 1
  const role = utilisateur.super_admin === 1 ? 'Super admin' : LIBELLES_ROLES[utilisateur.role]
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
          {admin && <span className="lien-bientot" title="Prochaine étape"><IconeCandidatures /> Candidatures <em>bientôt</em></span>}
          {superAdmin && <NavLink to="/espace/equipe"><IconeEquipe /> Équipe</NavLink>}
        </nav>

        {/* margin-top: auto (voir index.css) pousse ce bloc tout en bas du menu. */}
        <div className="bas-menu">
          <Link to="/" className="lien-site"><IconeSitePublic /> Voir le site public</Link>
          <button className="bouton-deconnexion" onClick={seDeconnecter}><IconeDeconnexion /> Se déconnecter</button>
        </div>
      </aside>

      <div className="zone-espace">
        <header className="barre-espace">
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

        {/* Téléphone seulement (voir index.css) : barre fixée en BAS de l'écran, avec les liens du menu en icônes.
            title = bulle d'aide, aria-label = nom lu par les lecteurs d'écran. */}
        <nav className="icones-espace">
          <NavLink to="/espace" end title="Tableau de bord" aria-label="Tableau de bord"><IconeTableauDeBord /></NavLink>
          {admin && <NavLink to="/espace/formations" title="Formations" aria-label="Formations"><IconeFormations /></NavLink>}
          {superAdmin && <NavLink to="/espace/equipe" title="Équipe" aria-label="Équipe"><IconeEquipe /></NavLink>}
          <Link to="/" title="Voir le site public" aria-label="Voir le site public"><IconeSitePublic /></Link>
          <button onClick={seDeconnecter} title="Se déconnecter" aria-label="Se déconnecter"><IconeDeconnexion /></button>
        </nav>
      </div>
    </div>
  )
}

export default EspaceLayout
