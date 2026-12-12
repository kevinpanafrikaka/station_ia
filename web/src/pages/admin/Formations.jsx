import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import CarteFormation from '../../composants/CarteFormation.jsx'

// Les filtres au-dessus des cartes. « garder » dit si une formation passe le filtre.
const FILTRES = [
  { valeur: 'toutes', libelle: 'Toutes', garder: () => true },
  { valeur: 'publiees', libelle: 'Publiées', garder: (f) => f.publiee === 1 },
  { valeur: 'masquees', libelle: 'Masquées', garder: (f) => f.publiee === 0 },
  { valeur: 'a_traiter', libelle: 'À traiter', garder: (f) => f.candidatures_en_attente > 0 },
  { valeur: 'sans_session', libelle: 'Sans session à venir', garder: (f) => f.sessions_a_venir === 0 },
]

// Page admin : toutes les formations, publiées ou non, sous forme de cartes.
function Formations() {
  const [formations, setFormations] = useState(null)
  const [erreur, setErreur] = useState(null)
  // Le filtre choisi est gardé dans l'adresse (?filtre=a_traiter) : le compteur de la barre
  // du haut peut ainsi ouvrir la page directement sur « À traiter ».
  const [parametres, setParametres] = useSearchParams()
  const filtre = parametres.get('filtre') ?? 'toutes'
  const setFiltre = (valeur) => setParametres(valeur === 'toutes' ? {} : { filtre: valeur })

  useEffect(() => {
    fetch('/api/admin/formations')
      .then(async (reponse) => {
        const json = await reponse.json()
        if (reponse.ok) setFormations(json)
        else setErreur(json.erreur ?? 'Chargement impossible')
      })
      .catch(() => setErreur('Chargement impossible'))
  }, [])

  if (erreur) return <p className="erreur">{erreur}</p>
  if (!formations) return <p>Chargement…</p>
  if (formations.length === 0) return <p>Aucune formation pour le moment. Commencez par en créer une.</p>

  const actif = FILTRES.find((f) => f.valeur === filtre) ?? FILTRES[0]
  const visibles = formations.filter(actif.garder)

  return (
    <>
      <div className="filtres">
        {FILTRES.map((f) => (
          <button key={f.valeur} type="button" className={filtre === f.valeur ? 'actif' : ''} onClick={() => setFiltre(f.valeur)}>
            {f.libelle} ({formations.filter(f.garder).length})
          </button>
        ))}
      </div>

      {visibles.length === 0 ? (
        <p>Aucune formation dans cette catégorie.</p>
      ) : (
        <ul className="grille-formations">
          {visibles.map((f) => (
            <li key={f.id}>
              <CarteFormation formation={f} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export default Formations
