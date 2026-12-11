import { useState } from 'react'

// Formulaire « Vérifiez votre email » : la personne saisit le code à 6 chiffres reçu par email.
// « surValidation » est une fonction fournie par la page parente, appelée quand le code est bon.
// « className » permet à la page de choisir la présentation (ici : la carte centrée des pages de connexion).
// « codeInitial » : le code déjà rempli quand on arrive par le lien de l'email.
function VerificationEmail({ email, surValidation, className = 'formulaire', codeInitial = '' }) {
  const [code, setCode] = useState(codeInitial)
  const [message, setMessage] = useState(null) // { type: 'erreur' | 'info', texte }

  async function valider(evenement) {
    evenement.preventDefault()
    setMessage(null)
    const reponse = await fetch('/api/auth/verification/valider', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    })
    const donnees = await reponse.json()
    if (!reponse.ok) {
      setMessage({ type: 'erreur', texte: donnees.erreur ?? 'Vérification impossible' })
      return
    }
    surValidation()
  }

  async function renvoyer() {
    setMessage(null)
    const reponse = await fetch('/api/auth/verification/renvoyer', { method: 'POST' })
    const donnees = await reponse.json()
    setMessage(
      reponse.ok
        ? { type: 'info', texte: 'Nouveau code envoyé. Pensez à regarder dans les spams.' }
        : { type: 'erreur', texte: donnees.erreur ?? 'Envoi impossible' }
    )
  }

  return (
    <form className={className} onSubmit={valider}>
      <h1>Vérifiez votre email</h1>
      <p>
        Un code à 6 chiffres a été envoyé à <strong>{email}</strong>. Il est valable 15 minutes.
        Pensez à regarder dans les spams.
      </p>
      <label>
        Code reçu
        {/* inputMode numeric : sur téléphone, le clavier affiche directement les chiffres */}
        <input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          value={code}
          // On garde seulement les chiffres, puis les 6 premiers : un code collé
          // avec des espaces (« 048 162 ») devient « 048162 ».
          // (Pas de maxLength : il couperait le texte collé AVANT qu'on retire les espaces.)
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          required
        />
      </label>
      {message && <p className={message.type === 'erreur' ? 'erreur' : 'info'}>{message.texte}</p>}
      <button type="submit">Valider</button>
      <button type="button" className="bouton-secondaire" onClick={renvoyer}>Renvoyer un code</button>
    </form>
  )
}

export default VerificationEmail
