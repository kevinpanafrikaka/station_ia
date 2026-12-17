import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import OngletsFormation from './OngletsFormation.jsx'
import Avatar from '../../composants/Avatar.jsx'
import { useNotifier } from '../../composants/notifier.js'
import './DetailCandidature.css'
import { GENRES, NIVEAUX_IA, ORDINATEUR, SOURCES, TRANCHES_AGE, libelle } from '../../choixCandidature.js'

const LIBELLES = { en_attente: 'En attente', retenue: 'Retenue', refusee: 'Refusée' }

function formaterDate(iso) {
  return new Date(iso.slice(0, 10) + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

// Lien WhatsApp à partir du numéro saisi par le candidat.
// wa.me veut les chiffres seuls, avec l'indicatif du pays : « +224 629 53 62 27 » devient « 224629536227 ».
// Si le candidat a écrit son numéro sans indicatif (9 chiffres, comme 629536227), on ajoute celui de la Guinée.
function lienWhatsApp(telephone) {
  let chiffres = telephone.replace(/\D/g, '') // \D = tout ce qui n'est pas un chiffre
  if (chiffres.startsWith('00')) chiffres = chiffres.slice(2)
  if (chiffres.length === 9) chiffres = '224' + chiffres
  return `https://wa.me/${chiffres}`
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
  const naviguer = useNavigate()
  // La formation, pour l'en-tête (titre, Publiée/Masquée, onglets avec leurs compteurs).
  const [formation, setFormation] = useState(null)

  useEffect(() => {
    fetch(`/api/admin/formations/${id}`)
      .then((reponse) => (reponse.ok ? reponse.json() : null))
      .then(setFormation)
      .catch(() => setFormation(null))
  }, [id])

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
  // Précédent / Suivant : dans l'ordre de la liste des candidatures de la formation.
  const position = liste.indexOf(ca)
  const precedente = liste[position - 1]
  const suivante = liste[position + 1]
  const lienCandidat = (autre) => `/espace/formations/${id}/candidatures/${autre.id}`
  // Pourcentage des places prises, pour la barre (plafonné à 100 si on dépasse).
  const remplissage = ca.places_max ? Math.min(100, Math.round((ca.retenues / ca.places_max) * 100)) : 0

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
            {formation && (formation.publiee
              ? <span className="badge ouvert">Publiée</span>
              : <span className="badge">Masquée</span>)}
          </div>
        </div>
        {/* Les mêmes onglets que la fiche, « Candidatures » actif : un clic ramène à la fiche, sur cet onglet. */}
        {formation && (
          <OngletsFormation formation={formation} actif="candidatures"
            surChoix={(v) => naviguer(`/espace/formations/${id}${v === 'informations' ? '' : '#' + v}`)} />
        )}
      </header>

      {/* Deux colonnes sur ordinateur : le candidat à gauche ; à droite ce qui aide à décider, puis la décision. */}
      <div className="grille-candidat">
        <div className="colonne-candidat">
          <section className="carte">
            <div className="identite-candidat">
              <Avatar personne={ca} className="avatar-candidat" />
              {/* Nom et statut sur la même ligne (demande de Kevin), comme le titre de la formation. */}
              <div className="ligne-titre">
                <h2>{nom}</h2>
                <span className={`badge ${ca.statut}`}>{ca.inscrit ? 'Inscrit(e)' : LIBELLES[ca.statut]}</span>
              </div>
            </div>
            {/* Raccourcis : Gmail ouvre un nouveau message, WhatsApp ouvre la discussion. */}
            <div className="contacts-candidat">
              {/* Gmail (choix de Kevin) : ouvre directement la fenêtre « Nouveau message » de Gmail,
                  le destinataire déjà rempli. encodeURIComponent protège les caractères spéciaux de l'email. */}
              <a
                className="bouton-contact"
                href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(ca.email)}`}
                target="_blank"
                rel="noreferrer"
              >
                <svg viewBox="52 42 88 66" width="18" height="14" aria-hidden="true">
                  <path fill="#4285f4" d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6" />
                  <path fill="#34a853" d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15" />
                  <path fill="#fbbc04" d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2" />
                  <path fill="#ea4335" d="M72 74V48l24 18 24-18v26L96 92" />
                  <path fill="#c5221f" d="M52 51v8l20 15V48l-5.6-4.2c-5.94-4.45-14.4-.22-14.4 7.2" />
                </svg>
                <span>Gmail</span>
                <span className="valeur-contact">{ca.email}</span>
              </a>
              {/* WhatsApp (choix de Kevin) : wa.me ouvre la discussion, dans l'application ou WhatsApp Web. */}
              <a className="bouton-contact" href={lienWhatsApp(ca.telephone)} target="_blank" rel="noreferrer">
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <path
                    fill="#25d366"
                    d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"
                  />
                </svg>
                <span>WhatsApp</span>
                <span className="valeur-contact">{ca.telephone}</span>
              </a>
            </div>
          </section>

          <section className="carte">
            <h3>Motivation</h3>
            <p className="motivation-candidat">{ca.motivation}</p>
          </section>

          <section className="carte">
            <h3>Profil</h3>
            <dl className="infos-candidat">
              <dt>Genre</dt><dd>{libelle(GENRES, ca.genre)}</dd>
              <dt>Tranche d'âge</dt><dd>{libelle(TRANCHES_AGE, ca.tranche_age)}</dd>
              <dt>Profession</dt><dd>{ca.profession || '—'}</dd>
              <dt>Structure ou école</dt><dd>{ca.structure || '—'}</dd>
            </dl>
          </section>
        </div>

        <div className="colonne-decision">
          <section className="carte">
            <h3>Pour la formation</h3>
            <dl className="infos-candidat">
              <dt>Niveau avec l'IA</dt><dd>{libelle(NIVEAUX_IA, ca.niveau_ia)}</dd>
              <dt>Ordinateur portable</dt><dd>{libelle(ORDINATEUR, ca.ordinateur)}</dd>
              <dt>Connu par</dt><dd>{libelle(SOURCES, ca.source)}</dd>
              <dt>Reçue le</dt><dd>{formaterDate(ca.cree_le)}</dd>
            </dl>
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

          <section className="carte carte-decision">
            <h3>Décision</h3>
            <p className="detail">{ca.retenues} retenu(s) sur {ca.places_max} places{complet ? ' · complet' : ''}</p>
            <div className="barre-places" aria-hidden="true">
              <span className={complet ? 'plein' : ''} style={{ width: `${remplissage}%` }} />
            </div>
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
              <div className="actions-decision">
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

            {/* Passer d'un candidat à l'autre sans revenir à la liste. */}
            <nav className="navigation-candidats" aria-label="Autres candidatures">
              {precedente
                ? <Link to={lienCandidat(precedente)}>&lsaquo; Précédent</Link>
                : <span className="inactif">&lsaquo; Précédent</span>}
              <span className="detail">{position + 1} sur {liste.length}</span>
              {suivante
                ? <Link to={lienCandidat(suivante)}>Suivant &rsaquo;</Link>
                : <span className="inactif">Suivant &rsaquo;</span>}
            </nav>
          </section>
        </div>
      </div>
    </>
  )
}

export default DetailCandidature
