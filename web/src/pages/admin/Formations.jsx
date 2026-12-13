import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import CarteFormation from '../../composants/CarteFormation.jsx'
import MenuDeroulant from '../../composants/MenuDeroulant.jsx'
import { IconePlus } from '../../composants/IconesEspace.jsx'

// Les 4 menus déroulants au-dessus des cartes. Chaque menu a un nom (gardé dans l'adresse,
// ex. ?candidatures=a_traiter) et des choix ; « garder » dit si une formation passe le choix.
// Les menus se combinent : « Publiées » + « À traiter » = les formations qui sont les deux.
const MENUS = [
  {
    nom: 'type',
    libelle: 'Type',
    choix: [
      { valeur: 'formations', libelle: 'Formations', garder: (f) => f.type !== 'acces_libre' },
      { valeur: 'acces_libre', libelle: 'Accès libre', garder: (f) => f.type === 'acces_libre' },
    ],
  },
  {
    nom: 'visibilite',
    libelle: 'Visibilité',
    choix: [
      { valeur: 'publiees', libelle: 'Publiées', garder: (f) => f.publiee === 1 },
      { valeur: 'masquees', libelle: 'Masquées', garder: (f) => f.publiee === 0 },
    ],
  },
  {
    nom: 'deroulement',
    libelle: 'Déroulement',
    choix: [
      // Une session a commencé et n'est pas finie.
      { valeur: 'en_cours', libelle: 'En cours', garder: (f) => f.sessions_en_cours > 0 },
      // Au moins une session finie, et plus rien en cours ni à venir
      // (sessions_a_venir compte les sessions pas encore finies).
      { valeur: 'terminees', libelle: 'Terminées', garder: (f) => f.sessions_terminees > 0 && f.sessions_a_venir === 0 },
    ],
  },
  {
    nom: 'candidatures',
    libelle: 'Candidatures',
    choix: [
      // Le public peut candidater en ce moment (mêmes règles que le formulaire public).
      { valeur: 'ouvertes', libelle: 'Ouvertes', garder: (f) => f.sessions_ouvertes > 0 },
      // Candidatures en attente sur une session pas encore commencée.
      { valeur: 'a_traiter', libelle: 'À traiter', garder: (f) => f.candidatures_en_attente > 0 },
    ],
  },
]

// Page admin : toutes les formations, publiées ou non, sous forme de cartes.
function Formations() {
  const [formations, setFormations] = useState(null)
  const [erreur, setErreur] = useState(null)
  // Les choix sont gardés dans l'adresse : le compteur de la barre du haut peut ainsi
  // ouvrir la page directement sur ?candidatures=a_traiter, et le bouton Retour fonctionne.
  const [parametres, setParametres] = useSearchParams()

  // Le choix d'un menu, ou null si le menu est sur « tout » (ou si l'adresse contient
  // une valeur inconnue).
  const choixDe = (menu) => menu.choix.find((c) => c.valeur === parametres.get(menu.nom)) ?? null

  const changer = (menu, valeur) => {
    const suivants = new URLSearchParams(parametres)
    if (valeur) suivants.set(menu.nom, valeur)
    else suivants.delete(menu.nom)
    setParametres(suivants)
  }

  useEffect(() => {
    fetch('/api/admin/formations')
      .then(async (reponse) => {
        const json = await reponse.json()
        if (reponse.ok) setFormations(json)
        else setErreur(json.erreur ?? 'Chargement impossible')
      })
      .catch(() => setErreur('Chargement impossible'))
  }, [])

  if (erreur) return <p className="erreur">{erreur}</p>
  if (!formations) return <p>Chargement…</p>
  const actifs = MENUS.map(choixDe).filter(Boolean)
  // Une formation est visible si elle passe TOUS les choix actifs (« et »).
  const visibles = formations.filter((f) => actifs.every((c) => c.garder(f)))
  const aucunFiltre = actifs.length === 0
  // Aucune formation du tout : les filtres restent affichés (on voit à quoi ressemblera la page)
  // mais désactivés, puisqu'ils n'auraient rien à trier.
  const vide = formations.length === 0

  return (
    <>
      <div className="filtres barre-filtres">
        <button type="button" className={aucunFiltre ? 'actif' : ''} disabled={vide} onClick={() => setParametres({})}>
          Toutes ({formations.length})
        </button>
        {MENUS.map((menu) => {
          const choix = choixDe(menu)
          return (
            // Notre menu déroulant maison (même dessin sur tous les navigateurs).
            <MenuDeroulant
              key={menu.nom}
              className={`menu-filtre${choix ? ' actif' : ''}`}
              etiquette={menu.libelle}
              desactive={vide}
              valeur={choix?.valeur ?? ''}
              surChangement={(v) => changer(menu, v)}
              options={[
                // Le premier choix (valeur vide) retire ce filtre ; il affiche le nom du menu.
                { valeur: '', libelle: menu.libelle },
                ...menu.choix.map((c) => ({ valeur: c.valeur, libelle: `${c.libelle} (${formations.filter(c.garder).length})` })),
              ]}
            />
          )
        })}
      </div>

      {vide ? (
        <PremiereFormation />
      ) : visibles.length === 0 ? (
        <div className="etat-vide">
          <h2>Aucune formation ne correspond à ces filtres</h2>
          <button type="button" className="bouton-secondaire" onClick={() => setParametres({})}>
            Effacer les filtres
          </button>
        </div>
      ) : (
        <ul className="grille-formations">
          {visibles.map((f) => (
            <li key={f.id}>
              <CarteFormation formation={f} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

// Aucune formation : une case vide de la grille, au format d'une carte, qui sert de bouton.
function PremiereFormation() {
  return (
    <ul className="grille-formations">
      <li>
        <Link to="/espace/formations/nouvelle" className="carte-vide">
          <span className="plus-carte-vide"><IconePlus /></span>
          <strong>Créer une formation</strong>
          <span>Aucune formation pour le moment</span>
        </Link>
      </li>
    </ul>
  )
}

export default Formations
