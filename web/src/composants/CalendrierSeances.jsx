import { useState } from 'react'
import { heureCourte } from './heures.js'

const NOMS_JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

// Date → "2027-01-12". On travaille en UTC pour qu'un fuseau horaire ne décale jamais le jour.
const iso = (d) => d.toISOString().slice(0, 10)

// Toutes les cases d'un mois, en semaines complètes qui commencent le lundi.
// Exemple : janvier 2027 commence un vendredi, donc la grille démarre le lundi 28 décembre.
function casesDuMois(annee, mois) {
  const premier = new Date(Date.UTC(annee, mois, 1))
  const nbJours = new Date(Date.UTC(annee, mois + 1, 0)).getUTCDate() // jour 0 du mois suivant = dernier jour
  const decalage = (premier.getUTCDay() + 6) % 7 // lundi = 0 … dimanche = 6
  const total = Math.ceil((decalage + nbJours) / 7) * 7
  return Array.from({ length: total }, (_, i) => new Date(Date.UTC(annee, mois, 1 - decalage + i)))
}

// Le calendrier mensuel des séances d'une formation.
// « surClicSeance(seance) » : clic sur une séance ; « surClicJour(date) » : clic sur un jour libre de la période.
export default function CalendrierSeances({ formation, seances, surClicSeance, surClicJour }) {
  // Mois affiché : celui du début de la formation au départ.
  const debut = new Date(formation.date_debut + 'T00:00:00Z')
  const fin = new Date(formation.date_fin + 'T00:00:00Z')
  const [mois, setMois] = useState({ annee: debut.getUTCFullYear(), mois: debut.getUTCMonth() })
  // Calculé une seule fois : la date du jour, pour griser les séances passées.
  const [aujourdhui] = useState(() => new Date().toLocaleDateString('sv-SE')) // 'sv-SE' donne AAAA-MM-JJ

  // On ne peut naviguer qu'entre le mois du début et celui de la fin.
  const indice = (a, m) => a * 12 + m
  const actuel = indice(mois.annee, mois.mois)
  const premierMois = indice(debut.getUTCFullYear(), debut.getUTCMonth())
  const dernierMois = indice(fin.getUTCFullYear(), fin.getUTCMonth())
  const deplacer = (pas) => {
    const n = actuel + pas
    setMois({ annee: Math.floor(n / 12), mois: n % 12 })
  }

  // Les séances rangées par date : { "2027-01-12": [séance, …] }.
  const parDate = {}
  for (const s of seances) (parDate[s.date] ??= []).push(s)

  const titre = new Date(Date.UTC(mois.annee, mois.mois, 1))
    .toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

  return (
    <div className="calendrier-seances">
      <div className="nav-mois">
        <button type="button" className="bouton-secondaire" aria-label="Mois précédent"
          disabled={actuel <= premierMois} onClick={() => deplacer(-1)}>‹</button>
        <strong>{titre}</strong>
        <button type="button" className="bouton-secondaire" aria-label="Mois suivant"
          disabled={actuel >= dernierMois} onClick={() => deplacer(1)}>›</button>
      </div>

      <div className="grille-mois">
        {NOMS_JOURS.map((j) => <div key={j} className="jour-semaine">{j}</div>)}
        {casesDuMois(mois.annee, mois.mois).map((d) => {
          const date = iso(d)
          const horsMois = d.getUTCMonth() !== mois.mois
          const dansPeriode = date >= formation.date_debut && date <= formation.date_fin
          const duJour = parDate[date] ?? []
          // Un jour avec une séance a sa case entière en bleu (grise si la date est passée).
          const avecSeance = duJour.length > 0 && (date < aujourdhui ? 'avec-seance passee' : 'avec-seance')
          const classes = ['case-jour', horsMois && 'hors-mois', dansPeriode && 'dans-periode', avecSeance, date === aujourdhui && 'aujourdhui']
          return (
            <div key={date} data-date={date} className={classes.filter(Boolean).join(' ')}>
              {/* Un jour libre de la période est cliquable : il ouvre l'ajout d'une séance ce jour-là. */}
              {dansPeriode && duJour.length === 0 ? (
                <button type="button" className="numero-jour libre" aria-label={`Ajouter une séance le ${d.getUTCDate()}`}
                  onClick={() => surClicJour(date)}>
                  {d.getUTCDate()}<span className="plus">+</span>
                </button>
              ) : (
                <span className="numero-jour">{d.getUTCDate()}</span>
              )}
              {duJour.map((s) => (
                <button key={s.id} type="button" className={`etiquette-seance${date < aujourdhui ? ' passee' : ''}`}
                  onClick={() => surClicSeance(s)}>
                  <span className="heure-longue">{heureCourte(s.heure_debut)} – {heureCourte(s.heure_fin)}</span>
                  <span className="heure-courte">{heureCourte(s.heure_debut)}</span>
                </button>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
