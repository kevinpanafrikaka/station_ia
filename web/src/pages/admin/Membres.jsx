import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router'
import Invitations from './Invitations.jsx'

const FILTRES = [
  { valeur: 'tous', libelle: 'Tous' },
  { valeur: 'admin', libelle: 'Admins' },
  { valeur: 'formateur', libelle: 'Formateurs' },
  { valeur: 'apprenant', libelle: 'Apprenants' },
]

function libelleRole(m) {
  if (m.super_admin === 1) return 'Super admin'
  return { admin: 'Admin', formateur: 'Formateur', apprenant: 'Apprenant' }[m.role]
}

// "2026-12-11 13:35:00" (heure UTC) -> "11/12/2026"
function formaterDate(texte) {
  return new Date(texte.replace(' ', 'T') + 'Z').toLocaleDateString('fr-FR')
}

// Page « Membres » (admins seulement) : une carte par personne qui a un compte.
// Le super admin voit en plus, en bas, le bloc pour inviter d'autres admins et formateurs.
function Membres() {
  const { utilisateur } = useOutletContext()
  const superAdmin = utilisateur.super_admin === 1
  const [membres, setMembres] = useState(null)
  const [erreur, setErreur] = useState(null)
  const [filtre, setFiltre] = useState('tous')

  useEffect(() => {
    fetch('/api/admin/membres')
      .then(async (reponse) => {
        const json = await reponse.json()
        if (reponse.ok) setMembres(json)
        else setErreur(json.erreur ?? 'Chargement impossible')
      })
      .catch(() => setErreur('Chargement impossible'))
  }, [])

  if (erreur) return <p className="erreur">{erreur}</p>
  if (!membres) return <p>Chargement…</p>

  const compte = (role) => (role === 'tous' ? membres.length : membres.filter((m) => m.role === role).length)
  const visibles = filtre === 'tous' ? membres : membres.filter((m) => m.role === filtre)

  return (
    <>
      <h1>Membres</h1>

      <div className="filtres">
        {FILTRES.map((f) => (
          <button key={f.valeur} type="button" className={filtre === f.valeur ? 'actif' : ''} onClick={() => setFiltre(f.valeur)}>
            {f.libelle} ({compte(f.valeur)})
          </button>
        ))}
      </div>

      {visibles.length === 0 ? (
        <p>Personne dans cette catégorie pour le moment.</p>
      ) : (
        <ul className="cartes-membres">
          {visibles.map((m) => (
            <li key={m.id} className="carte carte-membre">
              {/* Les initiales, comme l'avatar de la barre du haut. */}
              <span className="avatar-membre" aria-hidden="true">{`${m.prenom[0] ?? ''}${m.nom[0] ?? ''}`.toUpperCase()}</span>
              <div>
                <strong>{m.prenom} {m.nom}</strong>
                <span className={`badge role-${m.super_admin === 1 ? 'super' : m.role}`}>{libelleRole(m)}</span>
                <a href={`mailto:${m.email}`} className="email-membre">{m.email}</a>
                <span className="detail">
                  {m.role === 'apprenant'
                    ? `${m.nb_inscriptions} formation(s)`
                    : m.nb_sessions_animees > 0 ? `${m.nb_sessions_animees} session(s) animée(s)` : 'Aucune session animée'}
                  {' · '}membre depuis le {formaterDate(m.cree_le)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {superAdmin && <Invitations />}
    </>
  )
}

export default Membres
