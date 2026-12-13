import { useRef, useState } from 'react'
import { useNotifier } from './notifier.js'

// Taille de l'image enregistrée : format 4/5 (portrait, celui des posts Instagram), choix de Kevin :
// les affiches de formation déjà faites pour les réseaux sociaux passent sans être coupées.
const LARGEUR = 1080
const HAUTEUR = 1350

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

// Toute la logique de l'image de couverture du formulaire, sans l'affichage.
// C'est un « hook » : une fonction qui commence par « use » et peut utiliser useState.
// La page s'en sert pour rendre la carte d'aperçu cliquable et afficher les boutons.
// Deux cas :
// - création (pas encore d'id) : l'image est seulement préparée, et confiée à la page avec
//   « surFichier(blob) ». La page l'enverra juste après avoir créé la formation ;
// - modification : l'image est envoyée tout de suite, puis « surChangement(version) ».
// « apercu » : adresse d'une image choisie mais pas encore envoyée (création).
export function useCouverture({ formation, apercu, surFichier, surChangement }) {
  const champ = useRef(null)
  const [envoi, setEnvoi] = useState(false)
  const notifier = useNotifier()
  const creation = !formation.id
  const aUneImage = creation ? Boolean(apercu) : Boolean(formation.couverture_version)

  async function choisir(evenement) {
    const fichier = evenement.target.files[0]
    evenement.target.value = '' // pour pouvoir rechoisir le même fichier ensuite
    if (!fichier) return
    let image
    try {
      image = await preparerImage(fichier)
    } catch {
      notifier.erreur("Ce fichier n'est pas une image lisible. Choisissez une image JPEG, PNG ou WebP.")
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
    if (!reponse.ok) notifier.erreur(json.erreur ?? 'Envoi impossible')
    else {
      notifier.succes('Image enregistrée.')
      surChangement(json.couverture_version)
    }
  }

  async function retirer() {
    if (creation) {
      surFichier(null)
      return
    }
    const reponse = await fetch(`/api/admin/formations/${formation.id}/couverture`, { method: 'DELETE' })
    if (!reponse.ok) notifier.erreur('Suppression impossible')
    else {
      notifier.succes('Image retirée.')
      surChangement(null)
    }
  }

  return {
    aUneImage,
    envoi,
    retirer,
    // Ouvre la fenêtre de choix de fichier du système, en « cliquant » sur le champ caché.
    ouvrir: () => champ.current.click(),
    // Le vrai champ fichier, invisible : la page doit l'afficher quelque part.
    champFichier: <input ref={champ} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={choisir} />,
  }
}
