import { useEffect, useState } from 'react'
import { Link } from 'react-router'

const LIBELLES_ROLES = { admin: 'Admin', formateur: 'Formateur' }
const LIBELLES_STATUTS = { en_attente: 'En attente', utilisee: 'Utilisée', expiree: 'Expirée' }

// Affiche une date SQLite ("2026-12-11 01:20:00", en heure UTC) au format français.
function formaterDate(texte) {
  return new Date(texte.replace(' ', 'T') + 'Z').toLocaleDateString('fr-FR')
}

// Page du super admin : inviter des admins et des formateurs, voir l'équipe.
function Equipe() {
  const [donnees, setDonnees] = useState(null) // { membres, invitations }
  const [erreur, setErreur] = useState(null)
  const [champs, setChamps] = useState({ email: '', role: 'admin' })
  const [lienCree, setLienCree] = useState(null) // le lien, visible une seule fois
  const [copie, setCopie] = useState(false)

  // Chaque fois que « version » change, l'effet ci-dessous recharge les données.
  // Après une invitation ou une annulation, on fait version + 1 pour rafraîchir la liste.
  const [version, setVersion] = useState(0)

  useEffect(() => {
    fetch('/api/admin/equipe')
      .then(async (reponse) => {
        const json = await reponse.json()
        if (reponse.ok) setDonnees(json)
        else setErreur(json.erreur ?? 'Chargement impossible')
      })
      .catch(() => setErreur('Chargement impossible'))
  }, [version])

  async function inviter(evenement) {
    evenement.preventDefault()
    setErreur(null)
    setLienCree(null)
    setCopie(false)
    const reponse = await fetch('/api/admin/equipe/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(champs),
    })
    const json = await reponse.json()
    if (!reponse.ok) {
      setErreur(json.erreur ?? 'Invitation impossible')
      return
    }
    setLienCree(json.lien)
    setChamps({ email: '', role: 'admin' })
    setVersion(version + 1) // la liste des invitations a changé
  }

  async function copierLien() {
    await navigator.clipboard.writeText(lienCree)
    setCopie(true)
  }

  async function annuler(id) {
    await fetch(`/api/admin/equipe/invitations/${id}`, { method: 'DELETE' })
    setVersion(version + 1)
  }

  if (erreur && !donnees) return <p className="erreur">{erreur}</p>
  if (!donnees) return <p>Chargement…</p>

  return (
    <>
      <p><Link to="/espace">← Mon espace</Link></p>
      <h1>Équipe</h1>

      <h2>Inviter un membre</h2>
      <form className="formulaire" onSubmit={inviter}>
        <label>
          Email de la personne
          <input name="email" type="email" value={champs.email}
            onChange={(e) => setChamps({ ...champs, email: e.target.value })} required />
        </label>
        <label>
          Rôle
          <select name="role" value={champs.role} onChange={(e) => setChamps({ ...champs, role: e.target.value })}>
            <option value="admin">Admin</option>
            <option value="formateur">Formateur</option>
          </select>
        </label>
        {erreur && <p className="erreur">{erreur}</p>}
        <button type="submit">Créer le lien d'invitation</button>
      </form>

      {lienCree && (
        <div className="carte lien-invitation">
          <p><strong>Lien créé.</strong> Envoyez-le à la personne (email, WhatsApp…). Il est valable 7 jours et ne sert qu'une fois.</p>
          <p>⚠️ Copiez-le maintenant : pour des raisons de sécurité, il ne sera plus jamais affiché.</p>
          <input readOnly value={lienCree} onFocus={(e) => e.target.select()} />
          <button onClick={copierLien}>{copie ? 'Copié ✓' : 'Copier le lien'}</button>
        </div>
      )}

      <h2>Invitations</h2>
      {donnees.invitations.length === 0 ? (
        <p>Aucune invitation pour l'instant.</p>
      ) : (
        <table className="tableau">
          <thead>
            <tr><th>Email</th><th>Rôle</th><th>Statut</th><th>Créée le</th><th></th></tr>
          </thead>
          <tbody>
            {donnees.invitations.map((inv) => (
              <tr key={inv.id}>
                <td>{inv.email}</td>
                <td>{LIBELLES_ROLES[inv.role]}</td>
                <td>{LIBELLES_STATUTS[inv.statut]}</td>
                <td>{formaterDate(inv.cree_le)}</td>
                <td>{inv.statut !== 'utilisee' && <button onClick={() => annuler(inv.id)}>Annuler</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2>Membres</h2>
      <table className="tableau">
        <thead>
          <tr><th>Nom</th><th>Email</th><th>Rôle</th></tr>
        </thead>
        <tbody>
          {donnees.membres.map((m) => (
            <tr key={m.id}>
              <td>{m.prenom} {m.nom}</td>
              <td>{m.email}</td>
              <td>{m.super_admin === 1 ? 'Super admin' : LIBELLES_ROLES[m.role]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

export default Equipe
