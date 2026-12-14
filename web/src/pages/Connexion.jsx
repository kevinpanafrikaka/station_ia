import { useState } from 'react'
import ChampSecret from '../composants/ChampSecret.jsx'
import { useNotifier } from '../composants/notifier.js'
import { useNavigate } from 'react-router'

// Page de connexion. Pas de lien "Créer un compte" : les comptes viennent des invitations.
function Connexion() {
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const notifier = useNotifier() // erreurs affichées en toasts
  const [envoi, setEnvoi] = useState(false)
  const naviguer = useNavigate()

  async function soumettre(evenement) {
    evenement.preventDefault() // empêche le navigateur de recharger la page
    notifier.effacerErreurs()
    setEnvoi(true)
    try {
      const reponse = await fetch('/api/auth/connexion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, motDePasse }),
      })
      const donnees = await reponse.json()
      if (!reponse.ok) {
        notifier.erreur(donnees.erreur ?? 'Connexion impossible')
        return
      }
      naviguer('/espace') // connecté : on va vers l'espace privé
    } catch {
      notifier.erreur('Impossible de joindre le serveur')
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <div className="page-auth">
      <form className="carte-auth" onSubmit={soumettre}>
        <h1>Connexion</h1>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Ex. prenom.nom@exemple.com" required />
        </label>
        <label>
          Mot de passe
          <ChampSecret value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} autoComplete="current-password" required />
        </label>
        <button type="submit" disabled={envoi}>
          {envoi ? 'Connexion…' : 'Se connecter'}
        </button>
        <p className="detail">
          Pas de compte ? Les comptes sont créés uniquement grâce au lien reçu après une candidature retenue.
        </p>
      </form>
    </div>
  )
}

export default Connexion
