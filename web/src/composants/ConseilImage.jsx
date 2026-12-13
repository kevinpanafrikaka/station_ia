import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

import { masquerConseilImage } from './preferenceConseilImage.js'

// Fenêtre centrée qui conseille le format 4:5 avant de choisir une image.
// « Compris » et « Ne plus afficher » ouvrent tous les deux le choix du fichier ;
// le second retient en plus de ne plus montrer la fenêtre.
export default function ConseilImage({ surContinuer, surFermer }) {
  const boutonCompris = useRef(null)

  useEffect(() => {
    boutonCompris.current?.focus() // le clavier arrive directement sur « Compris »
    const surTouche = (e) => { if (e.key === 'Escape') surFermer() }
    document.addEventListener('keydown', surTouche)
    return () => document.removeEventListener('keydown', surTouche)
  }, [surFermer])

  function nePlusAfficher() {
    masquerConseilImage()
    surContinuer()
  }

  // createPortal : la fenêtre est placée directement dans <body>, hors de la colonne d'aperçu.
  // Sinon, un parent avec « sticky » ou un filtre peut la rogner ou la placer sous les barres.
  return createPortal(
    // Clic sur le fond sombre = fermer ; clic dans la carte = rien (stopPropagation).
    <div className="fond-modale" onClick={surFermer}>
      <div
        className="modale"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-conseil-image"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Petit cadre portrait pour illustrer le format 4:5 */}
        <div className="illustration-4-5" aria-hidden="true"><span>4:5</span></div>
        <h2 id="titre-conseil-image">Une image en portrait</h2>
        <p>
          Pour un meilleur rendu, choisissez une image au format <strong>4:5</strong>, comme un post
          Instagram (par exemple 1080 × 1350 pixels). Une autre image sera recadrée au centre.
        </p>
        <div className="actions-modale">
          <button type="button" className="bouton-secondaire" onClick={nePlusAfficher}>Ne plus afficher</button>
          <button type="button" ref={boutonCompris} onClick={surContinuer}>Compris</button>
        </div>
      </div>
    </div>,
    document.body
  )
}
