// "09:00" → "9 h", "13:30" → "13 h 30"
export function heureCourte(t) {
  const [h, m] = t.split(':')
  return m === '00' ? `${Number(h)} h` : `${Number(h)} h ${m}`
}

// Le « rythme » de la formation, déduit des séances : « Mardi 9 h – 13 h », « Jeudi 13 h – 17 h ».
// On regroupe les séances qui ont le même jour de semaine ET les mêmes horaires.
// Au-delà de 4 groupes, il n'y a pas vraiment de rythme : on n'affiche rien.
export function rythme(seances) {
  const groupes = new Map()
  for (const s of seances) {
    const jour = new Date(s.date + 'T00:00:00Z').getUTCDay()
    const cle = `${jour}|${s.heure_debut}|${s.heure_fin}`
    if (!groupes.has(cle)) groupes.set(cle, { jour, heure_debut: s.heure_debut, heure_fin: s.heure_fin })
  }
  if (groupes.size === 0 || groupes.size > 4) return []
  // Tri dans l'ordre de la semaine française : lundi (1) … dimanche (0 → 7).
  return [...groupes.values()].sort((x, y) => ((x.jour || 7) - (y.jour || 7)) || x.heure_debut.localeCompare(y.heure_debut))
}

// Les jours de la semaine, indexés comme getDay() : 0 = dimanche … 6 = samedi.
export const NOMS_JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
