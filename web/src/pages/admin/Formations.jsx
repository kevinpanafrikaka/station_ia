import { useEffect, useState } from 'react'
import { Link } from 'react-router'

// Page admin : la liste de toutes les formations, publiées ou non.
function Formations() {
  const [formations, setFormations] = useState(null)
  const [erreur, setErreur] = useState(null)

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

  return (
    <>
      <p><Link to="/espace">← Mon espace</Link></p>
      <h1>Formations</h1>
      <p><Link to="/espace/formations/nouvelle" className="bouton-lien">Nouvelle formation</Link></p>

      {formations.length === 0 ? (
        <p>Aucune formation pour le moment. Commencez par en créer une.</p>
      ) : (
        <table className="tableau">
          <thead>
            <tr><th>Titre</th><th>Durée</th><th>Statut</th><th>Sessions à venir</th><th></th></tr>
          </thead>
          <tbody>
            {formations.map((f) => (
              <tr key={f.id}>
                <td>{f.titre}</td>
                <td>{f.duree_heures} h</td>
                <td>
                  {f.publiee === 1
                    ? <span className="badge ouvert">Publiée</span>
                    : <span className="badge">Masquée</span>}
                </td>
                <td>{f.sessions_a_venir}</td>
                <td><Link to={`/espace/formations/${f.id}`}>Gérer</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}

export default Formations
