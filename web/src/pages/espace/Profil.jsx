import { useOutletContext } from 'react-router'

const LIBELLES_ROLES = { admin: 'Administrateur', formateur: 'Formateur', apprenant: 'Apprenant' }

// Page « Profil » : les informations du compte connecté, en lecture seule pour l'instant.
// L'utilisateur vient d'EspaceLayout grâce à useOutletContext() : pas de nouvel appel à l'API.
function Profil() {
  const { utilisateur } = useOutletContext()
  const role = utilisateur.super_admin === 1 ? 'Super admin' : LIBELLES_ROLES[utilisateur.role]

  return (
    <>
      <h1>Mon profil</h1>
      <div className="carte fiche-infos">
        <dl>
          <dt>Prénom</dt><dd>{utilisateur.prenom}</dd>
          <dt>Nom</dt><dd>{utilisateur.nom}</dd>
          <dt>Email</dt>
          <dd>
            {utilisateur.email}{' '}
            {utilisateur.email_verifie === 1
              ? <span className="badge ouvert">vérifié</span>
              : <span className="badge">non vérifié</span>}
          </dd>
          <dt>Rôle</dt><dd>{role}</dd>
        </dl>
      </div>
      <p className="detail">La modification du profil et le changement de mot de passe arrivent bientôt sur cette page.</p>
    </>
  )
}

export default Profil
