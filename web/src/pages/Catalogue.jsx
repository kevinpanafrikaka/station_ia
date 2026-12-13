import { useEffect, useState } from 'react'
import { Link } from 'react-router'

// Transforme "2027-01-12" en "12 janvier 2027".
function formaterDate(dateIso) {
  return new Date(dateIso + 'T00:00:00').toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

// Affiche une formation du catalogue.
// "formation" est une "prop" : une donnée que le composant parent lui transmet.
function CarteFormation({ formation }) {
  return (
    <article className="carte">
      <h3>
        {/* Le titre est un lien vers la page de la formation, où l'on peut candidater. */}
        <Link to={`/formations/${formation.slug}`}>{formation.titre}</Link>
      </h3>
      {formation.type === 'acces_libre'
        ? <p className="badge acces-libre">Accès libre</p>
        : formation.certifiante === 1 && <p className="badge certifiante">Certifiante</p>}
      <p>{formation.description}</p>
      <p className="detail">
        Durée : {formation.duree_heures} h
        {formation.prochaine_session
          ? ` · Prochaine session : ${formaterDate(formation.prochaine_session)}`
          : ' · Aucune session prévue'}
      </p>
      {formation.candidatures_ouvertes === 1 ? (
        <p className="badge ouvert">Candidatures ouvertes</p>
      ) : (
        <p className="badge">Bientôt</p>
      )}
      <p>
        <Link to={`/formations/${formation.slug}`}>
          {formation.candidatures_ouvertes === 1 ? 'Voir et candidater →' : 'Voir la formation →'}
        </Link>
      </p>
    </article>
  )
}

// Page publique : le catalogue des formations.
function Catalogue() {
  const [formations, setFormations] = useState([]) // la liste reçue de l'API
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState(null)

  // Au premier affichage ([] = une seule fois), on demande le catalogue à l'API.
  useEffect(() => {
    fetch('/api/formations')
      .then((reponse) => {
        if (!reponse.ok) throw new Error('Réponse invalide')
        return reponse.json()
      })
      .then((donnees) => setFormations(donnees))
      .catch(() => setErreur('Impossible de charger les formations.'))
      .finally(() => setChargement(false))
  }, [])

  const formationsSeules = formations.filter((f) => f.type !== 'acces_libre')
  const accesLibres = formations.filter((f) => f.type === 'acces_libre')

  return (
    <>
      <h1>Nos formations</h1>
      <p>Les formations de la Station IA de l'Institut Français de Guinée.</p>

      {chargement && <p>Chargement…</p>}
      {erreur && <p className="erreur">{erreur}</p>}
      {!chargement && !erreur && formationsSeules.length === 0 && (
        <p>Aucune formation publiée pour le moment.</p>
      )}

      {/* Deux rubriques : les formations, puis les accès libres (même fonctionnement, type différent). */}
      <div className="grille">
        {/* map() crée une carte par formation. "key" aide React à suivre chaque élément. */}
        {formationsSeules.map((formation) => (
          <CarteFormation key={formation.slug} formation={formation} />
        ))}
      </div>

      {accesLibres.length > 0 && (
        <>
          <h2 className="titre-rubrique" id="acces-libre">Accès libre</h2>
          <p>Des journées où la Station IA est ouverte pour pratiquer, avec un encadrement.</p>
          <div className="grille">
            {accesLibres.map((formation) => (
              <CarteFormation key={formation.slug} formation={formation} />
            ))}
          </div>
        </>
      )}
    </>
  )
}

export default Catalogue
