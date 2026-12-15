import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { COULEURS } from '../../composants/couleursCartes.js'
import './Candidatures.css'

const LIBELLES = { en_attente: 'En attente', retenue: 'Retenue', refusee: 'Refusée' }

// Les candidatures d'UNE formation (onglet Candidatures de sa fiche), avec un filtre par statut.
// Chaque candidat est une carte (avatar + nom). Un clic ouvre son écran de détail,
// où se trouvent les boutons Retenir / Refuser.
// « formationId » et « placesMax » viennent de la page FicheFormation.
function Candidatures({ formationId, placesMax }) {
  const [liste, setListe] = useState(null)
  const [filtre, setFiltre] = useState('en_attente')
  const [erreurChargement, setErreurChargement] = useState(null)

  useEffect(() => {
    fetch(`/api/admin/candidatures?formation=${formationId}`)
      .then(async (reponse) => {
        const json = await reponse.json()
        if (reponse.ok) setListe(json)
        else setErreurChargement(json.erreur ?? 'Chargement impossible')
      })
      .catch(() => setErreurChargement('Chargement impossible'))
  }, [formationId])

  if (!liste) return erreurChargement ? <p className="erreur">{erreurChargement}</p> : <p>Chargement…</p>

  // Compte par statut, pour les boutons du filtre.
  const compte = (statut) => liste.filter((c) => c.statut === statut).length
  const visibles = filtre === 'toutes' ? liste : liste.filter((c) => c.statut === filtre)
  // Les places se comptent une seule fois pour toute la formation (et non sur chaque candidature).
  const retenues = compte('retenue')
  const complet = placesMax ? retenues >= placesMax : false

  return (
    <>
      {placesMax ? (
        <p className="detail places-candidatures">
          {retenues} retenue(s) sur {placesMax} places{complet ? ' · complet' : ''}
        </p>
      ) : null}
      <div className="filtres">
        {['en_attente', 'retenue', 'refusee'].map((s) => (
          <button key={s} type="button" className={filtre === s ? 'actif' : ''} onClick={() => setFiltre(s)}>
            {LIBELLES[s]} ({compte(s)})
          </button>
        ))}
        <button type="button" className={filtre === 'toutes' ? 'actif' : ''} onClick={() => setFiltre('toutes')}>
          Toutes ({liste.length})
        </button>
      </div>

      {visibles.length === 0 ? (
        <p>Aucune candidature ici pour le moment.</p>
      ) : (
        // Même structure que les cartes de Mes formations : une grande image en portrait (4:5), puis le nom.
        <ul className="grille-formations">
          {visibles.map((ca) => {
            // Choix de Kevin : un candidat RETENU a une carte verte s'il a créé son compte (il est inscrit),
            // rouge sinon. Les candidatures en attente ou refusées gardent la carte normale.
            const etatCompte = ca.statut !== 'retenue' ? null : ca.inscrit ? 'compte-cree' : 'compte-manquant'
            return (
            <li key={ca.id}>
              <article className={`carte-formation${etatCompte ? ` carte-candidat ${etatCompte}` : ''}`}
                // Seule la couleur distingue les cartes (choix de Kevin) : on donne quand même l'information
                // aux lecteurs d'écran, sans rien afficher.
                aria-label={etatCompte ? `${ca.prenom} ${ca.nom}, ${etatCompte === 'compte-cree' ? 'compte créé' : 'compte pas encore créé'}` : undefined}>
                {/* Pas encore de photo pour un candidat : ses initiales sur un fond de couleur. */}
                <div className="couverture couverture-vide" style={{ background: COULEURS[ca.id % COULEURS.length] }} aria-hidden="true">
                  {`${ca.prenom.charAt(0)}${ca.nom.charAt(0)}`.toUpperCase()}
                </div>
                <div className="corps-carte">
                  <h3>
                    {/* Le lien du nom couvre toute la carte (voir .lien-carte::after) : un clic n'importe où ouvre le détail. */}
                    <Link to={`/espace/formations/${formationId}/candidatures/${ca.id}`} className="lien-carte">
                      {ca.prenom} {ca.nom}
                    </Link>
                  </h3>
                </div>
              </article>
            </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

export default Candidatures
