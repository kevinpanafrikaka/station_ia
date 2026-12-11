import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

const LIBELLES_ROLES = { admin: 'administrateur', formateur: 'formateur' }

// Page ouverte depuis un lien d'invitation : /invitation/<jeton>.
// La personne invitée y crée son compte (son email est déjà fixé par l'invitation).
function Invitation() {
  // useParams lit la partie variable de l'adresse : ici le ":jeton" de la route.
  const { jeton } = useParams()
  const naviguer = useNavigate()
  const [invitation, setInvitation] = useState(undefined) // undefined = chargement, null = lien invalide
  const [champs, setChamps] = useState({ nom: '', prenom: '', motDePasse: '' })
  const [erreur, setErreur] = useState(null)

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
    setErreur(null)
    const reponse = await fetch(`/api/invitations/${jeton}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(champs),
    })
    const donnees = await reponse.json()
    if (!reponse.ok) {
      setErreur(donnees.erreur ?? 'Inscription impossible')
      return
    }
    naviguer('/espace')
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
        <p className="surtitre">Invitation</p>
        <h1>Créer votre compte</h1>
        <p className="detail">Vous êtes invité(e) comme <strong>{LIBELLES_ROLES[invitation.role]}</strong> de la Station IA.</p>
        {/* L'email est affiché mais pas modifiable : c'est celui de l'invitation. */}
        <label>Email<input value={invitation.email} disabled /></label>
        <div className="deux-colonnes">
          <label>Prénom<input name="prenom" value={champs.prenom} onChange={modifier} required /></label>
          <label>Nom<input name="nom" value={champs.nom} onChange={modifier} required /></label>
        </div>
        <label>
          Mot de passe
          <input name="motDePasse" type="password" minLength={10} value={champs.motDePasse} onChange={modifier} required />
          <span className="aide">10 caractères minimum</span>
        </label>
        {erreur && <p className="erreur">{erreur}</p>}
        <button type="submit">Créer mon compte</button>
      </form>
    </div>
  )
}

export default Invitation
