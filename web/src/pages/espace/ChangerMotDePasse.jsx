import { useState } from 'react'
import ChampSecret from '../../composants/ChampSecret.jsx'

const LONGUEUR_MIN = 8 // doit correspondre à LONGUEUR_MIN_MOT_DE_PASSE dans api/src/auth.js
const VIDE = { actuel: '', nouveau: '', confirmation: '' }

// Formulaire « Changer le mot de passe » de la carte « Compte et sécurité ».
// « fermer » est appelée quand on annule ou après un changement réussi.
function ChangerMotDePasse({ fermer, surSucces }) {
  const [champs, setChamps] = useState(VIDE)
  const [erreur, setErreur] = useState(null)
  const [enCours, setEnCours] = useState(false)

  function modifier(evenement) {
    setChamps({ ...champs, [evenement.target.name]: evenement.target.value })
  }

  async function enregistrer(evenement) {
    evenement.preventDefault()
    setErreur(null)
    // Vérification côté navigateur : seulement pour aider la personne.
    // La vraie vérification (longueur, ancien mot de passe) est faite par l'API.
    if (champs.nouveau !== champs.confirmation) {
      setErreur('Les deux nouveaux mots de passe ne sont pas identiques.')
      return
    }
    setEnCours(true)
    const reponse = await fetch('/api/moi/mot-de-passe', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actuel: champs.actuel, nouveau: champs.nouveau }),
    }).catch(() => null)
    setEnCours(false)
    if (reponse?.ok) {
      setChamps(VIDE)
      surSucces()
      fermer()
    } else {
      const donnees = await reponse?.json().catch(() => ({}))
      setErreur(donnees?.erreur ?? "Le mot de passe n'a pas pu être changé.")
    }
  }

  return (
    <form className="formulaire" onSubmit={enregistrer}>
      <label>Mot de passe actuel
        <ChampSecret name="actuel" value={champs.actuel} onChange={modifier} autoComplete="current-password" required autoFocus />
      </label>
      <label>Nouveau mot de passe
        <ChampSecret name="nouveau" value={champs.nouveau} onChange={modifier} autoComplete="new-password"
          minLength={LONGUEUR_MIN} required />
        <span className="detail">{LONGUEUR_MIN} caractères minimum.</span>
      </label>
      <label>Confirmer le nouveau mot de passe
        <ChampSecret name="confirmation" value={champs.confirmation} onChange={modifier} autoComplete="new-password" required />
      </label>
      {erreur && <p className="erreur">{erreur}</p>}
      <div className="actions-photo">
        <button type="submit" disabled={enCours}>{enCours ? 'Enregistrement…' : 'Enregistrer'}</button>
        <button type="button" className="bouton-secondaire" onClick={fermer}>Annuler</button>
      </div>
    </form>
  )
}

export default ChangerMotDePasse
