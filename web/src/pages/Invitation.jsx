import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import ChampSecret from '../composants/ChampSecret.jsx'
import { useNotifier } from '../composants/notifier.js'

const LONGUEUR_MIN = 8 // doit correspondre à LONGUEUR_MIN_MOT_DE_PASSE dans api/src/auth.js

const LIBELLES_ROLES = { admin: 'administrateur', formateur: 'formateur' }

// Page ouverte depuis un lien d'invitation : /invitation/<jeton>.
// La personne invitée y crée son compte (son email est déjà fixé par l'invitation).
function Invitation() {
  // useParams lit la partie variable de l'adresse : ici le ":jeton" de la route.
  const { jeton } = useParams()
  const naviguer = useNavigate()
  const [invitation, setInvitation] = useState(undefined) // undefined = chargement, null = lien invalide
  const [champs, setChamps] = useState({ nom: '', prenom: '', motDePasse: '', confirmation: '' })
  const notifier = useNotifier() // erreurs affichées en toasts

  // Au chargement : on demande à l'API si le lien est valable.
  useEffect(() => {
    fetch(`/api/invitations/${jeton}`)
      .then((reponse) => (reponse.ok ? reponse.json() : null))
      .then(setInvitation)
      .catch(() => setInvitation(null))
  }, [jeton])

  function modifier(evenement) {
    setChamps({ ...champs, [evenement.target.name]: evenement.target.value })
  }

  async function soumettre(evenement) {
    evenement.preventDefault()
    notifier.effacerErreurs()
    if (champs.motDePasse !== champs.confirmation) {
      notifier.erreur('Les deux mots de passe ne sont pas identiques')
      return
    }
    const { confirmation: _confirmation, ...donneesAEnvoyer } = champs
    const reponse = await fetch(`/api/invitations/${jeton}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(donneesAEnvoyer),
    })
    const donnees = await reponse.json()
    if (!reponse.ok) {
      notifier.erreur(donnees.erreur ?? 'Inscription impossible')
      return
    }
    // Compte créé : on reste dans la carte pour confirmer l'email AVANT d'entrer dans l'application.
    naviguer('/verification')
  }

  if (invitation === undefined) return <p>Chargement…</p>
  if (invitation === null) {
    return (
      <>
        <h1>Lien non valable</h1>
        <p>Ce lien d'invitation est invalide, expiré ou déjà utilisé. Demandez un nouveau lien à l'administrateur.</p>
      </>
    )
  }

  return (
    <div className="page-auth">
      <form className="carte-auth" onSubmit={soumettre}>
        <h1>Créer votre compte</h1>
        <p className="detail">Vous êtes invité(e) comme <strong>{LIBELLES_ROLES[invitation.role]}</strong> de la Station IA.</p>
        {/* L'email est affiché mais pas modifiable : c'est celui de l'invitation. */}
        <label>Email<input value={invitation.email} disabled /></label>
        <div className="deux-colonnes">
          <label>Prénom<input name="prenom" value={champs.prenom} onChange={modifier} placeholder="Ex. Aïssatou" required /></label>
          <label>Nom<input name="nom" value={champs.nom} onChange={modifier} placeholder="Ex. Diallo" required /></label>
        </div>
        <label>
          Mot de passe
          <ChampSecret name="motDePasse" minLength={LONGUEUR_MIN} value={champs.motDePasse} onChange={modifier}
            placeholder={`${LONGUEUR_MIN} caractères minimum`} autoComplete="new-password" required />
        </label>
        <label>
          Confirmer le mot de passe
          <ChampSecret name="confirmation" value={champs.confirmation} onChange={modifier}
            placeholder="Retapez le mot de passe" autoComplete="new-password" required />
        </label>
        <button type="submit">Créer mon compte</button>
      </form>
    </div>
  )
}

export default Invitation
