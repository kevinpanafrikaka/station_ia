import { useState } from 'react'
import { useNavigate } from 'react-router'

// Page à usage unique : création du tout premier compte admin.
// Elle ne fonctionne qu'avec le code secret CODE_PREMIER_ADMIN, et plus du tout une fois un admin créé.
function PremierAdmin() {
  // Un seul objet d'état pour tous les champs du formulaire.
  const [champs, setChamps] = useState({ code: '', nom: '', prenom: '', email: '', motDePasse: '' })
  const [erreur, setErreur] = useState(null)
  const naviguer = useNavigate()

  // Met à jour le champ modifié en gardant les autres ("...champs" les recopie).
  function modifier(evenement) {
    setChamps({ ...champs, [evenement.target.name]: evenement.target.value })
  }

  async function soumettre(evenement) {
    evenement.preventDefault()
    setErreur(null)
    const reponse = await fetch('/api/auth/premier-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(champs),
    })
    const donnees = await reponse.json()
    if (!reponse.ok) {
      setErreur(donnees.erreur ?? 'Création impossible')
      return
    }
    naviguer('/espace')
  }

  return (
    <form className="formulaire" onSubmit={soumettre}>
      <h1>Création du premier admin</h1>
      <label>Code secret<input name="code" type="password" value={champs.code} onChange={modifier} required /></label>
      <label>Nom<input name="nom" value={champs.nom} onChange={modifier} required /></label>
      <label>Prénom<input name="prenom" value={champs.prenom} onChange={modifier} required /></label>
      <label>Email<input name="email" type="email" value={champs.email} onChange={modifier} required /></label>
      <label>
        Mot de passe (10 caractères minimum)
        <input name="motDePasse" type="password" minLength={10} value={champs.motDePasse} onChange={modifier} required />
      </label>
      {erreur && <p className="erreur">{erreur}</p>}
      <button type="submit">Créer le compte admin</button>
    </form>
  )
}

export default PremierAdmin
