import { useEffect, useRef, useState } from 'react'
import MenuDeroulant from '../composants/MenuDeroulant.jsx'
import { GENRES, NIVEAUX_IA, ORDINATEUR, SOURCES, TRANCHES_AGE } from '../choixCandidature.js'
import { Link, useParams } from 'react-router'
import { Couverture } from '../composants/CouvertureFormation.jsx'
import { NOMS_JOURS, heureCourte, rythme } from '../composants/heures.js'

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
  structure: '',
  genre: '',
  tranche_age: '',
  niveau_ia: '',
  ordinateur: '',
  source: '',
  motivation: '',
  consentement: false,
  site_web: '', // piège à robots : jamais visible pour un humain
}

// Le formulaire de candidature à la formation.
// "formation" est une prop transmise par la page.
function FormulaireCandidature({ formation }) {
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

  // Pour nos menus déroulants « maison » : ils renvoient directement la valeur choisie (pas un événement).
  const choisir = (nom) => (valeur) => {
    setChamps({ ...champs, [nom]: valeur })
    setErreur(null)
  }

  async function soumettre(evenement) {
    evenement.preventDefault()
    setErreur(null)
    // Nos menus ne sont pas des <select required> : on vérifie nous-mêmes avant d'envoyer.
    if (!champs.genre || !champs.tranche_age || !champs.niveau_ia || !champs.ordinateur) {
      setErreur('Répondez à toutes les questions marquées d\'une étoile.')
      return
    }
    setEnvoi(true)
    try {
      const reponse = await fetch('/api/candidatures', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Le slug (tiré de l'adresse de la page) indique au serveur à quelle formation on candidate.
        body: JSON.stringify({ ...champs, slug: formation.slug }),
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
          Vous avez candidaté à « {formation.titre} », qui commence le {formaterDate(formation.date_debut)}. L'équipe de la Station IA
          l'étudie et vous répondra par email.
        </p>
        {envoyee.emailEnvoye && <p className="detail">Un email de confirmation vous a été envoyé.</p>}
      </div>
    )
  }

  return (
    <form className="formulaire formulaire-large carte" onSubmit={soumettre} ref={zone}>
      <h3>Candidater à cette formation</h3>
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
      <div className="ligne">
        <div className="champ-choix">
          <span>Genre *</span>
          <MenuDeroulant etiquette="Genre" valeur={champs.genre} surChangement={choisir('genre')} options={GENRES} />
        </div>
        <div className="champ-choix">
          <span>Tranche d'âge *</span>
          <MenuDeroulant etiquette="Tranche d'âge" valeur={champs.tranche_age} surChangement={choisir('tranche_age')} options={TRANCHES_AGE} />
        </div>
      </div>
      <div className="ligne">
        <label>
          Profession ou niveau d'études
          <input name="profession" value={champs.profession} onChange={modifier} maxLength={150} placeholder="Ex. étudiant en L3 informatique, entrepreneur…" />
        </label>
        <label>
          Structure ou école
          <input name="structure" value={champs.structure} onChange={modifier} maxLength={150} placeholder="Ex. Université Gamal Abdel Nasser, une entreprise…" />
        </label>
      </div>
      <div className="ligne">
        <div className="champ-choix">
          <span>Votre niveau avec l'IA *</span>
          <MenuDeroulant etiquette="Votre niveau avec l'IA" valeur={champs.niveau_ia} surChangement={choisir('niveau_ia')} options={NIVEAUX_IA} />
        </div>
        <div className="champ-choix">
          <span>Avez-vous un ordinateur portable ? *</span>
          <MenuDeroulant etiquette="Avez-vous un ordinateur portable ?" valeur={champs.ordinateur} surChangement={choisir('ordinateur')} options={ORDINATEUR} />
        </div>
      </div>
      <label>
        Pourquoi voulez-vous suivre cette formation ? *
        <textarea name="motivation" value={champs.motivation} onChange={modifier} required minLength={30} maxLength={2000} rows={5} />
        <span className="detail">{champs.motivation.trim().length} / 2000 caractères (30 minimum)</span>
      </label>
      <div className="champ-choix">
        <span>Comment avez-vous connu la formation ?</span>
        <MenuDeroulant etiquette="Comment avez-vous connu la formation ?" valeur={champs.source} surChangement={choisir('source')}
          options={SOURCES} texteVide="Choisir (facultatif)" />
      </div>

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
  const [formulaireOuvert, setFormulaireOuvert] = useState(false)
  // La date du jour (AAAA-MM-JJ), calculée une seule fois au premier affichage.
  const [aujourdhui] = useState(() => new Date().toLocaleDateString('sv-SE'))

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

  const libre = formation.type === 'acces_libre'
  const groupes = rythme(formation.seances)
  // L'affiche, si l'équipe en a mis une ; ?v= change à chaque nouvelle image (le navigateur la recharge).
  const srcImage = formation.couverture_version
    ? `/api/formations/${formation.slug}/couverture?v=${formation.couverture_version}`
    : null

  // Le bloc « Candidater » : son texte dépend de l'état des candidatures.
  // Le serveur dit si c'est ouvert aujourd'hui ; on en déduit « bientôt » ou « fermé ».
  let etatCandidatures
  if (formation.candidatures_ouvertes === 1) etatCandidatures = 'ouvertes'
  else if (formation.date_ouverture_candidature && formation.date_ouverture_candidature > aujourdhui) etatCandidatures = 'bientot'
  else etatCandidatures = 'fermees'

  return (
    <div className="fiche-publique">
      {/* Même bouton retour rond que la fiche d'une formation dans l'espace admin. */}
      <Link to="/formations" className="bouton-retour retour-public" aria-label="Toutes les formations" title="Toutes les formations">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Link>

      <div className="entete-fiche-publique">
        <div className="affiche-fiche">
          <Couverture formation={formation} src={srcImage} />
        </div>

        <div className="resume-fiche">
          <p className={`badge ${libre ? 'acces-libre' : 'certifiante'}`}>{libre ? 'Accès libre' : 'Formation certifiante'}</p>
          <h1>{formation.titre}</h1>

          {/* Les infos utiles d'un coup d'œil : quand, combien de temps, combien de places, où. */}
          <dl className="infos-cles">
            <div>
              <dt>Dates</dt>
              <dd>
                {formation.date_debut
                  ? `Du ${formaterDate(formation.date_debut)} au ${formaterDate(formation.date_fin)}`
                  : 'Bientôt annoncées'}
              </dd>
            </div>
            {groupes.length > 0 && (
              <div>
                <dt>Horaires</dt>
                <dd>
                  {groupes.map((g) => (
                    <span key={`${g.jour}${g.heure_debut}`} className="ligne-horaire">
                      {NOMS_JOURS[g.jour]} · {heureCourte(g.heure_debut)} – {heureCourte(g.heure_fin)}
                    </span>
                  ))}
                </dd>
              </div>
            )}
            <div>
              <dt>Durée</dt>
              <dd>
                {formation.duree_heures} heures
                {formation.seances.length > 0 && ` · ${formation.seances.length} séance${formation.seances.length > 1 ? 's' : ''}`}
              </dd>
            </div>
            {formation.places_max && (
              <div>
                <dt>Places</dt>
                <dd>{formation.places_max} participants</dd>
              </div>
            )}
            <div>
              <dt>Lieu</dt>
              <dd>Station IA, Centre Culturel Franco-Guinéen, Conakry</dd>
            </div>
          </dl>

          <div className={`bloc-candidater ${etatCandidatures}`}>
            {etatCandidatures === 'ouvertes' && (
              <>
                <button type="button" onClick={() => setFormulaireOuvert(true)} disabled={formulaireOuvert}>
                  Candidater
                </button>
                <p>
                  {formation.date_limite_candidature
                    ? `Candidatures ouvertes jusqu'au ${formaterDate(formation.date_limite_candidature)}`
                    : 'Candidatures ouvertes'}
                </p>
              </>
            )}
            {etatCandidatures === 'bientot' && (
              <p><strong>Candidatures ouvertes à partir du {formaterDate(formation.date_ouverture_candidature)}</strong></p>
            )}
            {etatCandidatures === 'fermees' && <p><strong>Les candidatures sont fermées.</strong></p>}
          </div>
        </div>
      </div>

      <div className="corps-fiche-publique">
        <section>
          <h2>Présentation</h2>
          {/* white-space: pre-line (CSS) garde les retours à la ligne écrits par l'équipe. */}
          <p className="texte-saisi">{formation.description}</p>
        </section>
        {(formation.public_vise || formation.prerequis) && (
          <section className="deux-blocs">
            {formation.public_vise && (
              <div>
                <h2>Pour qui ?</h2>
                <p className="texte-saisi">{formation.public_vise}</p>
              </div>
            )}
            {formation.prerequis && (
              <div>
                <h2>Prérequis</h2>
                <p className="texte-saisi">{formation.prerequis}</p>
              </div>
            )}
          </section>
        )}
        {formation.seances.length > 0 && (
          <section>
            <h2>Planning</h2>
            <ol className="planning-public">
              {formation.seances.map((se, i) => (
                <li key={se.date + se.heure_debut}>
                  <span className="numero">{i + 1}</span>
                  <span>{formaterSeance(se)}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      {formulaireOuvert && <FormulaireCandidature formation={formation} />}
    </div>
  )
}

export default FormationPublique
