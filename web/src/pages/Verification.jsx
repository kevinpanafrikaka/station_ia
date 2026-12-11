import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import VerificationEmail from '../composants/VerificationEmail.jsx'

// Page /verification : la personne vient de créer son compte (ou de se connecter)
// mais n'a pas encore confirmé son email. Elle reste ici, dans la même carte
// que les pages de connexion, tant que le code n'est pas validé.
// Elle n'entre dans l'application (/espace) qu'APRÈS la vérification.
function Verification() {
  const [utilisateur, setUtilisateur] = useState(undefined) // undefined = chargement
  const naviguer = useNavigate()
  // Le lien de l'email ressemble à /verification?code=048162 : on lit ce « ?code= ».
  const [parametres] = useSearchParams()
  const codeDuLien = (parametres.get('code') ?? '').replace(/\D/g, '').slice(0, 6)

  useEffect(() => {
    fetch('/api/auth/moi')
      .then((reponse) => (reponse.ok ? reponse.json() : null))
      .then(setUtilisateur)
      .catch(() => setUtilisateur(null))
  }, [])

  async function seDeconnecter() {
    await fetch('/api/auth/deconnexion', { method: 'POST' })
    naviguer('/connexion')
  }

  if (utilisateur === undefined) return <p>Chargement…</p>
  // Personne de connecté : retour à la connexion. Déjà vérifié : rien à faire ici.
  if (utilisateur === null) return <Navigate to="/connexion" replace />
  if (utilisateur.email_verifie === 1) return <Navigate to="/espace" replace />

  return (
    <div className="page-auth">
      <div>
        <VerificationEmail
          className="carte-auth"
          email={utilisateur.email}
          codeInitial={codeDuLien}
          surValidation={() => naviguer('/espace', { replace: true })}
        />
        <p className="detail sous-carte">
          Ce n'est pas votre email ?{' '}
          <button type="button" className="lien" onClick={seDeconnecter}>
            Se déconnecter
          </button>
        </p>
      </div>
    </div>
  )
}

export default Verification
