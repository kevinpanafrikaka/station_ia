import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Couverture } from '../../composants/CouvertureFormation.jsx'

// Les filtres au-dessus des cartes. « garder » dit si une formation passe le filtre.
const FILTRES = [
  { valeur: 'toutes', libelle: 'Toutes', garder: () => true },
  { valeur: 'publiees', libelle: 'Publiées', garder: (f) => f.publiee === 1 },
  { valeur: 'masquees', libelle: 'Masquées', garder: (f) => f.publiee === 0 },
  { valeur: 'a_traiter', libelle: 'À traiter', garder: (f) => f.candidatures_en_attente > 0 },
  { valeur: 'sans_session', libelle: 'Sans session à venir', garder: (f) => f.sessions_a_venir === 0 },
]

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
            <li key={f.id} className="carte-formation">
              <Couverture formation={f} />
              <div className="corps-carte">
                {f.publiee === 1
                  ? <span className="badge ouvert">Publiée</span>
                  : <span className="badge">Masquée</span>}
                {/* Le lien du titre couvre toute la carte (voir .lien-carte::after dans index.css). */}
                <h3><Link to={`/espace/formations/${f.id}`} className="lien-carte">{f.titre}</Link></h3>
                <p className="detail">{texteSession(f)}</p>
                <p className="detail"><span className="texte-long">Durée : </span>{f.duree_heures} h</p>
                {f.candidatures_en_attente > 0 && (
                  // Le « #candidatures » emmène directement à la section Candidatures de la fiche.
                  <Link to={`/espace/formations/${f.id}#candidatures`} className="badge en_attente lien-dessus">
                    {f.candidatures_en_attente} <span className="texte-long">{f.candidatures_en_attente === 1 ? 'candidature' : 'candidatures'}</span> à traiter
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export default Formations
