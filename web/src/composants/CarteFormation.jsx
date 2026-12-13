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
        <button type="button" className="zone-image" onClick={surClicImage} aria-label={aUneImage ? "Changer l'image" : "Ajouter une image"}>
          {couverture}
          {/* Bandeau « Changer l'image » au survol, seulement quand une image existe déjà. */}
          {aUneImage && <span className="voile-image">Changer l'image</span>}
        </button>
      ) : couverture}
      <div className="corps-carte">
        <div className="badges-carte">
          {f.publiee === 1 || f.publiee === true
            ? <span className="pastille publiee"><span className="point" aria-hidden="true" />Publiée</span>
            : (
              <span className="pastille masquee">
                {/* Oeil barré : la formation n'est pas visible du public */}
                <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                  <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.8 9.8 0 0 1 12 5c5 0 9 5 9 7a8.8 8.8 0 0 1-2.4 3.4M6.1 6.1C4.2 7.4 3 9.3 3 12c0 2 4 7 9 7a9.6 9.6 0 0 0 4.2-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Masquée
              </span>
            )}
          {(f.certifiante === 1 || f.certifiante === true) && (
            <span className="pastille certifiante">
              {/* Médaille : un certificat est délivré */}
              <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                <circle cx="12" cy="9" r="5" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M9 13.5L7.5 21l4.5-2.5 4.5 2.5-1.5-7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              </svg>
              Certifiante
            </span>
          )}
        </div>
        {apercu
          ? <h3>{titre}</h3>
          // Le lien du titre couvre toute la carte (voir .lien-carte::after dans index.css).
          : <h3><Link to={`/espace/formations/${f.id}`} className="lien-carte">{titre}</Link></h3>}
        {!apercu && <p className="detail">{texteSession(f)}</p>}
        <p className="detail"><span className="texte-long">Durée : </span>{f.duree_heures || '?'} h</p>
        {!apercu && f.candidatures_en_attente > 0 && (
          // Le « #candidatures » ouvre directement l'onglet Candidatures de la fiche.
          <Link to={`/espace/formations/${f.id}#candidatures`} className="badge en_attente lien-dessus alerte">
            {/* Point rouge qui clignote : des candidatures attendent une réponse avant le début. */}
            <span className="point-alerte" aria-hidden="true" />
            <span>{f.candidatures_en_attente} <span className="texte-long">{f.candidatures_en_attente === 1 ? 'candidature' : 'candidatures'}</span> à traiter</span>
          </Link>
        )}
      </div>
    </div>
  )
}

export default CarteFormation
