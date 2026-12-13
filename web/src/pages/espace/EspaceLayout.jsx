import { useEffect, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import {
  IconeEquipe, IconeFormations, IconeParametres, IconeEnveloppe, IconePlus, IconeTableauDeBord,
} from '../../composants/IconesEspace.jsx'
import MenuProfil from '../../composants/MenuProfil.jsx'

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
// - à droite, une barre du haut (titre + actions rapides) puis le contenu (<Outlet />).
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

  // Onglet « Mes formations » (la liste), pour un admin : la barre du haut affiche
  // le nombre de candidatures à traiter et le bouton « Nouvelle formation ».
  // Le nombre est rechargé à chaque arrivée sur la page.
  const surMesFormationsAdmin =
    utilisateur?.role === 'admin' && utilisateur?.email_verifie === 1 && pathname === '/espace/formations'
  const [aTraiter, setATraiter] = useState(null)
  useEffect(() => {
    if (!surMesFormationsAdmin) return
    fetch('/api/admin/formations')
      .then((reponse) => (reponse.ok ? reponse.json() : []))
      .then((formations) => setATraiter(formations.reduce((total, f) => total + f.candidatures_en_attente, 0)))
      .catch(() => {})
  }, [surMesFormationsAdmin])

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

  return (
    <div className="espace">
      {/* Menu de gauche (ordinateur et tablette). Sur téléphone, il est caché :
          ses liens deviennent des icônes dans la barre du bas (voir plus bas). */}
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

        {/* Tout en bas de la colonne : la personne connectée (photo + prénom).
            Un clic ouvre le menu Profil / Voir le site / Se déconnecter. */}
        <MenuProfil utilisateur={utilisateur} variante="colonne" seDeconnecter={seDeconnecter} />
      </aside>

      <div className="zone-espace">
        <header className="barre-espace">
          <h2 className="titre-barre">{titreDeLaPage(pathname)}</h2>
          {surMesFormationsAdmin && (
            <div className="actions-barre">
              {/* Le compteur n'apparaît que s'il y a des candidatures à traiter.
                  Sans texte (choix de Kevin) : une enveloppe et le chiffre. Le sens est donné
                  au survol (title) et aux lecteurs d'écran (aria-label).
                  Un clic affiche directement les formations concernées (filtre « À traiter »). */}
              {aTraiter > 0 && (
                <Link
                  to="/espace/formations?candidatures=a_traiter"
                  className="compteur-barre"
                  title={`${aTraiter} candidature(s) à traiter`}
                  aria-label={`${aTraiter} candidature(s) à traiter`}
                >
                  <IconeEnveloppe /> {aTraiter}
                </Link>
              )}
              <Link to="/espace/formations/nouvelle" className="bouton-creer" aria-label="Nouvelle formation">
                <IconePlus /> <span className="libelle">Nouvelle formation</span>
              </Link>
            </div>
          )}
          {/* Téléphone seulement (la colonne y est cachée) : l'avatar et son menu. */}
        </header>

        <main className="contenu-espace">
          {/* Chaque page de l'espace reçoit l'utilisateur et une fonction pour le recharger,
              grâce à useOutletContext() : plus besoin que chaque page appelle /api/auth/moi. */}
          <Outlet context={{ utilisateur, recharger: () => setVersion(version + 1) }} />
        </main>

        {/* Téléphone seulement (voir index.css) : barre fixée en BAS de l'écran, avec les pages en icônes.
            L'avatar est le dernier élément : il ouvre, vers le haut, Profil, Voir le site et Se déconnecter.
            title = bulle d'aide, aria-label = nom lu par les lecteurs d'écran. */}
        <nav className="icones-espace">
          <NavLink to="/espace" end title="Tableau de bord" aria-label="Tableau de bord"><IconeTableauDeBord /></NavLink>
          <NavLink to="/espace/formations" title="Mes formations" aria-label="Mes formations"><IconeFormations /></NavLink>
          {admin && <NavLink to="/espace/membres" title="Membres" aria-label="Membres"><IconeEquipe /></NavLink>}
          {superAdmin && <NavLink to="/espace/parametres" title="Paramètres" aria-label="Paramètres"><IconeParametres /></NavLink>}
          <MenuProfil utilisateur={utilisateur} variante="mobile" seDeconnecter={seDeconnecter} />
        </nav>
      </div>
    </div>
  )
}

export default EspaceLayout
