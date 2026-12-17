import { Fragment } from 'react'
import { ONGLETS } from './ongletsListe.js'

// Les quatre onglets d'une formation (numérotés, choix de Kevin), partagés par la fiche
// et par l'écran d'un candidat : on garde le même repère sur les deux pages.
// surChoix(valeur) est appelé au clic ; chaque page décide quoi faire (changer le #, ou revenir à la fiche).
function OngletsFormation({ formation, actif, surChoix }) {
  return (
    <nav className="etapes-creation onglets-fiche" aria-label="Sections de la formation">
      {ONGLETS.map((o, i) => (
        <Fragment key={o.valeur}>
          {i > 0 && <span className="trait" aria-hidden="true" />}
          <button
            type="button"
            className={actif === o.valeur ? 'active' : ''}
            aria-current={actif === o.valeur ? 'page' : undefined}
            title={o.libelle}
            onClick={() => surChoix(o.valeur)}
          >
            <span className="numero">{i + 1}</span>
            <span className="libelle">{o.libelle}</span>
            {o.valeur === 'seances' && <span className="compte">{formation.nb_seances ?? 0}</span>}
            {o.valeur === 'candidatures' && <span className="compte">{formation.nb_candidatures ?? 0}</span>}
          </button>
        </Fragment>
      ))}
    </nav>
  )
}

export default OngletsFormation
