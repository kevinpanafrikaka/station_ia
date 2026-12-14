import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import ChampSecret from '../composants/ChampSecret.jsx'
import { useNotifier } from '../composants/notifier.js'

const LONGUEUR_MIN = 8 // doit correspondre à LONGUEUR_MIN_MOT_DE_PASSE dans api/src/auth.js

// Page à usage unique : création du tout premier compte admin.
// Elle ne fonctionne qu'avec le code secret CODE_PREMIER_ADMIN, et plus du tout une fois un admin créé.
function PremierAdmin() {
  // Un seul objet d'état pour tous les champs du formulaire.
  const [champs, setChamps] = useState({ code: '', nom: '', prenom: '', email: '', motDePasse: '', confirmation: '' })
  const notifier = useNotifier() // erreurs affichées en toasts
  const [aConfirmer, setAConfirmer] = useState(false) // compte déjà créé mais email pas confirmé
  const naviguer = useNavigate()

  // Si on revient sur cette page (par exemple en la rechargeant) alors que le compte vient
  // d'être créé, on est encore connecté : on retourne directement à la carte du code.
  useEffect(() => {
    fetch('/api/auth/moi')
      .then((reponse) => (reponse.ok ? reponse.json() : null))
      .then((utilisateur) => {
        if (utilisateur && utilisateur.email_verifie !== 1) naviguer('/verification', { replace: true })
      })
      .catch(() => {})
  }, [naviguer])

  // Met à jour le champ modifié en gardant les autres ("...champs" les recopie).
  function modifier(evenement) {
    setChamps({ ...champs, [evenement.target.name]: evenement.target.value })
  }

  async function soumettre(evenement) {
    evenement.preventDefault()
    notifier.effacerErreurs()
    // La confirmation se vérifie dans le navigateur : elle sert seulement à éviter une faute de frappe.
    if (champs.motDePasse !== champs.confirmation) {
      notifier.erreur('Les deux mots de passe ne sont pas identiques')
      return
    }
    // On retire la confirmation des données envoyées : l'API n'en a pas besoin.
    // (Le "_" au début du nom signale une variable volontairement inutilisée.)
    const { confirmation: _confirmation, ...donneesAEnvoyer } = champs
    const reponse = await fetch('/api/auth/premier-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(donneesAEnvoyer),
    })
    const donnees = await reponse.json()
    if (!reponse.ok) {
      notifier.erreur(donnees.erreur ?? 'Création impossible')
      setAConfirmer(donnees.aConfirmer === true)
      return
    }
    // Compte créé : on reste dans la carte pour confirmer l'email AVANT d'entrer dans l'application.
    naviguer('/verification')
  }

  return (
    // "page-auth" centre une carte blanche : la même présentation pour la connexion,
    // l'invitation et la création du premier admin.
    <div className="page-auth">
      <form className="carte-auth" onSubmit={soumettre}>
        <h1>Création du premier admin</h1>
        <p className="detail">Ce compte unique gère toute la Station IA.</p>
        <label>
          Code secret
          <ChampSecret name="code" value={champs.code} onChange={modifier} placeholder="Code fourni dans Cloudflare" required />
        </label>
        {/* Nom et prénom côte à côte sur ordinateur, l'un sous l'autre sur téléphone */}
        <div className="deux-colonnes">
          <label>Prénom<input name="prenom" value={champs.prenom} onChange={modifier} placeholder="Ex. Aïssatou" required /></label>
          <label>Nom<input name="nom" value={champs.nom} onChange={modifier} placeholder="Ex. Diallo" required /></label>
        </div>
        <label>
          Email
          <input name="email" type="email" value={champs.email} onChange={modifier} placeholder="Ex. prenom.nom@exemple.com" required />
        </label>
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
        {aConfirmer && <Link to="/connexion">Aller à la connexion →</Link>}
        <button type="submit">Créer le compte admin</button>
      </form>
    </div>
  )
}

export default PremierAdmin
