import { useEffect, useId, useRef, useState } from 'react'
import { DayPicker } from 'react-day-picker'
import { fr } from 'react-day-picker/locale'

// Champ de date « maison », qui remplace <input type="date">.
// La valeur reste une chaîne 'AAAA-MM-JJ', exactement comme avant : l'API n'a pas besoin de changer.
//
//   <ChampDate valeur={session.date_debut} surChangement={(v) => ...} min="2027-01-12" max="2027-01-28" />
//
// react-day-picker s'occupe de la grille du mois, du clavier (flèches, Page préc./suiv.) et du français ;
// tout le reste (le bouton, la fenêtre qui s'ouvre, les couleurs) est à nous.

// 'AAAA-MM-JJ' -> Date à minuit, heure locale. (new Date('2027-01-12') serait minuit UTC,
// ce qui peut afficher la veille selon le fuseau : on découpe donc la chaîne nous-mêmes.)
function versDate(texte) {
  if (!texte) return undefined
  const [a, m, j] = texte.split('-').map(Number)
  return new Date(a, m - 1, j)
}

// Date -> 'AAAA-MM-JJ'
function versTexte(date) {
  const deux = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${deux(date.getMonth() + 1)}-${deux(date.getDate())}`
}

const FORMAT_AFFICHE = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })

export default function ChampDate({ valeur, surChangement, min, max, facultatif = false, texteVide = 'Choisir une date', id, etiquette }) {
  const [ouvert, setOuvert] = useState(false)
  const racine = useRef(null)
  const bouton = useRef(null)
  const idAuto = useId()
  const date = versDate(valeur)

  // Fermer au clic en dehors, ou avec la touche Échap.
  useEffect(() => {
    if (!ouvert) return
    function surClic(e) {
      if (racine.current && !racine.current.contains(e.target)) setOuvert(false)
    }
    function surTouche(e) {
      if (e.key === 'Escape') {
        setOuvert(false)
        bouton.current?.focus()
      }
    }
    document.addEventListener('pointerdown', surClic)
    document.addEventListener('keydown', surTouche)
    return () => {
      document.removeEventListener('pointerdown', surClic)
      document.removeEventListener('keydown', surTouche)
    }
  }, [ouvert])

  function choisir(d) {
    if (!d) return // un 2e clic sur la date déjà choisie : on la garde
    surChangement(versTexte(d))
    setOuvert(false)
    bouton.current?.focus()
  }

  // Les dates hors de [min, max] sont grisées et non cliquables.
  const interdites = []
  if (min) interdites.push({ before: versDate(min) })
  if (max) interdites.push({ after: versDate(max) })

  return (
    <div ref={racine} className={`champ-date${ouvert ? ' ouvert' : ''}`}>
      <button
        ref={bouton}
        id={id}
        type="button"
        className="bouton-champ"
        aria-haspopup="dialog"
        aria-expanded={ouvert}
        aria-controls={`${idAuto}-calendrier`}
        aria-label={etiquette ? `${etiquette} : ${date ? FORMAT_AFFICHE.format(date) : 'aucune date'}` : undefined}
        onClick={() => setOuvert(!ouvert)}
      >
        <svg className="icone-champ" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" />
        </svg>
        <span className={date ? '' : 'texte-vide'}>{date ? FORMAT_AFFICHE.format(date) : texteVide}</span>
      </button>

      {/* Sur téléphone, un fond sombre derrière le calendrier (caché sur ordinateur par le CSS).
          Il est DANS le composant : un toucher dessus ferme le calendrier sans cliquer ce qu'il y a dessous. */}
      {ouvert && <div className="fond-calendrier" onClick={() => setOuvert(false)} aria-hidden="true" />}
      {ouvert && (
        <div id={`${idAuto}-calendrier`} role="dialog" aria-label={etiquette ?? 'Choisir une date'} className="fenetre-calendrier">
          <DayPicker
            mode="single"
            locale={fr}
            selected={date}
            onSelect={choisir}
            // Le mois affiché à l'ouverture : celui de la date choisie, sinon celui du minimum, sinon aujourd'hui.
            defaultMonth={date ?? versDate(min)}
            disabled={interdites}
            startMonth={versDate(min)}
            endMonth={versDate(max)}
            autoFocus
          />
          {facultatif && date && (
            <button type="button" className="effacer-date" onClick={() => { surChangement(''); setOuvert(false) }}>
              Effacer la date
            </button>
          )}
        </div>
      )}
    </div>
  )
}
