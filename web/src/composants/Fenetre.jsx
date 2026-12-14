import { useEffect } from 'react'
import { createPortal } from 'react-dom'

// Fenêtre centrée réutilisable (ajouter une séance, la modifier, replanifier…).
// « titre » : le titre affiché en haut ; « surFermer » : appelée par Échap, le fond sombre ou Annuler.
// Le contenu (formulaire, boutons) est passé entre les balises : <Fenetre …>contenu</Fenetre>.
export default function Fenetre({ titre, surFermer, children }) {
  useEffect(() => {
    const surTouche = (e) => { if (e.key === 'Escape') surFermer() }
    document.addEventListener('keydown', surTouche)
    return () => document.removeEventListener('keydown', surTouche)
  }, [surFermer])

  // createPortal : la fenêtre est placée directement dans <body>, au-dessus de toute la page.
  return createPortal(
    <div className="fond-modale" onClick={surFermer}>
      <div className="modale modale-formulaire" role="dialog" aria-modal="true" aria-label={titre}
        onClick={(e) => e.stopPropagation()}>
        <h2>{titre}</h2>
        {children}
      </div>
    </div>,
    document.body
  )
}
