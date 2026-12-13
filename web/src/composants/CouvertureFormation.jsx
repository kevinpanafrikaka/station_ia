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
