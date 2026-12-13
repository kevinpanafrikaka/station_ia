import { Fragment, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import Candidatures from './Candidatures.jsx'
import SeancesSession from './SeancesSession.jsx'
import CarteFormation from '../../composants/CarteFormation.jsx'
import ConseilImage from '../../composants/ConseilImage.jsx'
import { conseilImageMasque } from '../../composants/preferenceConseilImage.js'
import { useCouverture } from '../../composants/useCouverture.jsx'

// Nouvelle formation : « certifiante » cochée d'office (dès janvier 2027, toutes les formations le sont).
const FORMATION_VIDE = { titre: '', description: '', public_vise: '', prerequis: '', duree_heures: '', publiee: false, certifiante: true }
const SESSION_VIDE = {
  date_debut: '', date_fin: '', places_max: '', formateur_id: '',
  candidatures_ouvertes: false, date_limite_candidature: '',
}

// "2027-01-12" → "12/01/2027"
function formaterDate(dateIso) {
  return dateIso ? new Date(dateIso + 'T00:00:00').toLocaleDateString('fr-FR') : '—'
}

// Envoie des données JSON à l'API et renvoie { ok, json }.
async function envoyer(url, methode, donnees) {
  const reponse = await fetch(url, {
    method: methode,
    headers: { 'Content-Type': 'application/json' },
    body: donnees ? JSON.stringify(donnees) : undefined,
  })
  return { ok: reponse.ok, json: await reponse.json() }
}

const ONGLETS = [
  { valeur: 'informations', libelle: 'Informations' },
  { valeur: 'sessions', libelle: 'Sessions' },
  { valeur: 'candidatures', libelle: 'Candidatures' },
]

// Page admin d'une formation : /espace/formations/:id
// Avec id = "nouvelle", la page sert à CRÉER une formation (formulaire seul, sans onglets).
// En modification, trois onglets. L'onglet affiché est lu dans l'adresse (#sessions, #candidatures) :
// le badge « N à traiter » d'une carte peut ainsi ouvrir directement l'onglet Candidatures.
function FicheFormation() {
  const { id } = useParams()
  // « key » : quand l'id change (par exemple après la création, « nouvelle » devient 4),
  // React repart d'une page neuve, sans garder l'état de l'ancienne (image en attente, messages…).
  return <ContenuFiche key={id} id={id} />
}

function ContenuFiche({ id }) {
  const creation = id === 'nouvelle'
  const naviguer = useNavigate()
  const { hash } = useLocation()
  // « Assistant de création » : juste après « Créer la formation », on reste dans le parcours
  // en 2 étapes (titre « Nouvelle formation », étapes 1 et 2) au lieu d'ouvrir la fiche normale.
  // L'adresse le dit : /espace/formations/4?assistant=1#sessions
  const [parametres] = useSearchParams()
  const assistant = !creation && parametres.get('assistant') === '1'
  const onglet = ONGLETS.some((o) => '#' + o.valeur === hash) ? hash.slice(1) : 'informations'

  // Création : image choisie avant que la formation existe. On garde le fichier préparé
  // et une adresse locale (blob:) pour l'aperçu ; il sera envoyé juste après la création.
  const [imageEnAttente, setImageEnAttente] = useState(null) // { fichier, url } ou null
  const [conseilVisible, setConseilVisible] = useState(false) // fenêtre « image en 4:5 »
  useEffect(() => {
    // Quand l'image change ou que la page se ferme, on libère l'adresse locale de l'ancienne.
    return () => { if (imageEnAttente) URL.revokeObjectURL(imageEnAttente.url) }
  }, [imageEnAttente])
  function choisirImageEnAttente(fichier) {
    setImageEnAttente(fichier ? { fichier, url: URL.createObjectURL(fichier) } : null)
  }

  const [formation, setFormation] = useState(creation ? FORMATION_VIDE : null)
  const [sessions, setSessions] = useState([])
  const [formateurs, setFormateurs] = useState([])
  const [message, setMessage] = useState(null) // { type: 'info' | 'erreur', texte }

  // Formulaire de session : sessionEditee = null (ajout) ou l'id de la session modifiée.
  const [session, setSession] = useState(SESSION_VIDE)
  const [sessionEditee, setSessionEditee] = useState(null)
  // La session dont on affiche les séances (son id), ou null.
  const [sessionOuverte, setSessionOuverte] = useState(null)

  // Passe à version + 1 pour recharger la formation et ses sessions.
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (creation) return
    fetch(`/api/admin/formations/${id}`)
      .then(async (reponse) => {
        const json = await reponse.json()
        if (!reponse.ok) {
          setMessage({ type: 'erreur', texte: json.erreur ?? 'Chargement impossible' })
          return
        }
        const { sessions: liste, ...reste } = json
        // Les champs vides arrivent à null ; un <input> attend du texte, d'où le "?? ''".
        setFormation({ ...reste, public_vise: reste.public_vise ?? '', prerequis: reste.prerequis ?? '', publiee: reste.publiee === 1, certifiante: reste.certifiante === 1 })
        setSessions(liste)
      })
  }, [id, creation, version])

  // La liste des formateurs ne sert qu'au formulaire de session.
  useEffect(() => {
    if (creation) return
    fetch('/api/admin/formateurs')
      .then((reponse) => (reponse.ok ? reponse.json() : []))
      .then(setFormateurs)
  }, [creation])

  // Un seul gestionnaire pour tous les champs : il lit le "name" du champ modifié.
  function changerFormation(e) {
    const { name, value, type, checked } = e.target
    setFormation({ ...formation, [name]: type === 'checkbox' ? checked : value })
  }
  function changerSession(e) {
    const { name, value, type, checked } = e.target
    setSession({ ...session, [name]: type === 'checkbox' ? checked : value })
  }

  async function enregistrerFormation(e) {
    e.preventDefault()
    setMessage(null)
    const { ok, json } = creation
      ? await envoyer('/api/admin/formations', 'POST', formation)
      : await envoyer(`/api/admin/formations/${id}`, 'PUT', formation)
    if (!ok) {
      setMessage({ type: 'erreur', texte: json.erreur ?? 'Enregistrement impossible' })
      return
    }
    if (creation) {
      // La formation existe maintenant : on peut envoyer l'image choisie (elle a besoin de l'id).
      if (imageEnAttente) {
        await fetch(`/api/admin/formations/${json.id}/couverture`, { method: 'PUT', body: imageEnAttente.fichier })
      }
      // Puis l'étape 2 de l'assistant : les sessions de cette nouvelle formation.
      naviguer(`/espace/formations/${json.id}?assistant=1#sessions`)
    } else if (assistant) {
      // Retour à l'étape 1 puis « Enregistrer et continuer » : on repasse à l'étape 2.
      naviguer({ search: '?assistant=1', hash: 'sessions' })
    } else {
      setMessage({ type: 'info', texte: 'Formation enregistrée.' })
    }
  }

  function modifierSession(s) {
    setSessionEditee(s.id)
    setSession({
      date_debut: s.date_debut,
      date_fin: s.date_fin,
      places_max: String(s.places_max),
      formateur_id: s.formateur_id ? String(s.formateur_id) : '',
      candidatures_ouvertes: s.candidatures_ouvertes === 1,
      date_limite_candidature: s.date_limite_candidature ?? '',
    })
  }

  function annulerSession() {
    setSessionEditee(null)
    setSession(SESSION_VIDE)
  }

  async function enregistrerSession(e) {
    e.preventDefault()
    setMessage(null)
    const { ok, json } = sessionEditee
      ? await envoyer(`/api/admin/sessions/${sessionEditee}`, 'PUT', session)
      : await envoyer(`/api/admin/formations/${id}/sessions`, 'POST', session)
    if (!ok) {
      setMessage({ type: 'erreur', texte: json.erreur ?? 'Enregistrement impossible' })
      return
    }
    setMessage({ type: 'info', texte: sessionEditee ? 'Session modifiée.' : 'Session ajoutée. Planifiez maintenant ses séances.' })
    // Une nouvelle session : on ouvre directement ses séances, c'est l'étape suivante.
    if (!sessionEditee) setSessionOuverte(json.id)
    annulerSession()
    setVersion(version + 1)
  }

  async function supprimerSession(idSession) {
    setMessage(null)
    const { ok, json } = await envoyer(`/api/admin/sessions/${idSession}`, 'DELETE')
    if (!ok) setMessage({ type: 'erreur', texte: json.erreur ?? 'Suppression impossible' })
    else setVersion(version + 1)
  }

  // L'image de couverture (choix, envoi, retrait). Un hook doit être appelé à chaque affichage,
  // avant tout « return » anticipé : d'où sa place ici, et le « ?? FORMATION_VIDE » tant que rien n'est chargé.
  const formationAvecId = creation ? (formation ?? FORMATION_VIDE) : { ...(formation ?? FORMATION_VIDE), id: Number(id) }
  const couverture = useCouverture({
    formation: formationAvecId,
    apercu: imageEnAttente?.url,
    surFichier: choisirImageEnAttente,
    surChangement: (v) => setFormation({ ...formation, couverture_version: v }),
  })

  // Avant d'ouvrir le choix du fichier : on montre le conseil 4:5, sauf si l'admin a coché « Ne plus afficher ».
  function choisirImage() {
    if (conseilImageMasque()) couverture.ouvrir()
    else setConseilVisible(true)
  }

  if (!formation) return message ? <p className="erreur">{message.texte}</p> : <p>Chargement…</p>

  const nbCandidatures = sessions.reduce((total, s) => total + s.nb_candidatures, 0)

  return (
    <>
      {/* En-tête : bouton retour rond, titre, et (en création) les étapes à droite. */}
      <header className="entete-fiche">
        <Link to="/espace/formations" className="bouton-retour" aria-label="Retour à Mes formations" title="Retour à Mes formations">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
        <div className="titre-fiche">
          <div className="ligne-titre">
            <h1>{creation || assistant ? 'Nouvelle formation' : formation.titre}</h1>
            {!creation && !assistant && (formation.publiee
              ? <span className="badge ouvert">Publiée</span>
              : <span className="badge">Masquée</span>)}
          </div>
          {/* Dans l'assistant, on rappelle discrètement de quelle formation il s'agit. */}
          {assistant && <p className="sous-titre-fiche">{formation.titre}</p>}
        </div>

        {/* En création : deux étapes reliées par un trait, la seconde (Sessions) vient après « Créer ». */}
        {creation && (
          <ol className="etapes-creation" aria-label="Étapes de la création">
            <li className="active" aria-current="step"><span>1</span> Informations</li>
            <li className="trait" aria-hidden="true" />
            <li><span>2</span> Sessions</li>
          </ol>
        )}
        {/* Assistant : la formation existe, on peut aller et venir entre les deux étapes. */}
        {assistant && (
          <nav className="etapes-creation onglets-fiche" aria-label="Étapes de la création">
            {[{ valeur: 'informations', libelle: 'Informations' }, { valeur: 'sessions', libelle: 'Sessions' }].map((e, i) => (
              <Fragment key={e.valeur}>
                {i > 0 && <span className="trait" aria-hidden="true" />}
                <button
                  type="button"
                  className={onglet === e.valeur ? 'active' : ''}
                  aria-current={onglet === e.valeur ? 'step' : undefined}
                  title={e.libelle}
                  onClick={() => { setMessage(null); naviguer({ search: '?assistant=1', hash: e.valeur === 'informations' ? '' : e.valeur }, { replace: true }) }}
                >
                  {/* Étape 1 déjà faite : une coche à la place du numéro. */}
                  <span className={'numero' + (i === 0 && onglet !== 'informations' ? ' faite' : '')}>
                    {i === 0 && onglet !== 'informations'
                      ? <svg viewBox="0 0 24 24" width="14" height="14" aria-label="faite"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      : i + 1}
                  </span>
                  <span className="libelle">{e.libelle}</span>
                </button>
              </Fragment>
            ))}
          </nav>
        )}
        {/* En modification : les trois onglets, avec le même style que les étapes de création. */}
        {!creation && !assistant && (
          <nav className="etapes-creation onglets-fiche" aria-label="Sections de la formation">
            {ONGLETS.map((o, i) => (
              <Fragment key={o.valeur}>
                {i > 0 && <span className="trait" aria-hidden="true" />}
                <button
                  type="button"
                  className={onglet === o.valeur ? 'active' : ''}
                  aria-current={onglet === o.valeur ? 'page' : undefined}
                  title={o.libelle}
                  // On change seulement la fin de l'adresse (#sessions…), sans recharger la page.
                  onClick={() => { setMessage(null); naviguer({ hash: o.valeur === 'informations' ? '' : o.valeur }, { replace: true }) }}
                >
                  <span className="numero">{i + 1}</span>
                  <span className="libelle">{o.libelle}</span>
                  {o.valeur === 'sessions' && <span className="compte">{sessions.length}</span>}
                  {o.valeur === 'candidatures' && <span className="compte">{nbCandidatures}</span>}
                </button>
              </Fragment>
            ))}
          </nav>
        )}
      </header>


      {message && <p className={message.type}>{message.texte}</p>}

      {onglet === 'informations' && (
        <form className="grille-fiche" onSubmit={enregistrerFormation}>
          <div className="colonne-champs">
            <fieldset className="panneau">
              <legend><span className="numero">1</span> Présentation</legend>
              <label>
                Titre
                <input
                  name="titre"
                  className="champ-titre"
                  placeholder="Ex. : Initiation à l'IA générative"
                  value={formation.titre}
                  onChange={changerFormation}
                  required
                />
              </label>
              <label>
                Description
                <textarea
                  name="description"
                  rows="6"
                  placeholder="Ce que les participants vont apprendre, et comment."
                  value={formation.description}
                  onChange={changerFormation}
                  required
                />
                <span className="compteur">{formation.description.length} caractères</span>
              </label>
            </fieldset>

            <fieldset className="panneau">
              <legend><span className="numero">2</span> Public et organisation</legend>
              <div className="deux-champs">
                <label>
                  <span>Public visé <span className="facultatif">(facultatif)</span></span>
                  <input name="public_vise" placeholder="Ex. : étudiants, entrepreneurs" value={formation.public_vise} onChange={changerFormation} />
                </label>
                <label>
                  Durée totale
                  {/* L'unité est écrite dans le champ, à droite : plus besoin de « (heures) » dans le libellé. */}
                  <span className="champ-unite">
                    <input name="duree_heures" type="number" min="1" value={formation.duree_heures} onChange={changerFormation} required />
                    <span>heures</span>
                  </span>
                </label>
              </div>
              <label>
                <span>Prérequis <span className="facultatif">(facultatif)</span></span>
                <input name="prerequis" placeholder="Ex. : savoir utiliser un smartphone" value={formation.prerequis} onChange={changerFormation} />
              </label>
              <label className="case">
                <input name="certifiante" type="checkbox" checked={formation.certifiante} onChange={changerFormation} />
                <span>Formation certifiante <span className="facultatif">(un certificat sera délivré aux participants)</span></span>
              </label>
            </fieldset>
          </div>

          {/* Colonne de droite, qui reste visible quand on fait défiler (position: sticky). */}
          <aside className="colonne-apercu">
            <section className="panneau">
              <h3>Aperçu de la carte</h3>
              {/* La carte sert aussi à choisir l'image : on clique directement dessus. */}
              {/* Petite « scène » grise : la carte ressort comme sur la vraie page. */}
              <div className="scene-apercu">
                <CarteFormation
                  formation={formationAvecId}
                  apercu
                  srcImage={imageEnAttente?.url}
                  surClicImage={choisirImage}
                  aUneImage={couverture.aUneImage}
                />
              </div>
              <div className="actions-couverture">
                <button type="button" className="bouton-secondaire" onClick={choisirImage} disabled={couverture.envoi}>
                  {couverture.envoi ? 'Envoi…' : couverture.aUneImage ? "Changer l'image" : 'Choisir une image'}
                </button>
                {couverture.aUneImage && (
                  <button type="button" className="bouton-secondaire" onClick={couverture.retirer}>Retirer</button>
                )}
              </div>
                            {couverture.erreur && <p className="erreur">{couverture.erreur}</p>}
              {couverture.champFichier}
              {conseilVisible && (
                <ConseilImage
                  surContinuer={() => { setConseilVisible(false); couverture.ouvrir() }}
                  surFermer={() => setConseilVisible(false)}
                />
              )}
            </section>

          </aside>

          {/* Barre d'actions collée en bas de l'écran : les boutons restent toujours à portée. */}
          <div className="pied-fiche">
            {/* Publication : une case à cocher habillée en interrupteur (role="switch" le dit aux lecteurs d'écran). */}
            <label className="interrupteur">
              <input name="publiee" type="checkbox" role="switch" checked={formation.publiee} onChange={changerFormation} />
              <span className="glissiere" aria-hidden="true" />
              <span>
                <strong>{formation.publiee ? 'Publiée' : 'Masquée'}</strong>
                <span className="detail">
                  {formation.publiee ? 'Visible dans le catalogue public' : 'Visible seulement par les admins'}
                </span>
              </span>
            </label>
            <Link to="/espace/formations" className="bouton-secondaire">Annuler</Link>
            <button type="submit">{creation ? 'Créer la formation' : assistant ? 'Enregistrer et continuer' : 'Enregistrer'}</button>
          </div>
        </form>
      )}

      {onglet === 'sessions' && (
        <>
          {/* Le lien à partager n'a de sens qu'une fois la formation prête : pas dans l'assistant. */}
          {!assistant && <LienPublic id={id} />}

          {sessions.length === 0 ? (
            <p>Aucune session pour cette formation.</p>
          ) : (
            <table className="tableau">
              <thead>
                <tr>
                  <th>Dates</th><th>Séances</th><th>Places</th><th>Formateur</th><th>Candidatures</th><th>Date limite</th><th></th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td>{formaterDate(s.date_debut)} → {formaterDate(s.date_fin)}</td>
                    <td>
                      <button type="button" className="bouton-secondaire" onClick={() => setSessionOuverte(s.id)}>
                        {s.nb_seances > 0 ? `${s.nb_seances} séance${s.nb_seances > 1 ? 's' : ''}` : 'Planifier'}
                      </button>
                    </td>
                    <td>{s.places_max}</td>
                    <td>{s.formateur ?? '—'}</td>
                    <td>
                      {s.candidatures_ouvertes === 1
                        ? <span className="badge ouvert">Ouvertes</span>
                        : <span className="badge">Fermées</span>}
                      {' '}({s.nb_candidatures})
                    </td>
                    <td>{formaterDate(s.date_limite_candidature)}</td>
                    <td className="actions">
                      <button className="bouton-secondaire" onClick={() => modifierSession(s)}>Modifier</button>
                      {s.nb_candidatures === 0 && (
                        <button className="bouton-secondaire" onClick={() => supprimerSession(s.id)}>Supprimer</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Les séances de la session choisie (bouton de la colonne Séances). */}
          {sessions.filter((s) => s.id === sessionOuverte).map((s) => (
            <SeancesSession
              key={s.id}
              session={s}
              dureeFormation={formation.duree_heures}
              // Met à jour le nombre affiché dans le tableau, sans tout recharger.
              surChangement={(n) => setSessions(sessions.map((x) => (x.id === s.id ? { ...x, nb_seances: n } : x)))}
              surFermer={() => setSessionOuverte(null)}
            />
          ))}

          <h2>{sessionEditee ? 'Modifier la session' : 'Ajouter une session'}</h2>
          <form className="formulaire formulaire-large panneau" onSubmit={enregistrerSession}>
            <div className="ligne">
              <label>
                Début
                <input name="date_debut" type="date" value={session.date_debut} onChange={changerSession} required />
              </label>
              <label>
                Fin
                <input name="date_fin" type="date" value={session.date_fin} onChange={changerSession} required />
              </label>
              <label>
                Places
                <input name="places_max" type="number" min="1" value={session.places_max} onChange={changerSession} required />
              </label>
            </div>
            <label>
              Formateur (facultatif)
              <select name="formateur_id" value={session.formateur_id} onChange={changerSession}>
                <option value="">— Pas encore choisi —</option>
                {formateurs.map((f) => (
                  <option key={f.id} value={f.id}>{f.nom}</option>
                ))}
              </select>
            </label>
            <label className="case">
              <input name="candidatures_ouvertes" type="checkbox" checked={session.candidatures_ouvertes} onChange={changerSession} />
              Candidatures ouvertes
            </label>
            <label>
              Date limite de candidature (facultatif)
              <input name="date_limite_candidature" type="date" value={session.date_limite_candidature} onChange={changerSession} />
            </label>
            <div className="ligne">
              <button type="submit">{sessionEditee ? 'Enregistrer la session' : 'Ajouter la session'}</button>
              {sessionEditee && <button type="button" className="bouton-secondaire" onClick={annulerSession}>Annuler</button>}
            </div>
          </form>

          {/* Fin de l'assistant : retour à l'étape 1, ou « Terminer » qui ramène à Mes formations. */}
          {assistant && (
            <div className="pied-fiche pied-assistant">
              <span className="detail">
                {sessions.length === 0
                  ? 'Vous pourrez ajouter les sessions plus tard.'
                  : `${sessions.length} session${sessions.length > 1 ? 's' : ''} ajoutée${sessions.length > 1 ? 's' : ''}.`}
              </span>
              <button type="button" className="bouton-secondaire" onClick={() => naviguer({ search: '?assistant=1', hash: '' })}>
                Retour aux informations
              </button>
              <Link to="/espace/formations" className="bouton">Terminer</Link>
            </div>
          )}
        </>
      )}

      {/* Les candidatures de cette formation, toutes sessions confondues. */}
      {onglet === 'candidatures' && <Candidatures formationId={id} />}
    </>
  )
}

// Le lien de la page publique de la formation, à envoyer aux futurs participants
// (WhatsApp, email, réseaux sociaux). Ils y lisent la description et y déposent leur candidature.
function LienPublic({ id }) {
  const [copie, setCopie] = useState(false)
  // window.location.origin = l'adresse du site (ex. https://station-ia.stationia.workers.dev).
  const lien = `${window.location.origin}/formations/${id}`

  async function copier() {
    await navigator.clipboard.writeText(lien)
    setCopie(true)
  }

  return (
    <div className="carte lien-public">
      <p><strong>Lien de candidature à partager</strong></p>
      <p className="ligne-lien">
        <input value={lien} readOnly onFocus={(e) => e.target.select()} />
        <button type="button" onClick={copier}>{copie ? 'Lien copié' : 'Copier le lien'}</button>
      </p>
      <p className="detail">
        Le formulaire n'apparaît que si la formation est publiée et qu'une session a ses candidatures ouvertes
        (date limite non dépassée).
      </p>
    </div>
  )
}

export default FicheFormation
