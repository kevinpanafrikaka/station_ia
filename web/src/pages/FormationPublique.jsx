import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'

// Transforme "2027-01-12" en "12 janvier 2027".
// Une séance (ou un jour d'accès libre) : « mardi 12 janv. · 9 h – 13 h »
function formaterSeance(se) {
  const jour = new Date(se.date + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })
  const heure = (t) => (t.endsWith(':00') ? `${Number(t.slice(0, 2))} h` : `${Number(t.slice(0, 2))} h ${t.slice(3)}`)
  return `${jour} · ${heure(se.heure_debut)} – ${heure(se.heure_fin)}`
}

function formaterDate(dateIso) {
  return new Date(dateIso + 'T00:00:00').toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

const CHAMPS_VIDES = {
  nom: '',
  prenom: '',
  email: '',
  telephone: '',
  profession: '',
  motivation: '',
  consentement: false,
  site_web: '', // piège à robots : jamais visible pour un humain
}

// Le formulaire de candidature à UNE session.
// "session" et "titre" sont des props transmises par la page.
function FormulaireCandidature({ session, titre }) {
  const [champs, setChamps] = useState(CHAMPS_VIDES)
  const [erreur, setErreur] = useState(null)
  const [envoi, setEnvoi] = useState(false) // true pendant l'envoi : évite le double clic
  const [envoyee, setEnvoyee] = useState(null) // la réponse de l'API une fois la candidature acceptée
  const zone = useRef(null) // une référence vers l'élément du formulaire dans la page

  // Quand le formulaire apparaît, on fait défiler la page jusqu'à lui (utile sur téléphone,
  // où il s'affiche loin sous le bouton « Candidater »).
  useEffect(() => {
    zone.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  function modifier(evenement) {
    const { name, type, value, checked } = evenement.target
    // Pour une case à cocher, la valeur utile est "checked" (true/false), pas "value".
    setChamps({ ...champs, [name]: type === 'checkbox' ? checked : value })
  }

  async function soumettre(evenement) {
    evenement.preventDefault()
    setErreur(null)
    setEnvoi(true)
    try {
      const reponse = await fetch('/api/candidatures', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...champs, session_id: session.id }),
      })
      const donnees = await reponse.json()
      if (!reponse.ok) {
        setErreur(donnees.erreur ?? 'Envoi impossible')
        return
      }
      setEnvoyee(donnees)
    } catch {
      setErreur('Connexion impossible. Vérifiez votre accès à Internet et réessayez.')
    } finally {
      setEnvoi(false) // "finally" s'exécute dans tous les cas, succès ou erreur
    }
  }

  if (envoyee) {
    return (
      <div className="carte confirmation" ref={zone}>
        <h3>Merci, votre candidature est envoyée</h3>
        <p>
          Vous avez candidaté à « {titre} », session du {formaterDate(session.date_debut)}. L'équipe de la Station IA
          l'étudie et vous répondra par email.
        </p>
        {envoyee.emailEnvoye && <p className="detail">Un email de confirmation vous a été envoyé.</p>}
      </div>
    )
  }

  return (
    <form className="formulaire formulaire-large carte" onSubmit={soumettre} ref={zone}>
      <h3>Candidater à la session du {formaterDate(session.date_debut)}</h3>
      <div className="ligne">
        <label>
          Prénom *
          <input name="prenom" value={champs.prenom} onChange={modifier} required maxLength={100} autoComplete="given-name" />
        </label>
        <label>
          Nom *
          <input name="nom" value={champs.nom} onChange={modifier} required maxLength={100} autoComplete="family-name" />
        </label>
      </div>
      <div className="ligne">
        <label>
          Email *
          <input type="email" name="email" value={champs.email} onChange={modifier} required autoComplete="email" />
        </label>
        <label>
          Téléphone *
          <input type="tel" name="telephone" value={champs.telephone} onChange={modifier} required maxLength={30} placeholder="+224 6XX XX XX XX" autoComplete="tel" />
        </label>
      </div>
      <label>
        Profession ou niveau d'études
        <input name="profession" value={champs.profession} onChange={modifier} maxLength={150} placeholder="Ex. étudiant en L3 informatique, entrepreneur…" />
      </label>
      <label>
        Pourquoi voulez-vous suivre cette formation ? *
        <textarea name="motivation" value={champs.motivation} onChange={modifier} required minLength={30} maxLength={2000} rows={5} />
        <span className="detail">{champs.motivation.trim().length} / 2000 caractères (30 minimum)</span>
      </label>

      {/* Piège à robots : caché à l'écran et ignoré par les lecteurs d'écran (aria-hidden),
          et retiré de la navigation au clavier (tabIndex -1). Un humain le laisse vide. */}
      <label className="pot-de-miel" aria-hidden="true">
        Site web
        <input name="site_web" value={champs.site_web} onChange={modifier} tabIndex={-1} autoComplete="off" />
      </label>

      <label className="case">
        <input type="checkbox" name="consentement" checked={champs.consentement} onChange={modifier} required />
        <span>
          J'accepte que la Station IA de l'Institut Français de Guinée utilise ces informations pour étudier ma
          candidature et me contacter. *
        </span>
      </label>

      {erreur && <p className="erreur">{erreur}</p>}
      <button type="submit" disabled={envoi}>
        {envoi ? 'Envoi…' : 'Envoyer ma candidature'}
      </button>
      <p className="detail">* champ obligatoire</p>
    </form>
  )
}

