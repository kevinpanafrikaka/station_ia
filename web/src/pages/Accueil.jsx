import { useEffect, useState } from 'react'
import { Link } from 'react-router'

// « mardi 2 févr. · 9 h – 17 h »
function formaterJour(j) {
  const jour = new Date(j.date + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })
  const heure = (t) => (t.endsWith(':00') ? `${Number(t.slice(0, 2))} h` : `${Number(t.slice(0, 2))} h ${t.slice(3)}`)
  return `${jour} · ${heure(j.heure_debut)} – ${heure(j.heure_fin)}`
}

// Page d'accueil publique : présentation courte, accès au catalogue et prochains jours d'accès libre.
function Accueil() {
  const [accesLibre, setAccesLibre] = useState([])

  useEffect(() => {
    fetch('/api/acces-libre')
      .then((r) => (r.ok ? r.json() : []))
      .then(setAccesLibre)
  }, [])

  return (
    <section className="accueil">
      <h1>Station IA</h1>
      <p>
        La Station IA de l'Institut Français de Guinée propose des formations pratiques
        à l'intelligence artificielle et aux outils numériques.
      </p>
      <p>Consultez les formations ouvertes et envoyez votre candidature en ligne.</p>
      <Link to="/formations" className="bouton-lien">Voir les formations</Link>

      {/* N'apparaît que s'il y a des jours d'accès libre à venir. */}
      {accesLibre.length > 0 && (
        <div className="carte acces-libre-accueil">
          <h2>Prochains jours d'accès libre</h2>
          <p className="detail">La Station est ouverte à tous ces jours-là.</p>
          <ul>
            {accesLibre.map((j) => <li key={j.date + j.heure_debut}>{formaterJour(j)}</li>)}
          </ul>
        </div>
      )}
    </section>
  )
}

export default Accueil
