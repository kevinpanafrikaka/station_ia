import { contact } from '../../contact.js'

// Page « Paramètres » (super admin) : réglages de la Station IA.
// Pour l'instant, elle affiche les coordonnées publiques du pied de page.
// Elles viennent encore du fichier web/src/contact.js ; plus tard, elles seront
// enregistrées dans la base de données et modifiables ici.
function Parametres() {
  return (
    <>
      <h1>Paramètres</h1>
      <h2>Coordonnées affichées sur le site</h2>
      <div className="carte fiche-infos">
        <dl>
          <dt>Adresse</dt><dd>{contact.adresse}</dd>
          <dt>Email</dt><dd>{contact.email}</dd>
          <dt>Téléphone</dt><dd>{contact.telephoneAffiche}</dd>
        </dl>
      </div>
      <p className="detail">Bientôt, vous pourrez modifier ces coordonnées directement ici.</p>
    </>
  )
}

export default Parametres
