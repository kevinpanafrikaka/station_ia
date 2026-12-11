import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import VerificationEmail from '../composants/VerificationEmail.jsx'

// Tableau de bord : la première page de l'espace connecté (/espace).
// L'utilisateur vient de EspaceLayout grâce à useOutletContext().
function Espace() {
  const { utilisateur, recharger } = useOutletContext()
  const admin = utilisateur.role === 'admin' && utilisateur.email_verifie === 1

  return (
    <>
      <h1>Bonjour {utilisateur.prenom}</h1>

      {/* Tant que l'email n'est pas vérifié, l'espace se limite au formulaire de vérification. */}
      {utilisateur.email_verifie !== 1 ? (
        <VerificationEmail email={utilisateur.email} surValidation={recharger} />
      ) : admin ? (
        <ChiffresAdmin />
      ) : (
        <p>Votre espace sera bientôt complété : vos sessions et vos présences s'afficheront ici.</p>
      )}
    </>
  )
}

// Quelques chiffres clés pour l'admin, calculés à partir de la liste des formations.
function ChiffresAdmin() {
  const [formations, setFormations] = useState(null)

  useEffect(() => {
    fetch('/api/admin/formations')
      .then((reponse) => (reponse.ok ? reponse.json() : []))
      .then(setFormations)
  }, [])

  if (!formations) return <p>Chargement…</p>

  const publiees = formations.filter((f) => f.publiee === 1).length
  // reduce() additionne les sessions à venir de toutes les formations.
  const sessions = formations.reduce((total, f) => total + f.sessions_a_venir, 0)

  return (
    <div className="chiffres">
      <Link to="/espace/formations" className="carte chiffre">
        <strong>{formations.length}</strong>
        <span>formations au total</span>
      </Link>
      <Link to="/espace/formations" className="carte chiffre">
        <strong>{publiees}</strong>
        <span>publiées sur le site</span>
      </Link>
      <Link to="/espace/formations" className="carte chiffre">
        <strong>{sessions}</strong>
        <span>sessions à venir</span>
      </Link>
    </div>
  )
}

export default Espace
