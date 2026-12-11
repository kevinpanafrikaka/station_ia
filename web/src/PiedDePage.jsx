import { Link } from 'react-router'
import { contact } from './contact.js'

// L'année affichée dans le copyright, calculée une fois au chargement de l'app
// (et non à chaque affichage du composant).
const annee = new Date().getFullYear()

// Pied de page commun à toutes les pages : 3 colonnes sur ordinateur,
// empilées les unes sous les autres sur téléphone (voir .pied dans index.css).
function PiedDePage() {
  return (
    <footer className="pied">
      <div className="pied-colonnes">
        <section>
          <img
            className="pied-logo"
            src="/logo-station-ia-blanc.png"
            alt="Station IA – Institut Français de Guinée"
          />
          <p>
            Le lieu de l'Institut Français de Guinée pour se former à l'intelligence
            artificielle et aux outils numériques.
          </p>
        </section>

        <section>
          <h2>Liens</h2>
          <ul>
            <li><Link to="/">Accueil</Link></li>
            <li><Link to="/formations">Formations</Link></li>
            <li><Link to="/connexion">Se connecter</Link></li>
          </ul>
        </section>

        <section>
          <h2>Contact</h2>
          <address>
            <p>{contact.adresse}</p>
            {/* mailto: ouvre l'application d'email, tel: lance l'appel sur téléphone */}
            <p><a href={`mailto:${contact.email}`}>{contact.email}</a></p>
            <p><a href={`tel:${contact.telephone}`}>{contact.telephoneAffiche}</a></p>
          </address>
        </section>
      </div>

      <p className="pied-bas">
        © {annee} Station IA –{' '}
        <a href="https://institutfrancais-guinee.fr/" target="_blank" rel="noreferrer">
          Institut Français de Guinée
        </a>
      </p>
    </footer>
  )
}

export default PiedDePage
