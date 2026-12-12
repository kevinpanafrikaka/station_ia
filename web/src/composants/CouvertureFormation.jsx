import { useRef, useState } from 'react'

// Taille de l'image enregistrée : format 16/10, assez grand pour un écran d'ordinateur.
const LARGEUR = 1200
const HAUTEUR = 750

// Couleurs des bandeaux quand une formation n'a pas d'image.
// La couleur dépend de l'id : une formation garde toujours la même.
const COULEURS = ['#3359a2', '#0f1e3d', '#1f7a8c', '#5b4b8a', '#2f6f4f']

// Affiche la couverture d'une formation : son image si elle en a une,
// sinon un bandeau de couleur avec l'initiale du titre.
export function Couverture({ formation }) {
  if (formation.couverture_version) {
    return (
      <img
        className="couverture"
        src={`/api/admin/formations/${formation.id}/couverture?v=${formation.couverture_version}`}
        alt=""
        loading="lazy"
      />
    )
  }
  const couleur = COULEURS[formation.id % COULEURS.length]
  return (
    <div className="couverture couverture-vide" style={{ background: couleur }} aria-hidden="true">
      {formation.titre.trim().charAt(0).toUpperCase()}
    </div>
  )
}

// Recadre l'image choisie au format 16/10 (au centre) et la réduit à 1200 x 750 px,
// dans le navigateur, avant l'envoi. Même principe que la photo de profil.
async function preparerImage(fichier) {
  const image = await createImageBitmap(fichier)
  // On garde la plus grande zone au format 16/10 qui tient dans l'image d'origine.
  const ratio = LARGEUR / HAUTEUR
  let largeurSource = image.width
  let hauteurSource = largeurSource / ratio
  if (hauteurSource > image.height) {
    hauteurSource = image.height
    largeurSource = hauteurSource * ratio
  }
  const x = (image.width - largeurSource) / 2
  const y = (image.height - hauteurSource) / 2

  const canvas = document.createElement('canvas')
  canvas.width = LARGEUR
  canvas.height = HAUTEUR
  canvas.getContext('2d').drawImage(image, x, y, largeurSource, hauteurSource, 0, 0, LARGEUR, HAUTEUR)
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/webp', 0.85))
  if (blob && blob.type === 'image/webp') return blob
  return new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85))
}

// Bloc de la fiche formation : aperçu de la couverture + boutons Ajouter/Changer et Retirer.
// « surChangement(version) » prévient la page parente de la nouvelle version (ou null).
export function EditeurCouverture({ formation, surChangement }) {
  const champ = useRef(null)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState(null)

  async function envoyer(evenement) {
    const fichier = evenement.target.files[0]
    evenement.target.value = '' // pour pouvoir rechoisir le même fichier ensuite
    if (!fichier) return
    setErreur(null)
    let image
    try {
      image = await preparerImage(fichier)
    } catch {
      setErreur("Ce fichier n'est pas une image lisible. Choisissez une image JPEG, PNG ou WebP.")
      return
    }
    setEnvoi(true)
    const reponse = await fetch(`/api/admin/formations/${formation.id}/couverture`, { method: 'PUT', body: image })
    const json = await reponse.json()
    setEnvoi(false)
    if (!reponse.ok) setErreur(json.erreur ?? 'Envoi impossible')
    else surChangement(json.couverture_version)
  }

  async function retirer() {
    setErreur(null)
    const reponse = await fetch(`/api/admin/formations/${formation.id}/couverture`, { method: 'DELETE' })
    if (!reponse.ok) setErreur('Suppression impossible')
    else surChangement(null)
  }

  return (
    <div className="editeur-couverture">
      <Couverture formation={formation} />
      <div className="actions-couverture">
        <button type="button" onClick={() => champ.current.click()} disabled={envoi}>
          {envoi ? 'Envoi…' : formation.couverture_version ? "Changer l'image" : 'Ajouter une image'}
        </button>
        {formation.couverture_version && (
          <button type="button" className="bouton-secondaire" onClick={retirer}>Retirer</button>
        )}
        <span className="detail">Format paysage conseillé. L'image est recadrée au centre.</span>
      </div>
      {erreur && <p className="erreur">{erreur}</p>}
      <input ref={champ} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={envoyer} />
    </div>
  )
}
