import { useState } from 'react'

// Un champ caché (mot de passe, code secret) avec un bouton « œil » pour l'afficher.
// Toutes les autres props (name, value, onChange, required, minLength, placeholder…)
// sont transmises telles quelles à l'<input> grâce à "...autres".
function ChampSecret({ ...autres }) {
  const [visible, setVisible] = useState(false)

  return (
    <span className="champ-secret">
      {/* type="text" affiche le contenu, type="password" le cache */}
      <input {...autres} type={visible ? 'text' : 'password'} />
      <button
        type="button" // sinon, un clic sur l'œil enverrait le formulaire
        className="bouton-oeil"
        onClick={() => setVisible(!visible)}
        aria-label={visible ? 'Masquer' : 'Afficher'}
        title={visible ? 'Masquer' : 'Afficher'}
      >
        {visible ? <OeilBarre /> : <Oeil />}
      </button>
    </span>
  )
}

// Icônes SVG dessinées dans le code : rien à télécharger.
function Oeil() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function OeilBarre() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 19c-6.5 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 5c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </svg>
  )
}

export default ChampSecret
