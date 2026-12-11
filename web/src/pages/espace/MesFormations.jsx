import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router'
import Formations from '../admin/Formations.jsx'

// "2027-01-12" -> "12 janv. 2027"
function formaterDate(iso) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

// Onglet « Mes formations » : une seule adresse (/espace/formations), un contenu selon le rôle.
// - admin : toutes les formations, à gérer (page Formations) ;
// - apprenant / formateur : seulement les sessions qui le concernent.
function MesFormations() {
  const { utilisateur } = useOutletContext()
  if (utilisateur.role === 'admin') return <Formations />
  return <MesSessions />
}

function MesSessions() {
  const [sessions, setSessions] = useState(null)
  const [erreur, setErreur] = useState(null)

  useEffect(() => {
    fetch('/api/moi/formations')
      .then(async (reponse) => {
        const json = await reponse.json()
        if (reponse.ok) setSessions(json)
        else setErreur(json.erreur ?? 'Chargement impossible')
      })
      .catch(() => setErreur('Chargement impossible'))
  }, [])

  if (erreur) return <p className="erreur">{erreur}</p>
  if (!sessions) return <p>Chargement…</p>

  return (
    <>
      <h1>Mes formations</h1>
      {sessions.length === 0 ? (
        <p>Vous n'êtes inscrit(e) à aucune formation pour le moment.</p>
      ) : (
        <ul className="liste-mes-formations">
          {sessions.map((s) => (
            <li key={s.session_id} className="carte">
              <h3>{s.titre}</h3>
              <p className="detail">
                Du {formaterDate(s.date_debut)} au {formaterDate(s.date_fin)} · {s.duree_heures} h
              </p>
              <p className="detail">
                {s.mon_role === 'formateur'
                  ? 'Vous animez cette session.'
                  : s.formateur_prenom ? `Formateur : ${s.formateur_prenom} ${s.formateur_nom}` : 'Formateur : à confirmer'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export default MesFormations
