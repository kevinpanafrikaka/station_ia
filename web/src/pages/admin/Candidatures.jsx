import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import Avatar from '../../composants/Avatar.jsx'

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
        <ul className="grille-candidats">
          {visibles.map((ca) => (
            <li key={ca.id}>
              {/* Toute la carte est un lien vers l'écran de détail du candidat. */}
              <Link to={`/espace/formations/${formationId}/candidatures/${ca.id}`} className="carte carte-candidat">
                <Avatar personne={ca} className="avatar-candidat" />
                <strong>{ca.prenom} {ca.nom}</strong>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export default Candidatures
