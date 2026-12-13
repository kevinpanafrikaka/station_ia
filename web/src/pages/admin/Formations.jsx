import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import CarteFormation from '../../composants/CarteFormation.jsx'

// Les filtres au-dessus des cartes. « garder » dit si une formation passe le filtre.
// Une formation peut passer plusieurs filtres (ex. : session de janvier en cours ET
// session de mars ouverte aux candidatures) : les nombres ne s'additionnent donc pas.
const FILTRES = [
  { valeur: 'toutes', libelle: 'Toutes', garder: () => true },
  { valeur: 'publiees', libelle: 'Publiées', garder: (f) => f.publiee === 1 },
  { valeur: 'masquees', libelle: 'Masquées', garder: (f) => f.publiee === 0 },
  // Le public peut candidater en ce moment (mêmes règles que le formulaire public).
  { valeur: 'ouvertes', libelle: 'Candidatures ouvertes', garder: (f) => f.sessions_ouvertes > 0 },
  // Une session a commencé et n'est pas finie.
  { valeur: 'en_cours', libelle: 'En cours', garder: (f) => f.sessions_en_cours > 0 },
  // Au moins une session finie, et plus rien en cours ni à venir
  // (sessions_a_venir compte les sessions pas encore finies).
  { valeur: 'terminees', libelle: 'Terminées', garder: (f) => f.sessions_terminees > 0 && f.sessions_a_venir === 0 },
  // Candidatures en attente sur une session pas encore commencée.
  { valeur: 'a_traiter', libelle: 'À traiter', garder: (f) => f.candidatures_en_attente > 0 },
  // Formation créée mais encore aucune session programmée.
  { valeur: 'sans_session', libelle: 'Sans session', garder: (f) => f.sessions_total === 0 },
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

  // Sur téléphone, la rangée de filtres défile : on la fait glisser pour que le filtre
  // actif soit visible (utile quand on arrive par le compteur, sur « À traiter »).
  const rangee = useRef(null)
  useEffect(() => {
    const bouton = rangee.current?.querySelector('.actif')
    if (!bouton) return
    const r = rangee.current
    r.scrollLeft = bouton.offsetLeft - r.offsetLeft - (r.clientWidth - bouton.offsetWidth) / 2
  }, [filtre, formations])

  if (erreur) return <p className="erreur">{erreur}</p>
  if (!formations) return <p>Chargement…</p>
  if (formations.length === 0) return <p>Aucune formation pour le moment. Commencez par en créer une.</p>

  const actif = FILTRES.find((f) => f.valeur === filtre) ?? FILTRES[0]
  const visibles = formations.filter(actif.garder)

  return (
    <>
      <div className="filtres defilants" ref={rangee}>
        {FILTRES.map((f) => (
          <button key={f.valeur} type="button" className={actif.valeur === f.valeur ? 'actif' : ''} onClick={() => setFiltre(f.valeur)}>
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
