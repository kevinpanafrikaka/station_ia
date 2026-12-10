import { useEffect, useState } from 'react'

// Composant principal de l'interface.
function App() {
  // "etat" garde la réponse de l'API. Au départ, on n'a rien reçu : null.
  const [etat, setEtat] = useState(null)
  const [erreur, setErreur] = useState(null)

  // useEffect avec [] s'exécute une seule fois, quand la page s'affiche.
  useEffect(() => {
    fetch('/api/sante')
      .then((reponse) => reponse.json()) // on transforme la réponse en objet JavaScript
      .then((donnees) => setEtat(donnees)) // on la garde dans l'état : React réaffiche la page
      .catch(() => setErreur("Impossible de joindre l'API"))
  }, [])

  return (
    <main>
      <h1>Station IA</h1>
      <p>Gestion des formations de la Station IA de l'Institut Français de Guinée.</p>

      <section className="carte">
        <h2>État de l'API</h2>
        {erreur && <p className="erreur">{erreur}</p>}
        {!erreur && !etat && <p>Chargement…</p>}
        {etat && (
          <p>
            {etat.message} (statut : <strong>{etat.statut}</strong>)
          </p>
        )}
      </section>
    </main>
  )
}

export default App
