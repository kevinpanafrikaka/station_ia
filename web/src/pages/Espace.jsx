import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import VerificationEmail from '../composants/VerificationEmail.jsx'

const LIBELLES_ROLES = { admin: 'Administrateur', formateur: 'Formateur', apprenant: 'Apprenant' }

// Espace privé. Pour l'instant, il affiche seulement qui est connecté.
// Le contenu propre à chaque rôle arrivera dans les prochaines étapes.
function Espace() {
  const [utilisateur, setUtilisateur] = useState(undefined) // undefined = on ne sait pas encore
  const naviguer = useNavigate()
  // Passe à version + 1 pour recharger l'utilisateur (ex. après la vérification de l'email).
  const [version, setVersion] = useState(0)

  useEffect(() => {
    fetch('/api/auth/moi')
      .then((reponse) => (reponse.ok ? reponse.json() : null))
      .then((donnees) => setUtilisateur(donnees))
      .catch(() => setUtilisateur(null))
  }, [version])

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
      {/* Tant que l'email n'est pas vérifié, l'espace se limite au formulaire de vérification. */}
      {utilisateur.email_verifie !== 1 && (
        <VerificationEmail email={utilisateur.email} surValidation={() => setVersion(version + 1)} />
      )}
      {/* Les admins gèrent le catalogue ; seul le super admin gère l'équipe. */}
      {utilisateur.role === 'admin' && utilisateur.email_verifie === 1 && (
        <p className="ligne">
          <Link to="/espace/formations" className="bouton-lien">Gérer les formations</Link>
          {utilisateur.super_admin === 1 && (
            <Link to="/espace/equipe" className="bouton-lien">Gérer l'équipe</Link>
          )}
        </p>
      )}
      <button onClick={seDeconnecter}>Se déconnecter</button>
    </>
  )
}

export default Espace