// Page publique d'une formation : /formations/:slug (ex. /formations/creation-de-skills-ia)
function FormationPublique() {
  const { slug } = useParams()
  const [formation, setFormation] = useState(undefined) // undefined = chargement, null = introuvable
  const [sessionChoisie, setSessionChoisie] = useState(null)

  useEffect(() => {
    fetch(`/api/formations/${slug}`)
      .then((reponse) => (reponse.ok ? reponse.json() : null))
      .then(setFormation)
      .catch(() => setFormation(null))
  }, [slug])

  if (formation === undefined) return <p>Chargement…</p>
  if (formation === null) {
    return (
      <>
        <h1>Formation introuvable</h1>
        <p>
          Cette formation n'existe pas ou n'est plus publiée. <Link to="/formations">Voir toutes les formations</Link>
        </p>
      </>
    )
  }

  return (
    <div className="fiche-publique">
      <p className="detail">
        <Link to="/formations">← Toutes les formations</Link>
      </p>
      <h1>{formation.titre}</h1>
      {formation.certifiante === 1 && <p className="badge certifiante">Formation certifiante</p>}
      <p>{formation.description}</p>
      <div className="fiche-infos">
        <dl>
        <dt>Durée</dt>
        <dd>{formation.duree_heures} heures</dd>
        {formation.public_vise && (
          <>
            <dt>Public visé</dt>
            <dd>{formation.public_vise}</dd>
          </>
        )}
        {formation.prerequis && (
          <>
            <dt>Prérequis</dt>
            <dd>{formation.prerequis}</dd>
          </>
        )}
        </dl>
      </div>

      <h2>Prochaines sessions</h2>
      {formation.sessions.length === 0 && <p>Aucune session n'est prévue pour le moment. Revenez bientôt !</p>}
      <ul className="liste-sessions">
        {formation.sessions.map((session) => (
          <li key={session.id} className="carte">
            <div>
              <strong>
                Du {formaterDate(session.date_debut)} au {formaterDate(session.date_fin)}
              </strong>
              <p className="detail">
                {session.places_max} places
                {session.candidatures_ouvertes === 1 && session.date_limite_candidature
                  ? ` · Candidatures jusqu'au ${formaterDate(session.date_limite_candidature)}`
                  : ''}
              </p>
              {/* Le planning : une ligne par séance (ex. « Mar. 12 janv. · 9 h – 13 h »). */}
              {session.seances.length > 0 && (
                <details className="planning">
                  <summary>{session.seances.length} séance{session.seances.length > 1 ? 's' : ''} : voir le planning</summary>
                  <ul>
                    {session.seances.map((se) => (
                      <li key={se.date + se.heure_debut}>
                        {formaterSeance(se)}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {session.acces_libre.length > 0 && (
                <p className="detail acces-libre">
                  Accès libre ensuite, ouvert à tous : {session.acces_libre.map(formaterSeance).join(' ; ')}
                </p>
              )}
            </div>
            {session.candidatures_ouvertes === 1 ? (
              <button type="button" onClick={() => setSessionChoisie(session)} disabled={sessionChoisie?.id === session.id}>
                Candidater
              </button>
            ) : (
              <span className="badge">Candidatures fermées</span>
            )}
          </li>
        ))}
      </ul>

      {/* "key" force React à recréer un formulaire vide quand on change de session. */}
      {sessionChoisie && <FormulaireCandidature key={sessionChoisie.id} session={sessionChoisie} titre={formation.titre} />}
    </div>
  )
}

export default FormationPublique
