import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'

const LIBELLES_ROLES = { admin: 'Administrateur', formateur: 'Formateur', apprenant: 'Apprenant' }

// Espace privé. Pour l'instant, il affiche seulement qui est connecté.
// Le contenu propre à chaque rôle arrivera dans les prochaines étapes.
function Espace() {
  const [utilisateur, setUtilisateur] = useState(undefined) // undefined = on ne sait pas encore
  const naviguer = useNavigate()

  useEffect(() => {
    fetch('/api/auth/moi')
      .then((reponse) => (reponse.ok ? reponse.json() : null))
      .then((donnees) => setUtilisateur(donnees))
      .catch(() => setUtilisateur(null))
  }, [])

  async function seDeconnecter() {
    await fetch('/api/auth/deconnexion', { method: 'POST' })
    naviguer('/connexion')
  }

  if (utilisateur === undefined) return <p>Chargement…</p>
  // Pas connecté : on redirige vers la page de connexion.
  if (utilisateur === null) return <Navigate to="/connexion" replace />

  return (
    <>
      <h1>Bonjour {utilisateur.prenom}</h1>
      <p>
        Connecté en tant que{' '}
        <strong>{utilisateur.super_admin === 1 ? 'Super admin' : LIBELLES_ROLES[utilisateur.role]}</strong>{' '}
        ({utilisateur.email}).
      </p>
      {/* Seul le super admin voit la gestion de l'équipe. */}
      {utilisateur.super_admin === 1 && (
        <p><Link to="/espace/equipe" className="bouton-lien">Gérer l'équipe</Link></p>
      )}
      <button onClick={seDeconnecter}>Se déconnecter</button>
    </>
  )
}

export default Espace
