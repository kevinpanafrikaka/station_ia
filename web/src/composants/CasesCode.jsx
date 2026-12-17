import { useRef } from 'react'
import './CasesCode.css'

// Saisie d'un code à 6 chiffres en 6 cases séparées (comme dans la plupart des applis).
// - taper un chiffre passe tout seul à la case suivante ;
// - Retour arrière dans une case vide revient à la case précédente ;
// - coller un code entier (même « 048 162 ») remplit toutes les cases d'un coup.
// « valeur » est une chaîne de 0 à 6 chiffres ; « surChangement » reçoit la nouvelle chaîne.
const LONGUEUR = 6

function CasesCode({ valeur, surChangement, surComplet, autoFocus = false, desactive = false }) {
  const cases = useRef([]) // les 6 <input>, pour déplacer le curseur

  function changer(nouveau) {
    const propre = nouveau.replace(/\D/g, '').slice(0, LONGUEUR)
    surChangement(propre)
    // Curseur sur la première case vide (ou la dernière si tout est rempli).
    // setTimeout 0 : on attend que React ait affiché la nouvelle valeur, sinon la case qui reçoit
    // le curseur verrait encore l'ancienne valeur (et le renverrait vers la mauvaise case).
    setTimeout(() => cases.current[Math.min(propre.length, LONGUEUR - 1)]?.focus(), 0)
    if (propre.length === LONGUEUR) surComplet?.(propre)
  }

  function saisir(index, texte) {
    const chiffres = texte.replace(/\D/g, '')
    if (!chiffres) return
    // On remplace à partir de la case touchée ; un texte collé de plusieurs chiffres déborde sur les suivantes.
    changer(valeur.slice(0, index) + chiffres)
  }

  function touche(index, e) {
    if (e.key === 'Backspace') {
      e.preventDefault()
      // Efface le chiffre de cette case, ou celui d'avant si la case est vide.
      const cible = valeur[index] ? index : index - 1
      if (cible >= 0) changer(valeur.slice(0, cible))
    } else if (e.key === 'ArrowLeft' && index > 0) {
      cases.current[index - 1]?.focus()
    } else if (e.key === 'ArrowRight' && index < LONGUEUR - 1) {
      cases.current[index + 1]?.focus()
    }
  }

  return (
    <div className="cases-code" role="group" aria-label="Code à 6 chiffres">
      {Array.from({ length: LONGUEUR }, (_, i) => (
        <input
          key={i}
          ref={(el) => { cases.current[i] = el }}
          className={valeur[i] ? 'remplie' : ''}
          value={valeur[i] ?? ''}
          // inputMode numeric : sur téléphone, le clavier des chiffres s'ouvre directement.
          inputMode="numeric"
          // one-time-code sur la 1re case : le téléphone peut proposer le code reçu.
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Chiffre ${i + 1}`}
          autoFocus={autoFocus && i === 0}
          disabled={desactive}
          // On ne peut écrire que dans la première case vide : le code se remplit dans l'ordre.
          onFocus={(e) => { if (i > valeur.length) cases.current[valeur.length]?.focus(); else e.target.select() }}
          onChange={(e) => saisir(i, e.target.value)}
          onPaste={(e) => {
            e.preventDefault()
            const colle = e.clipboardData.getData('text').replace(/\D/g, '')
            // Un code complet collé remplace tout ; quelques chiffres complètent à partir de cette case.
            changer(colle.length >= LONGUEUR ? colle : valeur.slice(0, i) + colle)
          }}
          onKeyDown={(e) => touche(i, e)}
        />
      ))}
    </div>
  )
}

export default CasesCode
