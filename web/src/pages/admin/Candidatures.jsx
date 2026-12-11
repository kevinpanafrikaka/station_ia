import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'

const LIBELLES = { en_attente: 'En attente', retenue: 'Retenue', refusee: 'Refusée' }

function formaterDate(iso) {
  return new Date(iso.slice(0, 10) + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

// Les candidatures d'UNE formation (affichées en bas de sa fiche), avec un filtre par statut.
// Un clic sur une ligne ouvre le détail (motivation, téléphone) et les boutons Retenir / Refuser.
// « formationId » vient de la page FicheFormation.
function Candidatures({ formationId }) {
  const [liste, setListe] = useState(null)
  const [filtre, setFiltre] = useState('en_attente')
  const [ouverte, setOuverte] = useState(null) // id de la candidature dont on voit le détail
  const [message, setMessage] = useState(null) // { type: 'info' | 'erreur', texte, lien? }
  const [version, setVersion] = useState(0) // +1 = recharger la liste
  const { hash } = useLocation()

  // Arrivée par le lien « X en attente » (adresse terminée par #candidatures) :
  // une fois la liste chargée, on fait défiler la page jusqu'à cette section.
  const charge = liste !== null
  useEffect(() => {
    if (charge && hash === '#candidatures') {
      document.getElementById('candidatures')?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [charge, hash])

  useEffect(() => {
    fetch(`/api/admin/candidatures?formation=${formationId}`)
      .then(async (reponse) => {
        const json = await reponse.json()
        if (reponse.ok) setListe(json)
        else setMessage({ type: 'erreur', texte: json.erreur ?? 'Chargement impossible' })
      })
      .catch(() => setMessage({ type: 'erreur', texte: 'Chargement impossible' }))
  }, [formationId, version])

  async function changerStatut(candidature, statut) {
    setMessage(null)
    const reponse = await fetch(`/api/admin/candidatures/${candidature.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ statut }),
    })
    const json = await reponse.json()
    if (!reponse.ok) {
      setMessage({ type: 'erreur', texte: json.erreur ?? 'Action impossible' })
      return
    }
    const nom = `${candidature.prenom} ${candidature.nom}`
    if (statut === 'retenue') {
      setMessage({
        type: 'info',
        texte: json.emailEnvoye
          ? `${nom} est retenu(e). Le lien d'inscription lui a été envoyé par email.`
          : `${nom} est retenu(e), mais l'email n'est pas parti. Copiez le lien et envoyez-le lui (WhatsApp, SMS…).`,
        lien: json.lien,
      })
    } else if (statut === 'refusee') {
      setMessage({ type: 'info', texte: `${nom} est refusé(e).${json.emailEnvoye ? ' Un email l\'en a informé(e).' : ''}` })
    } else {
      setMessage({ type: 'info', texte: `${nom} est remis(e) en attente.` })
    }
    setOuverte(null)
    setVersion(version + 1)
  }

  async function nouveauLien(candidature) {
    const reponse = await fetch(`/api/admin/candidatures/${candidature.id}/lien`, { method: 'POST' })
    const json = await reponse.json()
    if (!reponse.ok) {
      setMessage({ type: 'erreur', texte: json.erreur ?? 'Action impossible' })
      return
    }
    setMessage({
      type: 'info',
      texte: `Nouveau lien pour ${candidature.prenom} ${candidature.nom}${json.emailEnvoye ? ', envoyé par email' : ''}. L'ancien ne marche plus.`,
      lien: json.lien,
    })
  }

  async function copier(lien) {
    await navigator.clipboard.writeText(lien)
    setMessage({ ...message, copie: true })
  }

  if (!liste) return message ? <p className="erreur">{message.texte}</p> : <p>Chargement…</p>

  // Compte par statut, pour les onglets du filtre.
  const compte = (statut) => liste.filter((c) => c.statut === statut).length
  const visibles = filtre === 'toutes' ? liste : liste.filter((c) => c.statut === filtre)

  return (
    <>
      <h2 id="candidatures">Candidatures</h2>

      <div className="filtres">
        {['en_attente', 'retenue', 'refusee'].map((s) => (
          <button key={s} type="button" className={filtre === s ? 'actif' : ''} onClick={() => setFiltre(s)}>
            {LIBELLES[s]} ({compte(s)})
          </button>
        ))}
        <button type="button" className={filtre === 'toutes' ? 'actif' : ''} onClick={() => setFiltre('toutes')}>
          Toutes ({liste.length})
        </button>
      </div>

      {message && (
        <div className={`carte message-action ${message.type}`}>
          <p>{message.texte}</p>
          {message.lien && (
            <p className="ligne-lien">
              <input value={message.lien} readOnly onFocus={(e) => e.target.select()} />
              <button type="button" onClick={() => copier(message.lien)}>{message.copie ? 'Lien copié' : 'Copier le lien'}</button>
            </p>
          )}
        </div>
      )}

      {visibles.length === 0 ? (
        <p>Aucune candidature ici pour le moment.</p>
      ) : (
        <ul className="liste-candidatures">
          {visibles.map((ca) => {
            const complet = ca.retenues >= ca.places_max
            return (
              <li key={ca.id} className="carte">
                <button type="button" className="entete-candidature" onClick={() => setOuverte(ouverte === ca.id ? null : ca.id)}
                  aria-expanded={ouverte === ca.id}>
                  <span>
                    <strong>{ca.prenom} {ca.nom}</strong>
                    <span className="detail"> · session du {formaterDate(ca.date_debut)}</span>
                  </span>
                  <span className={`badge ${ca.statut}`}>{ca.inscrit ? 'Inscrit(e)' : LIBELLES[ca.statut]}</span>
                </button>

                {ouverte === ca.id && (
                  <div className="detail-candidature">
                    <dl>
                      <dt>Email</dt><dd>{ca.email}</dd>
                      <dt>Téléphone</dt><dd>{ca.telephone}</dd>
                      <dt>Profession</dt><dd>{ca.profession || '—'}</dd>
                      <dt>Reçue le</dt><dd>{formaterDate(ca.cree_le)}</dd>
                      <dt>Places</dt><dd>{ca.retenues} retenue(s) sur {ca.places_max}{complet ? ' · complet' : ''}</dd>
                    </dl>
                    <p className="motivation">{ca.motivation}</p>
                    {ca.inscrit ? (
                      <p className="detail">Cette personne a créé son compte : elle est inscrite à la session.</p>
                    ) : (
                      <div className="actions-candidature">
                        {ca.statut !== 'retenue' && (
                          <button type="button" onClick={() => changerStatut(ca, 'retenue')}
                            title={complet ? 'Attention : toutes les places sont déjà prises' : undefined}>
                            Retenir{complet ? ' (complet)' : ''}
                          </button>
                        )}
                        {ca.statut !== 'refusee' && (
                          <button type="button" className="bouton-danger" onClick={() => changerStatut(ca, 'refusee')}>Refuser</button>
                        )}
                        {ca.statut !== 'en_attente' && (
                          <button type="button" className="bouton-secondaire" onClick={() => changerStatut(ca, 'en_attente')}>Remettre en attente</button>
                        )}
                        {ca.statut === 'retenue' && (
                          <button type="button" className="bouton-secondaire" onClick={() => nouveauLien(ca)}>Nouveau lien d'inscription</button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

export default Candidatures
