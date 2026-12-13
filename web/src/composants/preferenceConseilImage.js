// Mémorise « Ne plus afficher » du conseil 4:5 dans le navigateur (localStorage).
// Ce choix reste sur cet appareil et ce navigateur seulement.
const CLE = 'station-ia:conseil-image-masque'

export function conseilImageMasque() {
  try {
    return localStorage.getItem(CLE) === '1'
  } catch {
    return false // navigateur qui bloque localStorage : on affiche le conseil
  }
}

export function masquerConseilImage() {
  try { localStorage.setItem(CLE, '1') } catch { /* rien : on continue quand même */ }
}
