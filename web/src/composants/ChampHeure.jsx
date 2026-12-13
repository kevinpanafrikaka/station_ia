import MenuDeroulant from './MenuDeroulant.jsx'

// Choix d'une heure, qui remplace <input type="time">.
// C'est simplement notre MenuDeroulant, rempli avec des créneaux de 15 minutes de 6 h à 22 h.
// La valeur reste une chaîne 'HH:MM' (ex. '09:00'), comme avant.

const CRENEAUX = []
for (let minutes = 6 * 60; minutes <= 22 * 60; minutes += 15) {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0')
  const m = String(minutes % 60).padStart(2, '0')
  CRENEAUX.push(`${h}:${m}`)
}

// '09:00' -> '9 h', '13:30' -> '13 h 30' (la façon de lire une heure en français)
function heureLisible(hhmm) {
  const [h, m] = hhmm.split(':')
  return m === '00' ? `${Number(h)} h` : `${Number(h)} h ${m}`
}

export default function ChampHeure({ valeur, surChangement, etiquette, id }) {
  // Une heure déjà enregistrée hors de la grille (ex. 09:10) reste affichée et sélectionnée.
  const liste = valeur && !CRENEAUX.includes(valeur) ? [...CRENEAUX, valeur].sort() : CRENEAUX
  return (
    <MenuDeroulant
      id={id}
      className="champ-heure"
      valeur={valeur}
      surChangement={surChangement}
      etiquette={etiquette}
      texteVide="--:--"
      options={liste.map((h) => ({ valeur: h, libelle: heureLisible(h) }))}
    />
  )
}
