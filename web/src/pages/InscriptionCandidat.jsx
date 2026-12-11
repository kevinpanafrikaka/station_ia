import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import ChampSecret from '../composants/ChampSecret.jsx'

const LONGUEUR_MIN = 8 // doit correspondre à LONGUEUR_MIN_MOT_DE_PASSE dans api/src/auth.js

function formaterDate(iso) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

// Page ouverte depuis le lien reçu par un candidat retenu : /inscription/<jeton>.
// Nom, prénom et email viennent de la candidature : il ne reste qu'à choisir un mot de passe.
function InscriptionCandidat() {
  const { jeton } = useParams()
  const naviguer = useNavigate()
  const [candidat, setCandidat] = useState(undefined) // undefined = chargement, null = lien non valable
  const [champs, setChamps] = useState({ motDePasse: '', confirmation: '' })
  const [erreur, setErreur] = useState(null)

  useEffect(() => {
    fetch(`/api/inscription/${jeton}`)
      .then((reponse) => (reponse.ok ? reponse.json() : null))
      .then(setCandidat)
      .catch(() => setCandidat(null))
  }, [jeton])

  function modifier(evenement) {
    setChamps({ ...champs, [evenement.target.name]: evenement.target.value })
  }

  async function soumettre(evenement) {
    evenement.preventDefault()
    setErreur(null)
    if (champs.motDePasse !== champs.confirmation) {
      setErreur('Les deux mots de passe ne sont pas identiques')
      return
    }
    const reponse = await fetch(`/api/inscription/${jeton}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ motDePasse: champs.motDePasse }),
    })
    const donnees = await reponse.json()
    if (!reponse.ok) {
      setErreur(donnees.erreur ?? 'Inscription impossible')
      return
    }
    naviguer('/espace')
  }

  if (candidat === undefined) return <p>Chargement…</p>
  if (candidat === null) {
    return (
      <div className="page-auth">
        <div className="carte-auth">
          <h1>Lien non valable</h1>
          <p>Ce lien est invalide, expiré ou déjà utilisé. Contactez la Station IA pour en recevoir un nouveau.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="page-auth">
      <form className="carte-auth" onSubmit={soumettre}>
        <h1>Bienvenue {candidat.prenom} 🎉</h1>
        <p className="detail">
          Votre candidature à <strong>{candidat.formation}</strong> (session du {formaterDate(candidat.date_debut)}) est
          retenue. Choisissez un mot de passe pour créer votre compte et confirmer votre place.
        </p>
        <label>Email<input value={candidat.email} disabled /></label>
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
        {erreur && <p className="erreur">{erreur}</p>}
        <button type="submit">Créer mon compte</button>
      </form>
    </div>
  )
}

export default InscriptionCandidat
