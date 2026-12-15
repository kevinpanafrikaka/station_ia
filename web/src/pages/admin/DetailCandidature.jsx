import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import Avatar from '../../composants/Avatar.jsx'
import { useNotifier } from '../../composants/notifier.js'
import './DetailCandidature.css'
import { GENRES, NIVEAUX_IA, ORDINATEUR, SOURCES, TRANCHES_AGE, libelle } from '../../choixCandidature.js'

const LIBELLES = { en_attente: 'En attente', retenue: 'Retenue', refusee: 'Refusée' }

function formaterDate(iso) {
  return new Date(iso.slice(0, 10) + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

// Écran de détail d'un candidat : /espace/formations/:id/candidatures/:candidatureId
// On y lit toutes ses réponses, et on le retient ou le refuse.
function DetailCandidature() {
  const { id, candidatureId } = useParams()
  const [liste, setListe] = useState(null)
  const [erreurChargement, setErreurChargement] = useState(null)
  // Le lien d'inscription d'un candidat retenu reste affiché (il faut pouvoir le copier) : { lien, copie } ou null.
  const [lienAffiche, setLienAffiche] = useState(null)
  const [version, setVersion] = useState(0) // +1 = recharger
  // true = l'admin a cliqué sur Retenir alors que toutes les places sont prises : on lui demande de confirmer.
  const [confirmerComplet, setConfirmerComplet] = useState(false)
  const notifier = useNotifier()

  // On recharge les candidatures de la formation : elles donnent aussi le nombre de places prises.
  useEffect(() => {
    fetch(`/api/admin/candidatures?formation=${id}`)
      .then(async (reponse) => {
        const json = await reponse.json()
        if (reponse.ok) setListe(json)
        else setErreurChargement(json.erreur ?? 'Chargement impossible')
      })
      .catch(() => setErreurChargement('Chargement impossible'))
  }, [id, version])

  const retour = `/espace/formations/${id}#candidatures`

  if (!liste) return erreurChargement ? <p className="erreur">{erreurChargement}</p> : <p>Chargement…</p>
  const ca = liste.find((c) => String(c.id) === candidatureId)
  if (!ca) {
    return (
      <p>
        Candidature introuvable. <Link to={retour}>Revenir aux candidatures</Link>
      </p>
    )
  }
  const complet = ca.retenues >= ca.places_max
  const nom = `${ca.prenom} ${ca.nom}`

  async function changerStatut(statut) {
    setLienAffiche(null)
    setConfirmerComplet(false)
    const reponse = await fetch(`/api/admin/candidatures/${ca.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ statut }),
    })
    const json = await reponse.json()
    if (!reponse.ok) {
      notifier.erreur(json.erreur ?? 'Action impossible')
      return
    }
    if (statut === 'retenue') {
      if (json.emailEnvoye) notifier.succes(`${nom} est retenu(e). Le lien d'inscription lui a été envoyé par email.`)
      else notifier.erreur(`${nom} est retenu(e), mais l'email n'est pas parti. Copiez le lien et envoyez-le lui (WhatsApp, SMS…).`)
      setLienAffiche({ lien: json.lien })
    } else if (statut === 'refusee') {
      notifier.succes(`${nom} est refusé(e).${json.emailEnvoye ? ' Un email l\'en a informé(e).' : ''}`)
    } else {
      notifier.succes(`${nom} est remis(e) en attente.`)
    }
    setVersion(version + 1)
  }

  async function nouveauLien() {
    const reponse = await fetch(`/api/admin/candidatures/${ca.id}/lien`, { method: 'POST' })
    const json = await reponse.json()
    if (!reponse.ok) {
      notifier.erreur(json.erreur ?? 'Action impossible')
      return
    }
    notifier.succes(`Nouveau lien pour ${nom}${json.emailEnvoye ? ', envoyé par email' : ''}. L'ancien ne marche plus.`)
    setLienAffiche({ lien: json.lien })
  }

  async function copier() {
    await navigator.clipboard.writeText(lienAffiche.lien)
    setLienAffiche({ ...lienAffiche, copie: true })
    notifier.succes('Lien copié.')
  }

  return (
    <>
      <header className="entete-fiche">
        <Link to={retour} className="bouton-retour" aria-label="Retour aux candidatures" title="Retour aux candidatures">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
        <div className="titre-fiche">
          <div className="ligne-titre">
            <h1>{ca.formation}</h1>
          </div>
        </div>
      </header>

      <div className="suite-fiche">
        <section className="carte lien-public detail-candidat">
          <div className="identite-candidat">
            <Avatar personne={ca} className="avatar-candidat" />
            <div>
              <h2>{nom}</h2>
              <span className={`badge ${ca.statut}`}>{ca.inscrit ? 'Inscrit(e)' : LIBELLES[ca.statut]}</span>
            </div>
          </div>

          <dl className="infos-candidat">
            <dt>Email</dt><dd><a href={`mailto:${ca.email}`}>{ca.email}</a></dd>
            <dt>Téléphone</dt><dd><a href={`tel:${ca.telephone.replace(/\s/g, '')}`}>{ca.telephone}</a></dd>
            <dt>Genre</dt><dd>{libelle(GENRES, ca.genre)}</dd>
            <dt>Tranche d'âge</dt><dd>{libelle(TRANCHES_AGE, ca.tranche_age)}</dd>
            <dt>Profession</dt><dd>{ca.profession || '—'}</dd>
            <dt>Structure ou école</dt><dd>{ca.structure || '—'}</dd>
            <dt>Niveau avec l'IA</dt><dd>{libelle(NIVEAUX_IA, ca.niveau_ia)}</dd>
            <dt>Ordinateur portable</dt><dd>{libelle(ORDINATEUR, ca.ordinateur)}</dd>
            <dt>A connu la formation par</dt><dd>{libelle(SOURCES, ca.source)}</dd>
            <dt>Candidature reçue le</dt><dd>{formaterDate(ca.cree_le)}</dd>
          </dl>

          <h3>Motivation</h3>
          <p className="motivation">{ca.motivation}</p>
        </section>

        {lienAffiche && (
          <div className="carte message-action info">
            <p>Lien d'inscription de {nom} (valable 7 jours) :</p>
            <p className="ligne-lien">
              <input value={lienAffiche.lien} readOnly onFocus={(e) => e.target.select()} />
              <button type="button" onClick={copier}>{lienAffiche.copie ? 'Lien copié' : 'Copier le lien'}</button>
            </p>
          </div>
        )}

        <section className="carte lien-public">
          <h2>Décision</h2>
          <p className="detail">{ca.retenues} retenue(s) sur {ca.places_max} places{complet ? ' · complet' : ''}</p>
          {confirmerComplet && (
            <div className="alerte-complet" role="alert">
              <p>
                Les {ca.places_max} places sont déjà prises. Retenir {nom} fera {ca.retenues + 1} retenus pour{' '}
                {ca.places_max} places.
              </p>
              <div className="actions-candidature">
                <button type="button" onClick={() => changerStatut('retenue')}>Retenir quand même</button>
                <button type="button" className="bouton-secondaire" onClick={() => setConfirmerComplet(false)}>Annuler</button>
              </div>
            </div>
          )}
          {ca.inscrit ? (
            <p className="detail">Cette personne a créé son compte : elle est inscrite à la formation.</p>
          ) : (
            <div className="actions-candidature">
              {ca.statut !== 'retenue' && (
                <button type="button" onClick={() => (complet ? setConfirmerComplet(true) : changerStatut('retenue'))}>
                  Retenir
                </button>
              )}
              {ca.statut !== 'refusee' && (
                <button type="button" className="bouton-danger" onClick={() => changerStatut('refusee')}>Refuser</button>
              )}
              {ca.statut !== 'en_attente' && (
                <button type="button" className="bouton-secondaire" onClick={() => changerStatut('en_attente')}>Remettre en attente</button>
              )}
              {ca.statut === 'retenue' && (
                <button type="button" className="bouton-secondaire" onClick={nouveauLien}>Nouveau lien d'inscription</button>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  )
}

export default DetailCandidature
