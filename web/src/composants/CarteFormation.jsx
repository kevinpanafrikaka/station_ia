import { Link } from 'react-router'
import { Couverture } from './CouvertureFormation.jsx'

// Le voyant clignotant de la carte (seulement dans la liste, pas dans l'aperçu) :
// - rouge : des candidatures attendent une réponse avant le début d'une session (priorité) ;
// - vert : le public peut candidater en ce moment ;
// - rien sinon.
function voyant(f) {
  if (f.candidatures_en_attente > 0) {
    const n = f.candidatures_en_attente
    return { couleur: 'rouge', texte: `${n} ${n === 1 ? 'candidature' : 'candidatures'} à traiter` }
  }
  if (f.sessions_ouvertes > 0) return { couleur: 'vert', texte: 'Candidatures ouvertes' }
  return null
}

// Une carte de formation, utilisée à deux endroits :
// - la liste « Mes formations » (avec lien vers la fiche) ;
// - l'aperçu en direct du formulaire (apercu = true : pas de lien, et « srcImage »
//   peut montrer une image choisie mais pas encore envoyée).
// « surClicImage » (formulaire seulement) : l'image devient un bouton pour choisir une image.
function CarteFormation({ formation: f, apercu = false, srcImage = null, surClicImage = null, aUneImage = true }) {
  const titre = f.titre.trim() || 'Titre de la formation'
  const couverture = <Couverture formation={{ ...f, titre }} src={srcImage} />
  const etat = voyant(f)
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
        {/* 1re ligne : publication, certificat, voyant */}
        <div className="badges-carte">
          {f.publiee === 1 || f.publiee === true
            ? <span className="pastille publiee" title="Publiée"><span className="point" aria-hidden="true" /><span className="libelle-pastille">Publiée</span></span>
            : (
              <span className="pastille masquee" title="Masquée">
                {/* Oeil barré : la formation n'est pas visible du public */}
                <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                  <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.8 9.8 0 0 1 12 5c5 0 9 5 9 7a8.8 8.8 0 0 1-2.4 3.4M6.1 6.1C4.2 7.4 3 9.3 3 12c0 2 4 7 9 7a9.6 9.6 0 0 0 4.2-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="libelle-pastille">Masquée</span>
              </span>
            )}
          {f.certifiante === 1 || f.certifiante === true ? (
            <span className="pastille certifiante" title="Certifiante">
              {/* Médaille : un certificat est délivré */}
              <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                <circle cx="12" cy="9" r="5" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M9 13.5L7.5 21l4.5-2.5 4.5 2.5-1.5-7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              </svg>
              <span className="libelle-pastille">Certifiante</span>
            </span>
          ) : (
            <span className="pastille non-certifiante" title="Non certifiante">
              {/* Médaille barrée : pas de certificat */}
              <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                <circle cx="12" cy="9" r="5" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M9 13.5L7.5 21l4.5-2.5 4.5 2.5-1.5-7.5M3 3l18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              </svg>
              <span className="libelle-pastille">Non certifiante</span>
            </span>
          )}
          {!apercu && etat && (
            // Le voyant n'a pas de texte visible : « title » l'affiche au survol,
            // « aria-label » le lit aux lecteurs d'écran. Rouge : ouvre l'onglet Candidatures.
            etat.couleur === 'rouge' ? (
              <Link to={`/espace/formations/${f.id}#candidatures`} className="voyant rouge lien-dessus" title={etat.texte} aria-label={etat.texte} />
            ) : (
              <span className="voyant vert" title={etat.texte} role="img" aria-label={etat.texte} />
            )
          )}
        </div>
        {/* 2e ligne : le titre seul, sur 2 lignes au maximum */}
        {apercu
          ? <h3>{titre}</h3>
          // Le lien du titre couvre toute la carte (voir .lien-carte::after dans index.css).
          : <h3><Link to={`/espace/formations/${f.id}`} className="lien-carte">{titre}</Link></h3>}
      </div>
    </div>
  )
}

export default CarteFormation
