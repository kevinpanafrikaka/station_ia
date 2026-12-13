import { useEffect, useState } from 'react'
import { Link } from 'react-router'

// "2027-02-02" → « mardi 2 févr. »
function formaterJour(dateIso) {
  return new Date(dateIso + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })
}

// Page d'accueil publique : présentation courte, accès au catalogue et prochains accès libres.
function Accueil() {
  const [accesLibre, setAccesLibre] = useState([])

  useEffect(() => {
    // Les accès libres sont des « formations » de type acces_libre : on les prend dans le catalogue.
    fetch('/api/formations')
      .then((r) => (r.ok ? r.json() : []))
      .then((liste) => setAccesLibre(liste.filter((f) => f.type === 'acces_libre' && f.prochaine_session)))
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

      {/* N'apparaît que s'il y a des accès libres à venir. */}
      {accesLibre.length > 0 && (
        <div className="carte acces-libre-accueil">
          <h2>Prochains accès libres</h2>
          <ul>
            {accesLibre.map((f) => (
              <li key={f.slug}>
                <Link to={`/formations/${f.slug}`}>{f.titre}</Link> · à partir du {formaterJour(f.prochaine_session)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

export default Accueil
