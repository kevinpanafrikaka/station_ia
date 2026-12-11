import { Link } from 'react-router'
import { contact } from './contact.js'

// L'année affichée dans le copyright, calculée une fois au chargement de l'app
// (et non à chaque affichage du composant).
const annee = new Date().getFullYear()

// Petites icônes dessinées en SVG (pas d'image à télécharger, nettes à toutes les tailles).
// « currentColor » leur donne la couleur du texte autour, définie dans le CSS.
const chemins = {
  lieu: 'M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z',
  email: 'M3 5h18v14H3zM3 5l9 7 9-7',
  telephone: 'M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.6 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.6 3.6a1 1 0 0 1-.25 1z',
}
function Icone({ nom }) {
  // aria-hidden : l'icône est décorative, le lecteur d'écran lit seulement le texte à côté
  const plein = nom !== 'email'
  return (
    <svg className="pied-icone" viewBox="0 0 24 24" aria-hidden="true"
      fill={plein ? 'currentColor' : 'none'} stroke={plein ? 'none' : 'currentColor'}
      strokeWidth="2" strokeLinejoin="round">
      <path d={chemins[nom]} />
    </svg>
  )
}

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
            Le premier espace dédié à un usage éthique de l'intelligence artificielle,
            ouvert à tous à Conakry. Pas de prérequis techniques : juste l'envie de faire.
          </p>
        </section>

        <section>
          <h2>Liens</h2>
          <ul className="pied-liens">
            <li><Link to="/">Accueil</Link></li>
            <li><Link to="/formations">Formations</Link></li>
            <li><Link to="/connexion">Se connecter</Link></li>
          </ul>
        </section>

        <section>
          <h2>Contact</h2>
          <address>
            <ul className="pied-contact">
              <li>
                <Icone nom="lieu" />
                <span className="pied-adresse">{contact.adresse}</span>
              </li>
              <li>
                <Icone nom="email" />
                {/* mailto: ouvre l'application d'email */}
                <a href={`mailto:${contact.email}`}>{contact.email}</a>
              </li>
              <li>
                <Icone nom="telephone" />
                {/* tel: lance l'appel sur téléphone */}
                <a href={`tel:${contact.telephone}`}>{contact.telephoneAffiche}</a>
              </li>
            </ul>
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
