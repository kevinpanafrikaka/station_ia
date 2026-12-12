import { useRef, useState } from 'react'
import { useOutletContext } from 'react-router'
import Avatar from '../../composants/Avatar.jsx'

const LIBELLES_ROLES = { admin: 'Admin', formateur: 'Formateur', apprenant: 'Apprenant' }
const COTE_PHOTO = 256 // la photo est enregistrée en carré de 256 x 256 pixels

// Recadre l'image choisie en carré (au centre) et la réduit à 256 px, dans le navigateur.
// Avantage : une photo de téléphone de 5 Mo devient un fichier d'environ 20 Ko avant l'envoi.
async function preparerPhoto(fichier) {
  const image = await createImageBitmap(fichier)
  const cote = Math.min(image.width, image.height)
  const canvas = document.createElement('canvas')
  canvas.width = COTE_PHOTO
  canvas.height = COTE_PHOTO
  canvas.getContext('2d').drawImage(
    image,
    (image.width - cote) / 2, (image.height - cote) / 2, cote, cote, // partie gardée (le carré central)
    0, 0, COTE_PHOTO, COTE_PHOTO, // où la dessiner dans le canvas
  )
  // WebP si le navigateur sait le produire, sinon JPEG (toBlob renvoie alors du PNG : on le vérifie).
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/webp', 0.85))
  if (blob && blob.type === 'image/webp') return blob
  return new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85))
}

// Page « Profil » : les informations du compte connecté et la photo de profil.
// L'utilisateur vient d'EspaceLayout grâce à useOutletContext() : pas de nouvel appel à l'API.
function Profil() {
  const { utilisateur, recharger } = useOutletContext()
  const champFichier = useRef(null)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState(null)

  async function envoyer(evenement) {
    const fichier = evenement.target.files[0]
    evenement.target.value = '' // pour pouvoir rechoisir le même fichier ensuite
    if (!fichier) return
    setErreur(null)
    setEnCours(true)
    let photo
    try {
      photo = await preparerPhoto(fichier)
    } catch {
      // createImageBitmap échoue si le fichier n'est pas une image lisible
      setErreur("Ce fichier n'est pas une image lisible. Choisissez une photo JPEG, PNG ou WebP.")
      setEnCours(false)
      return
    }
    const reponse = await fetch('/api/moi/photo', { method: 'PUT', body: photo })
    setEnCours(false)
    if (reponse.ok) {
      recharger() // EspaceLayout relit l'utilisateur : la nouvelle photo s'affiche partout
    } else {
      const donnees = await reponse.json().catch(() => ({}))
      setErreur(donnees.erreur ?? "La photo n'a pas pu être enregistrée.")
    }
  }

  async function retirer() {
    setErreur(null)
    setEnCours(true)
    const reponse = await fetch('/api/moi/photo', { method: 'DELETE' })
    setEnCours(false)
    if (reponse.ok) recharger()
    else setErreur("La photo n'a pas pu être retirée.")
  }

  return (
    <>
      <h1>Mon profil</h1>
      <div className="carte">
        <div className="bloc-photo">
          <Avatar personne={utilisateur} />
          <div>
            <div className="actions-photo">
              <button type="button" onClick={() => champFichier.current.click()} disabled={enCours}>
                {enCours ? 'Envoi…' : utilisateur.photo_version ? 'Changer la photo' : 'Ajouter une photo'}
              </button>
              {utilisateur.photo_version && (
                <button type="button" className="bouton-secondaire" onClick={retirer} disabled={enCours}>
                  Retirer la photo
                </button>
              )}
            </div>
            <p className="detail">JPEG, PNG ou WebP. La photo est recadrée en carré.</p>
            {erreur && <p className="erreur">{erreur}</p>}
          </div>
          {/* Le vrai champ fichier est caché : on le déclenche avec le bouton ci-dessus */}
          <input ref={champFichier} type="file" accept="image/jpeg,image/png,image/webp"
            onChange={envoyer} hidden />
        </div>
        <div className="fiche-infos">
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
          <dt>Rôle</dt><dd>{LIBELLES_ROLES[utilisateur.role]}</dd>
        </dl>
        </div>
      </div>
      <p className="detail">La modification du nom et le changement de mot de passe arrivent bientôt sur cette page.</p>
    </>
  )
}

export default Profil
