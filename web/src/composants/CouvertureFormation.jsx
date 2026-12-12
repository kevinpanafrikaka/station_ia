import { useRef, useState } from 'react'

// Taille de l'image enregistrée : format 4/5 (portrait, celui des posts Instagram), choix de Kevin :
// les affiches de formation déjà faites pour les réseaux sociaux passent sans être coupées.
const LARGEUR = 1080
const HAUTEUR = 1350

// Couleurs des bandeaux quand une formation n'a pas d'image.
// La couleur dépend de l'id : une formation garde toujours la même.
const COULEURS = ['#3359a2', '#0f1e3d', '#1f7a8c', '#5b4b8a', '#2f6f4f']

// Affiche la couverture d'une formation : son image si elle en a une,
// sinon un bandeau de couleur avec l'initiale du titre.
// « src » (facultatif) montre une image choisie mais pas encore envoyée (aperçu du formulaire).
export function Couverture({ formation, src = null }) {
  if (src) return <img className="couverture" src={src} alt="" />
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
  const couleur = COULEURS[(formation.id ?? 0) % COULEURS.length]
  return (
    <div className="couverture couverture-vide" style={{ background: couleur }} aria-hidden="true">
      {formation.titre.trim().charAt(0).toUpperCase()}
    </div>
  )
}

// Recadre l'image choisie au format 4/5 (au centre) et la réduit à 1080 x 1350 px,
// dans le navigateur, avant l'envoi. Même principe que la photo de profil.
async function preparerImage(fichier) {
  const image = await createImageBitmap(fichier)
  // On garde la plus grande zone au format 4/5 qui tient dans l'image d'origine.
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

// Bloc « Image de couverture » du formulaire : zone cliquable + boutons.
// Deux cas :
// - création (pas encore d'id) : l'image est seulement préparée, et confiée à la page avec
//   « surFichier(blob) ». La page l'enverra juste après avoir créé la formation ;
// - modification : l'image est envoyée tout de suite, puis « surChangement(version) ».
// « apercu » : adresse d'une image choisie mais pas encore envoyée (création).
export function EditeurCouverture({ formation, apercu, surFichier, surChangement }) {
  const champ = useRef(null)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState(null)
  const creation = !formation.id
  const aUneImage = creation ? Boolean(apercu) : Boolean(formation.couverture_version)

  async function choisir(evenement) {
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
    if (creation) {
      surFichier(image)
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
    if (creation) {
      surFichier(null)
      return
    }
    const reponse = await fetch(`/api/admin/formations/${formation.id}/couverture`, { method: 'DELETE' })
    if (!reponse.ok) setErreur('Suppression impossible')
    else surChangement(null)
  }

  return (
    <div className="editeur-couverture">
      {aUneImage ? (
        <button type="button" className="zone-image" onClick={() => champ.current.click()} title="Changer l'image">
          <Couverture formation={formation} src={apercu} />
        </button>
      ) : (
        <button type="button" className="zone-image vide" onClick={() => champ.current.click()}>
          Cliquer pour choisir une image
        </button>
      )}
      <div className="actions-couverture">
        <button type="button" className="bouton-secondaire" onClick={() => champ.current.click()} disabled={envoi}>
          {envoi ? 'Envoi…' : aUneImage ? "Changer l'image" : 'Choisir une image'}
        </button>
        {aUneImage && <button type="button" className="bouton-secondaire" onClick={retirer}>Retirer</button>}
      </div>
      <p className="detail">Format portrait 4:5 conseillé (comme un post Instagram). L'image est recadrée au centre.</p>
      {erreur && <p className="erreur">{erreur}</p>}
      <input ref={champ} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={choisir} />
    </div>
  )
}
