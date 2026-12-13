import { Link } from 'react-router'
import { Couverture } from './CouvertureFormation.jsx'

// Où en est la formation dans le temps (seulement dans la liste, pas dans l'aperçu) :
// - 'en_cours' : une session a commencé et n'est pas finie ;
// - 'terminee' : au moins une session finie, et plus rien en cours ni à venir ;
// - null : pas encore commencée (ou aucune session).
// sessions_a_venir compte les sessions pas encore finies (en cours comprises).
function deroulement(f) {
  if (f.sessions_en_cours > 0) return 'en_cours'
  if (f.sessions_terminees > 0 && f.sessions_a_venir === 0) return 'terminee'
  return null
}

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
  // Seules les formations publiées passent à En cours / Terminée : une formation masquée
  // garde toujours sa pastille « Masquée » (choix de Kevin).
  const publiee = f.publiee === 1 || f.publiee === true
  const temps = apercu || !publiee ? null : deroulement(f)
  // Une fois la formation commencée ou terminée, plus de voyant (choix de Kevin).
  const etat = temps ? null : voyant(f)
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
          {/* 1re pastille : pour une formation publiée, En cours / Terminée remplacent Publiée. */}
          {temps === 'en_cours' ? (
            <span className="pastille en-cours" title="En cours">
              {/* Lecture : la formation se déroule */}
              <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                <path d="M8 5.5v13l10-6.5z" fill="currentColor" />
              </svg>
              <span className="libelle-pastille">En cours</span>
            </span>
          ) : temps === 'terminee' ? (
            <span className="pastille terminee" title="Terminée">
              {/* Coche : la formation est finie */}
              <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="libelle-pastille">Terminée</span>
            </span>
          ) : publiee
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
          {f.type === 'acces_libre' ? (
            <span className="pastille acces-libre" title="Accès libre">
              {/* Porte ouverte : la Station est ouverte pour pratiquer */}
              <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                <path d="M4 21h16M6 21V4h9v17M15 6l3 1v14M11.5 12.5h.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="libelle-pastille">Accès libre</span>
            </span>
          ) : f.certifiante === 1 || f.certifiante === true ? (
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
