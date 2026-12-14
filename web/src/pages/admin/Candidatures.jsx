import { useEffect, useState } from 'react'
import { useNotifier } from '../../composants/notifier.js'

const LIBELLES = { en_attente: 'En attente', retenue: 'Retenue', refusee: 'Refusée' }

function formaterDate(iso) {
  return new Date(iso.slice(0, 10) + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

// Les candidatures d'UNE formation (onglet Candidatures de sa fiche), avec un filtre par statut.
// Un clic sur une ligne ouvre le détail (motivation, téléphone) et les boutons Retenir / Refuser.
// « formationId » et « placesMax » viennent de la page FicheFormation.
function Candidatures({ formationId, placesMax }) {
  const [liste, setListe] = useState(null)
  const [filtre, setFiltre] = useState('en_attente')
  const [ouverte, setOuverte] = useState(null) // id de la candidature dont on voit le détail
  const [erreurChargement, setErreurChargement] = useState(null)
  // Le lien d'inscription d'un candidat retenu reste affiché dans la page (il faut pouvoir le copier) :
  // { nom, lien, copie } ou null. Les autres retours passent par des toasts.
  const [lienAffiche, setLienAffiche] = useState(null)
  const notifier = useNotifier()
  const [version, setVersion] = useState(0) // +1 = recharger la liste

  useEffect(() => {
    fetch(`/api/admin/candidatures?formation=${formationId}`)
      .then(async (reponse) => {
        const json = await reponse.json()
        if (reponse.ok) setListe(json)
        else setErreurChargement(json.erreur ?? 'Chargement impossible')
      })
      .catch(() => setErreurChargement('Chargement impossible'))
  }, [formationId, version])

  async function changerStatut(candidature, statut) {
    setLienAffiche(null)
    const reponse = await fetch(`/api/admin/candidatures/${candidature.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ statut }),
    })
    const json = await reponse.json()
    if (!reponse.ok) {
      notifier.erreur(json.erreur ?? 'Action impossible')
      return
    }
    const nom = `${candidature.prenom} ${candidature.nom}`
    if (statut === 'retenue') {
      if (json.emailEnvoye) notifier.succes(`${nom} est retenu(e). Le lien d'inscription lui a été envoyé par email.`)
      else notifier.erreur(`${nom} est retenu(e), mais l'email n'est pas parti. Copiez le lien et envoyez-le lui (WhatsApp, SMS…).`)
      setLienAffiche({ nom, lien: json.lien })
    } else if (statut === 'refusee') {
      notifier.succes(`${nom} est refusé(e).${json.emailEnvoye ? ' Un email l\'en a informé(e).' : ''}`)
    } else {
      notifier.succes(`${nom} est remis(e) en attente.`)
    }
    setOuverte(null)
    setVersion(version + 1)
  }

  async function nouveauLien(candidature) {
    const reponse = await fetch(`/api/admin/candidatures/${candidature.id}/lien`, { method: 'POST' })
    const json = await reponse.json()
    if (!reponse.ok) {
      notifier.erreur(json.erreur ?? 'Action impossible')
      return
    }
    const nom = `${candidature.prenom} ${candidature.nom}`
    notifier.succes(`Nouveau lien pour ${nom}${json.emailEnvoye ? ', envoyé par email' : ''}. L'ancien ne marche plus.`)
    setLienAffiche({ nom, lien: json.lien })
  }

  async function copier(lien) {
    await navigator.clipboard.writeText(lien)
    setLienAffiche({ ...lienAffiche, copie: true })
    notifier.succes('Lien copié.')
  }

  if (!liste) return erreurChargement ? <p className="erreur">{erreurChargement}</p> : <p>Chargement…</p>

  // Compte par statut, pour les onglets du filtre.
  const compte = (statut) => liste.filter((c) => c.statut === statut).length
  const visibles = filtre === 'toutes' ? liste : liste.filter((c) => c.statut === filtre)
  // Les places se comptent une seule fois pour toute la formation (et non sur chaque candidature).
  const retenues = compte('retenue')
  const complet = placesMax ? retenues >= placesMax : false

  return (
    <>
      {placesMax ? (
        <p className="detail places-candidatures">
          {retenues} retenue(s) sur {placesMax} places{complet ? ' · complet' : ''}
        </p>
      ) : null}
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

      {lienAffiche && (
        <div className="carte message-action info">
          <p>Lien d'inscription de {lienAffiche.nom} (valable 7 jours) :</p>
          <p className="ligne-lien">
            <input value={lienAffiche.lien} readOnly onFocus={(e) => e.target.select()} />
            <button type="button" onClick={() => copier(lienAffiche.lien)}>{lienAffiche.copie ? 'Lien copié' : 'Copier le lien'}</button>
          </p>
        </div>
      )}

      {visibles.length === 0 ? (
        <p>Aucune candidature ici pour le moment.</p>
      ) : (
        <ul className="liste-candidatures">
          {visibles.map((ca) => {
            return (
              <li key={ca.id} className="carte">
                <button type="button" className="entete-candidature" onClick={() => setOuverte(ouverte === ca.id ? null : ca.id)}
                  aria-expanded={ouverte === ca.id}>
                  <span>
                    <strong>{ca.prenom} {ca.nom}</strong>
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
                    </dl>
                    <p className="motivation">{ca.motivation}</p>
                    {ca.inscrit ? (
                      <p className="detail">Cette personne a créé son compte : elle est inscrite à la formation.</p>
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
