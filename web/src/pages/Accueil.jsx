import { Link } from 'react-router'

// Page d'accueil publique : présentation courte et accès au catalogue.
function Accueil() {
  return (
    <section className="accueil">
      <h1>Station IA</h1>
      <p>
        La Station IA de l'Institut Français de Guinée propose des formations pratiques
        à l'intelligence artificielle et aux outils numériques.
      </p>
      <p>Consultez les formations ouvertes et envoyez votre candidature en ligne.</p>
      <Link to="/formations" className="bouton-lien">Voir les formations</Link>
    </section>
  )
}

export default Accueil
