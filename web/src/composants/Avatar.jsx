// Le rond d'une personne : sa photo si elle en a une, sinon ses initiales.
// « personne » a au moins : id, prenom, nom, photo_version (null = pas de photo).
function Avatar({ personne, className = 'avatar' }) {
  const initiales = `${personne.prenom[0] ?? ''}${personne.nom[0] ?? ''}`.toUpperCase()
  if (personne.photo_version) {
    // ?v=... change à chaque nouvelle photo : le navigateur ne réaffiche pas l'ancienne.
    return (
      <img className={`${className} avec-photo`} src={`/api/photos/${personne.id}?v=${personne.photo_version}`}
        alt="" aria-hidden="true" />
    )
  }
  return <span className={className} aria-hidden="true">{initiales}</span>
}

export default Avatar
