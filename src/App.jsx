import { useEffect, useState } from 'react'

// Transforme "2027-01-12" en "12 janvier 2027".
function formaterDate(dateIso) {
  return new Date(dateIso + 'T00:00:00').toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

// Affiche une formation du catalogue.
// "formation" est une "prop" : une donnée que le composant parent lui transmet.
function CarteFormation({ formation }) {
  return (
    <article className="carte">
      <h3>{formation.titre}</h3>
      <p>{formation.description}</p>
      <p className="detail">
        Durée : {formation.duree_heures} h
        {formation.prochaine_session
          ? ` · Prochaine session : ${formaterDate(formation.prochaine_session)}`
          : ' · Aucune session prévue'}
      </p>
      {formation.candidatures_ouvertes === 1 ? (
        <p className="badge ouvert">Candidatures ouvertes</p>
      ) : (
        <p className="badge">Bientôt</p>
      )}
    </article>
  )
}

// Composant principal : pour l'instant, la page du catalogue.
function App() {
  const [formations, setFormations] = useState([]) // la liste reçue de l'API
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState(null)

  // Au premier affichage ([] = une seule fois), on demande le catalogue à l'API.
  useEffect(() => {
    fetch('/api/formations')
      .then((reponse) => {
        if (!reponse.ok) throw new Error('Réponse invalide')
        return reponse.json()
      })
      .then((donnees) => setFormations(donnees))
      .catch(() => setErreur('Impossible de charger les formations.'))
      .finally(() => setChargement(false))
  }, [])

  return (
    <main>
      <h1>Station IA</h1>
      <p>Les formations de la Station IA de l'Institut Français de Guinée.</p>

      <h2>Nos formations</h2>
      {chargement && <p>Chargement…</p>}
      {erreur && <p className="erreur">{erreur}</p>}
      {!chargement && !erreur && formations.length === 0 && (
        <p>Aucune formation publiée pour le moment.</p>
      )}

      <div className="grille">
        {/* map() crée une carte par formation. "key" aide React à suivre chaque élément. */}
        {formations.map((formation) => (
          <CarteFormation key={formation.id} formation={formation} />
        ))}
      </div>
    </main>
  )
}

export default App
