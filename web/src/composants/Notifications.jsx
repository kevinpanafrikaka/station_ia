import { useCallback, useMemo, useRef, useState } from 'react'
import { ContexteNotifications } from './notifier.js'

// Notifications « toast » : une petite bulle en haut à droite (en haut de l'écran sur téléphone).
// - succès : disparaît seule après 4 secondes ;
// - erreur : reste jusqu'à ce qu'on la ferme (on ne doit pas rater une erreur).
// Le fournisseur est posé une seule fois autour de toute l'app (main.jsx) : un toast survit
// donc à un changement de page (ex. « Formation créée » puis ouverture de la fiche).
const DUREE_SUCCES = 4000

export function FournisseurNotifications({ children }) {
  const [toasts, setToasts] = useState([])
  const prochainId = useRef(1)

  const fermer = useCallback((id) => {
    setToasts((liste) => liste.filter((t) => t.id !== id))
  }, [])

  const ajouter = useCallback((type, texte) => {
    const id = prochainId.current++
    // 3 toasts au plus à l'écran : on garde les plus récents.
    setToasts((liste) => [...liste.slice(-2), { id, type, texte }])
    if (type === 'succes') setTimeout(() => fermer(id), DUREE_SUCCES)
  }, [fermer])

  // useMemo : l'objet garde la même identité d'un affichage à l'autre,
  // les pages qui l'utilisent ne se réaffichent pas pour rien.
  const notifier = useMemo(() => ({
    succes: (texte) => ajouter('succes', texte),
    erreur: (texte) => ajouter('erreur', texte),
    // Retire les erreurs encore affichées : à appeler quand la personne réessaie,
    // pour qu'une ancienne erreur (« Code incorrect ») ne reste pas à côté du nouveau résultat.
    effacerErreurs: () => setToasts((liste) => liste.filter((t) => t.type !== 'erreur')),
  }), [ajouter])

  return (
    <ContexteNotifications.Provider value={notifier}>
      {children}
      {/* aria-live : les lecteurs d'écran annoncent le texte dès qu'un toast apparaît. */}
      <div className="zone-toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`} role={t.type === 'erreur' ? 'alert' : 'status'}>
            <span className="icone-toast" aria-hidden="true">
              {t.type === 'succes' ? (
                <svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              ) : (
                <svg viewBox="0 0 24 24"><path d="M12 7v6M12 17h.01" /></svg>
              )}
            </span>
            <p>{t.texte}</p>
            <button type="button" className="fermer-toast" aria-label="Fermer" onClick={() => fermer(t.id)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        ))}
      </div>
    </ContexteNotifications.Provider>
  )
}
