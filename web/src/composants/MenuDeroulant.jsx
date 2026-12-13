import { useEffect, useId, useRef, useState } from 'react'

// Menu déroulant « maison », qui remplace le <select> natif du navigateur.
//
// Utilisation :
//   <MenuDeroulant
//     valeur={role}
//     surChangement={setRole}
//     options={[{ valeur: 'admin', libelle: 'Admin' }, { valeur: 'formateur', libelle: 'Formateur' }]}
//     etiquette="Rôle"            // lu par les lecteurs d'écran si aucun <label> visible
//   />
//
// Ce que le composant gère lui-même (c'est ce que le <select> natif faisait pour nous) :
// - souris : clic sur le bouton pour ouvrir, clic sur une option pour choisir, clic ailleurs pour fermer ;
// - clavier : flèches haut/bas, Début/Fin, Entrée ou Espace pour choisir, Échap pour fermer,
//   et une lettre pour sauter à la première option qui commence par elle ;
// - lecteurs d'écran : rôles ARIA « listbox » et « option », et l'option active annoncée.
export default function MenuDeroulant({
  valeur,
  surChangement,
  options,
  texteVide = 'Choisir…',
  etiquette,
  desactive = false,
  className = '',
  id,
}) {
  const [ouvert, setOuvert] = useState(false)
  // Index de l'option « survolée » au clavier (pas forcément celle qui est choisie).
  const [actif, setActif] = useState(-1)
  const racine = useRef(null)
  const liste = useRef(null)
  const bouton = useRef(null)
  const idAuto = useId()
  const idListe = `${id ?? idAuto}-liste`

  const indexChoisi = options.findIndex((o) => o.valeur === valeur)
  const choisi = options[indexChoisi]

  // Fermer quand on clique en dehors du composant.
  useEffect(() => {
    if (!ouvert) return
    function surClic(e) {
      if (racine.current && !racine.current.contains(e.target)) setOuvert(false)
    }
    document.addEventListener('pointerdown', surClic)
    return () => document.removeEventListener('pointerdown', surClic)
  }, [ouvert])

  // Garder l'option active visible quand on descend au clavier dans une longue liste.
  useEffect(() => {
    if (!ouvert || actif < 0 || !liste.current) return
    liste.current.children[actif]?.scrollIntoView({ block: 'nearest' })
  }, [ouvert, actif])

  function ouvrir() {
    if (desactive) return
    setActif(indexChoisi >= 0 ? indexChoisi : premierUtilisable(0, 1))
    setOuvert(true)
  }

  function choisir(i) {
    const o = options[i]
    if (!o || o.desactive) return
    surChangement(o.valeur)
    setOuvert(false)
    bouton.current?.focus()
  }

  // Cherche la prochaine option non désactivée, en partant de « depart » dans le sens « pas » (+1 ou -1).
  function premierUtilisable(depart, pas) {
    for (let i = depart; i >= 0 && i < options.length; i += pas) {
      if (!options[i].desactive) return i
    }
    return -1
  }

  function surTouche(e) {
    if (desactive) return
    if (!ouvert) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        ouvrir()
      }
      return
    }
    switch (e.key) {
      case 'ArrowDown': {
        e.preventDefault()
        const i = premierUtilisable(actif + 1, 1)
        if (i >= 0) setActif(i)
        break
      }
      case 'ArrowUp': {
        e.preventDefault()
        const i = premierUtilisable(actif - 1, -1)
        if (i >= 0) setActif(i)
        break
      }
      case 'Home':
        e.preventDefault()
        setActif(premierUtilisable(0, 1))
        break
      case 'End':
        e.preventDefault()
        setActif(premierUtilisable(options.length - 1, -1))
        break
      case 'Enter':
      case ' ':
        e.preventDefault()
        choisir(actif)
        break
      case 'Escape':
        e.preventDefault()
        setOuvert(false)
        break
      case 'Tab':
        setOuvert(false)
        break
      default:
        // Une lettre : aller à la première option qui commence par cette lettre.
        if (e.key.length === 1) {
          const lettre = e.key.toLowerCase()
          const i = options.findIndex((o) => !o.desactive && String(o.libelle).toLowerCase().startsWith(lettre))
          if (i >= 0) setActif(i)
        }
    }
  }

  return (
    <div ref={racine} className={`menu-deroulant${ouvert ? ' ouvert' : ''}${desactive ? ' desactive' : ''} ${className}`}>
      <button
        ref={bouton}
        id={id}
        type="button"
        className="bouton-champ"
        aria-haspopup="listbox"
        aria-expanded={ouvert}
        aria-controls={idListe}
        aria-label={etiquette}
        aria-activedescendant={ouvert && actif >= 0 ? `${idListe}-${actif}` : undefined}
        disabled={desactive}
        onClick={() => (ouvert ? setOuvert(false) : ouvrir())}
        onKeyDown={surTouche}
      >
        <span className={choisi ? '' : 'texte-vide'}>{choisi ? choisi.libelle : texteVide}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>

      {ouvert && (
        <ul ref={liste} id={idListe} role="listbox" className="liste-menu" aria-label={etiquette}>
          {options.map((o, i) => (
            <li
              key={String(o.valeur)}
              id={`${idListe}-${i}`}
              role="option"
              aria-selected={o.valeur === valeur}
              aria-disabled={o.desactive || undefined}
              className={`${i === actif ? 'actif' : ''}${o.valeur === valeur ? ' choisi' : ''}${o.desactive ? ' desactive' : ''}`}
              // pointerdown + preventDefault : le bouton garde le focus (sinon il le perd avant le clic).
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => choisir(i)}
              onPointerEnter={() => !o.desactive && setActif(i)}
            >
              <span>{o.libelle}</span>
              {o.valeur === valeur && (
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10" /></svg>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
