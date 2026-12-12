import { Link } from 'react-router'
import { Couverture } from './CouvertureFormation.jsx'

// Date du jour au format AAAA-MM-JJ, pour la comparer aux dates des sessions.
const aujourdhui = () => new Date().toISOString().slice(0, 10)

// "2027-01-12" → "12 janv. 2027"
function formaterDate(dateIso) {
  return new Date(dateIso + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

// La ligne « session » de la carte.
// Sur téléphone, la partie « Prochaine session : » est cachée (classe texte-long) pour gagner de la place.
function texteSession(f) {
  if (!f.prochaine_session) return 'Aucune session à venir'
  if (f.prochaine_session <= aujourdhui()) return 'Session en cours'
  return <><span className="texte-long">Prochaine session : </span>{formaterDate(f.prochaine_session)}</>
}

// Une carte de formation, utilisée à deux endroits :
// - la liste « Mes formations » (avec lien vers la fiche) ;
// - l'aperçu en direct du formulaire (apercu = true : pas de lien, et « srcImage »
//   peut montrer une image choisie mais pas encore envoyée).
// « surClicImage » (formulaire seulement) : l'image devient un bouton pour choisir une image.
function CarteFormation({ formation: f, apercu = false, srcImage = null, surClicImage = null, aUneImage = true }) {
  const titre = f.titre.trim() || 'Titre de la formation'
  const couverture = <Couverture formation={{ ...f, titre }} src={srcImage} />
  return (
    <div className="carte-formation">
      {surClicImage ? (
        <button type="button" className="zone-image" onClick={surClicImage}>
          {couverture}
          {/* Bandeau posé sur l'image : toujours visible s'il n'y a pas d'image, au survol sinon. */}
          <span className={aUneImage ? 'voile-image' : 'voile-image toujours'}>
            {aUneImage ? "Changer l'image" : '+ Ajouter une image'}
          </span>
        </button>
      ) : couverture}
      <div className="corps-carte">
        <div className="badges-carte">
          {f.publiee === 1 || f.publiee === true
            ? <span className="badge ouvert">Publiée</span>
            : <span className="badge">Masquée</span>}
          {(f.certifiante === 1 || f.certifiante === true) && <span className="badge certifiante">Certifiante</span>}
        </div>
        {apercu
          ? <h3>{titre}</h3>
          // Le lien du titre couvre toute la carte (voir .lien-carte::after dans index.css).
          : <h3><Link to={`/espace/formations/${f.id}`} className="lien-carte">{titre}</Link></h3>}
        {!apercu && <p className="detail">{texteSession(f)}</p>}
        <p className="detail"><span className="texte-long">Durée : </span>{f.duree_heures || '?'} h</p>
        {!apercu && f.candidatures_en_attente > 0 && (
          // Le « #candidatures » ouvre directement l'onglet Candidatures de la fiche.
          <Link to={`/espace/formations/${f.id}#candidatures`} className="badge en_attente lien-dessus">
            {f.candidatures_en_attente} <span className="texte-long">{f.candidatures_en_attente === 1 ? 'candidature' : 'candidatures'}</span> à traiter
          </Link>
        )}
      </div>
    </div>
  )
}

export default CarteFormation
