import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { prenomAffiche } from '../nom.js'

// Tableau de bord : la première page de l'espace connecté (/espace).
// L'utilisateur vient de EspaceLayout grâce à useOutletContext().
function Espace() {
  const { utilisateur } = useOutletContext()
  // EspaceLayout garantit que l'email est vérifié : on n'arrive jamais ici sans.
  const admin = utilisateur.role === 'admin'

  return (
    <>
      <h1>Bonjour {prenomAffiche(utilisateur)}</h1>

      {/* Même page, contenu différent selon le rôle. */}
      {admin ? <ChiffresAdmin /> : <ProchaineFormation />}
    </>
  )
}

// Quelques chiffres clés pour l'admin, calculés à partir de la liste des formations.
function ChiffresAdmin() {
  const [formations, setFormations] = useState(null)

  useEffect(() => {
    fetch('/api/admin/formations')
      .then((reponse) => (reponse.ok ? reponse.json() : []))
      .then(setFormations)
  }, [])

  if (!formations) return <p>Chargement…</p>

  const publiees = formations.filter((f) => f.publiee === 1).length
  // reduce() additionne une valeur sur toutes les formations.
  const aVenir = formations.reduce((total, f) => total + f.sessions_a_venir, 0)
  const enAttente = formations.reduce((total, f) => total + f.candidatures_en_attente, 0)

  return (
    <div className="chiffres">
      {/* En premier : ce qui demande une action de l'admin. */}
      <Link to="/espace/formations" className={`carte chiffre${enAttente > 0 ? ' a-traiter' : ''}`}>
        <strong>{enAttente}</strong>
        <span>candidature(s) en attente</span>
      </Link>
      <Link to="/espace/formations" className="carte chiffre">
        <strong>{formations.length}</strong>
        <span>formations au total</span>
      </Link>
      <Link to="/espace/formations" className="carte chiffre">
        <strong>{publiees}</strong>
        <span>publiées sur le site</span>
      </Link>
      <Link to="/espace/formations" className="carte chiffre">
        <strong>{aVenir}</strong>
        <span>formations à venir</span>
      </Link>
    </div>
  )
}

// "2027-01-12" -> "mardi 12 janvier 2027"
function dateLongue(iso) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

// Apprenant ou formateur : la prochaine formation qui le concerne.
function ProchaineFormation() {
  // undefined = chargement ; null = aucune formation à venir ; sinon { ...formation, enCours }
  const [prochaine, setProchaine] = useState(undefined)

  useEffect(() => {
    fetch('/api/moi/formations')
      .then((reponse) => (reponse.ok ? reponse.json() : []))
      .then((formations) => {
        // Les formations arrivent triées par date : la première pas encore terminée est la prochaine.
        // Comparer deux dates AAAA-MM-JJ comme du texte revient à comparer les dates.
        // On lit la date du jour ICI, une fois, et pas pendant l'affichage (React le déconseille).
        const aujourdhui = new Date().toISOString().slice(0, 10)
        const suivante = formations.find((f) => f.date_fin >= aujourdhui)
        setProchaine(suivante ? { ...suivante, enCours: suivante.date_debut <= aujourdhui } : null)
      })
  }, [])

  if (prochaine === undefined) return <p>Chargement…</p>
  if (!prochaine) {
    return <p>Aucune formation à venir pour le moment. Vos prochaines formations s'afficheront ici.</p>
  }
  return (
    <div className="carte prochaine-session">
      <span className="detail">{prochaine.enCours ? 'Formation en cours' : 'Votre prochaine formation'}</span>
      <h2>{prochaine.titre}</h2>
      <p>Du {dateLongue(prochaine.date_debut)} au {dateLongue(prochaine.date_fin)}</p>
      <p className="detail">
        {prochaine.mon_role === 'formateur'
          ? 'Vous animez cette formation.'
          : prochaine.formateur_prenom ? `Formateur : ${prochaine.formateur_prenom} ${prochaine.formateur_nom}` : 'Formateur : à confirmer'}
      </p>
      <Link to="/espace/formations">Voir mes formations</Link>
    </div>
  )
}

export default Espace
