import { useEffect, useState } from 'react'
import MenuDeroulant from '../composants/MenuDeroulant.jsx'
import CasesCode from '../composants/CasesCode.jsx'
import { useNotifier } from '../composants/notifier.js'
import './FormationPublique.css'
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

// « Du 12 au 28 janvier 2027 » : on ne répète que ce qui change entre les deux dates.
function formaterPeriode(debut, fin) {
  const d = new Date(debut + 'T00:00:00')
  const f = new Date(fin + 'T00:00:00')
  const memeAnnee = d.getFullYear() === f.getFullYear()
  const memeMois = memeAnnee && d.getMonth() === f.getMonth()
  if (debut === fin) return `Le ${formaterDate(debut)}`
  if (memeMois) return `Du ${d.getDate()} au ${formaterDate(fin)}`
  if (memeAnnee) return `Du ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} au ${formaterDate(fin)}`
  return `Du ${formaterDate(debut)} au ${formaterDate(fin)}`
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

// Étape 1 du formulaire : valider son email avec un code à 6 chiffres reçu par email.
// « surValidation(email, code) » est appelée quand le code est bon : le reste du formulaire s'affiche.
function VerificationEmail({ slug, surValidation }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [codeEnvoye, setCodeEnvoye] = useState(false)
  const [attente, setAttente] = useState(0) // secondes avant de pouvoir redemander un code
  const [occupe, setOccupe] = useState(false)
  // Les erreurs s'affichent en toasts (rouges, en haut de l'écran), comme dans l'espace connecté.
  const notifier = useNotifier()

  // Compte à rebours : une seconde de moins à chaque tour, jusqu'à 0.
  useEffect(() => {
    if (attente <= 0) return
    const minuteur = setTimeout(() => setAttente(attente - 1), 1000)
    return () => clearTimeout(minuteur) // nettoyage si le composant disparaît entre-temps
  }, [attente])

  async function appeler(url, corps) {
    notifier.effacerErreurs()
    setOccupe(true)
    try {
      const reponse = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(corps),
      })
      const donnees = await reponse.json()
      if (!reponse.ok) {
        notifier.erreur(donnees.erreur ?? 'Action impossible')
        return false
      }
      return true
    } catch {
      notifier.erreur('Connexion impossible. Vérifiez votre accès à Internet et réessayez.')
      return false
    } finally {
      setOccupe(false)
    }
  }

  async function envoyerCode() {
    if (!email.includes('@')) {
      notifier.erreur('Saisissez votre adresse email.')
      return
    }
    if (await appeler('/api/candidatures/code', { email, slug })) {
      setCodeEnvoye(true)
      notifier.succes('Code envoyé')
      setCode('')
      setAttente(60)
    }
  }

  async function valider() {
    // Le bouton reste bleu (un bouton grisé semblait cassé) : on explique plutôt ce qui manque.
    if (code.length !== 6) {
      notifier.erreur('Saisissez les 6 chiffres du code reçu.')
      return
    }
    if (await appeler('/api/candidatures/code/verifier', { email, code })) {
      notifier.succes('Email vérifié')
      surValidation(email, code)
    }
  }

  // La touche Entrée déclenche le bon bouton (ce bloc n'est pas un <form> : il est dans le formulaire).
  const surEntree = (action) => (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      action()
    }
  }

  // Avant l'envoi du code : l'email et un grand bouton.
  if (!codeEnvoye) {
    return (
      <div className="verification-candidature">
        <p className="etape-candidature">Étape 1 sur 2 · Vérification de l'email</p>
        <p className="detail">Nous vous envoyons un code à 6 chiffres pour confirmer votre adresse.</p>
        <label>
          Email *
          <input type="email" value={email} autoComplete="email" placeholder="vous@exemple.com"
            onChange={(e) => setEmail(e.target.value)} onKeyDown={surEntree(envoyerCode)} />
        </label>
        <button type="button" className="bouton-pleine-largeur" onClick={envoyerCode} disabled={occupe}>
          {occupe ? 'Envoi…' : 'Recevoir un code'}
        </button>
      </div>
    )
  }

  // Après l'envoi : l'email en une ligne (modifiable), les 6 cases du code, puis « Valider ».
  return (
    <div className="verification-candidature">
      <p className="etape-candidature">Étape 1 sur 2 · Vérification de l'email</p>
      <p className="titre-code">Saisissez le code reçu</p>
      <div className="email-envoye">
        <span>Envoyé à <strong>{email}</strong></span>
        <button type="button" className="bouton-lien-code" onClick={() => { setCodeEnvoye(false); setCode('') }}>
          Modifier
        </button>
      </div>
      <CasesCode valeur={code} surChangement={setCode} autoFocus />
      <button type="button" className="bouton-pleine-largeur" onClick={valider} disabled={occupe}>
        {occupe ? 'Vérification…' : 'Valider le code'}
      </button>
      <p className="aide-code">
        Pas reçu ?{' '}
        {attente > 0 ? (
          <span>Renvoyer dans {attente} s</span>
        ) : (
          <button type="button" className="bouton-lien-code" onClick={envoyerCode} disabled={occupe}>Renvoyer le code</button>
        )}
      </p>
      <p className="aide-code discret">Valable 15 minutes. Regardez aussi dans vos spams.</p>
    </div>
  )
}

// Le formulaire de candidature à la formation.
// "formation" est une prop transmise par la page.
// L'étoile rouge des champs obligatoires. aria-hidden : le lecteur d'écran ne lit pas « étoile » ;
// il sait déjà que le champ est obligatoire grâce à l'attribut required.
function Obligatoire() {
  return <span className="obligatoire" aria-hidden="true">*</span>
}

// Deux (ou quelques) choix courts côte à côte : un seul clic, et la réponse reste visible.
// Même principe que le choix du Type dans la fiche formation ; aria-pressed dit au lecteur d'écran lequel est choisi.
function ChoixBoutons({ etiquette, options, valeur, surChangement }) {
  return (
    <div className="choix-type choix-plein" role="group" aria-label={etiquette}>
      {options.map((o) => (
        <button key={o.valeur} type="button" aria-pressed={valeur === o.valeur}
          className={valeur === o.valeur ? 'choisi' : ''} onClick={() => surChangement(o.valeur)}>
          {o.libelle}
        </button>
      ))}
    </div>
  )
}

function FormulaireCandidature({ formation }) {
  const [champs, setChamps] = useState(CHAMPS_VIDES)
  const notifier = useNotifier()
  const [envoi, setEnvoi] = useState(false) // true pendant l'envoi : évite le double clic
  const [envoyee, setEnvoyee] = useState(null) // la réponse de l'API une fois la candidature acceptée
  const [code, setCode] = useState(null) // le code qui a validé l'email ; null tant que l'email n'est pas validé

  function modifier(evenement) {
    const { name, type, value, checked } = evenement.target
    // Pour une case à cocher, la valeur utile est "checked" (true/false), pas "value".
    setChamps({ ...champs, [name]: type === 'checkbox' ? checked : value })
  }

  // Pour nos menus déroulants « maison » : ils renvoient directement la valeur choisie (pas un événement).
  const choisir = (nom) => (valeur) => {
    setChamps({ ...champs, [nom]: valeur })
  }

  async function soumettre(evenement) {
    evenement.preventDefault()
    notifier.effacerErreurs()
    // Nos menus ne sont pas des <select required> : on vérifie nous-mêmes avant d'envoyer.
    if (!champs.genre || !champs.tranche_age || !champs.niveau_ia || !champs.ordinateur) {
      notifier.erreur('Répondez à toutes les questions marquées d\'une étoile.')
      return
    }
    setEnvoi(true)
    try {
      const reponse = await fetch('/api/candidatures', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Le slug (tiré de l'adresse de la page) indique au serveur à quelle formation on candidate.
        // Le code est renvoyé avec la candidature : le serveur le revérifie avant d'enregistrer.
        body: JSON.stringify({ ...champs, slug: formation.slug, code }),
      })
      const donnees = await reponse.json()
      if (!reponse.ok) {
        notifier.erreur(donnees.erreur ?? 'Envoi impossible')
        return
      }
      setEnvoyee(donnees)
      notifier.succes('Candidature envoyée')
    } catch {
      notifier.erreur('Connexion impossible. Vérifiez votre accès à Internet et réessayez.')
    } finally {
      setEnvoi(false) // "finally" s'exécute dans tous les cas, succès ou erreur
    }
  }

  if (envoyee) {
    // La date limite (si l'équipe en a mis une) sert à dire quand les candidatures seront étudiées.
    const limite = formation.date_limite_candidature
    return (
      <div className="carte confirmation">
        <div className="tete-confirmation">
          <span className="rond-succes" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22">
              <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <h3>Candidature envoyée</h3>
        </div>

        <dl className="recap-confirmation">
          <div>
            <dt>Formation</dt>
            <dd>{formation.titre}, à partir du {formaterDate(formation.date_debut)}</dd>
          </div>
          <div>
            <dt>Réponse envoyée à</dt>
            <dd><strong>{champs.email}</strong></dd>
          </div>
        </dl>

        <h4>Et maintenant ?</h4>
        <ol className="suite-confirmation">
          <li>
            {limite
              ? `L'équipe de la Station IA étudie les candidatures après la date limite du ${formaterDate(limite)}.`
              : 'L\'équipe de la Station IA étudie les candidatures.'}
          </li>
          <li>Vous recevez un email, que vous soyez retenu ou non.</li>
          <li>Si vous êtes retenu, cet email contient un lien pour créer votre compte et confirmer votre place.</li>
        </ol>

        <p className="detail">
          {envoyee.emailEnvoye && 'Un email de confirmation vient de vous être envoyé. '}
          Pensez à regarder dans vos spams.
        </p>

        <Link to="/formations" className="bouton-secondaire lien-autres-formations">Voir les autres formations</Link>
      </div>
    )
  }

  return (
    <form className="formulaire formulaire-large carte" onSubmit={soumettre}>
      <h3>Candidater à cette formation</h3>
      {code === null ? (
        <VerificationEmail slug={formation.slug} surValidation={(email, codeValide) => {
          setChamps({ ...champs, email })
          setCode(codeValide)
        }} />
      ) : (
      <>
      <p className="etape-candidature">Étape 2 sur 2 · Vos informations</p>
      <p className="email-verifie">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>Email vérifié : <strong>{champs.email}</strong></span>
      </p>

      {/* Trois petits blocs titrés : on sait toujours où l'on en est dans le formulaire. */}
      <fieldset className="bloc-candidature">
        <legend>Vous</legend>
        <div className="ligne">
          <label>
            <span>Prénom <Obligatoire /></span>
            <input name="prenom" value={champs.prenom} onChange={modifier} required maxLength={100} autoComplete="given-name" />
          </label>
          <label>
            <span>Nom <Obligatoire /></span>
            <input name="nom" value={champs.nom} onChange={modifier} required maxLength={100} autoComplete="family-name" />
          </label>
        </div>
        <div className="ligne">
          <div className="champ-choix">
            <span>Genre <Obligatoire /></span>
            <ChoixBoutons etiquette="Genre" options={GENRES} valeur={champs.genre} surChangement={choisir('genre')} />
          </div>
          <div className="champ-choix">
            <span>Tranche d'âge <Obligatoire /></span>
            <MenuDeroulant etiquette="Tranche d'âge" valeur={champs.tranche_age} surChangement={choisir('tranche_age')} options={TRANCHES_AGE} />
          </div>
        </div>
        <label>
          <span>Téléphone <Obligatoire /></span>
          <input type="tel" name="telephone" value={champs.telephone} onChange={modifier} required maxLength={30} placeholder="+224 6XX XX XX XX" autoComplete="tel" />
        </label>
      </fieldset>

      <fieldset className="bloc-candidature">
        <legend>Votre parcours</legend>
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
        {/* Sur toute la largeur : les choix sont longs, ils ne doivent pas être coupés. */}
        <div className="champ-choix">
          <span>Votre niveau avec l'IA <Obligatoire /></span>
          <MenuDeroulant etiquette="Votre niveau avec l'IA" valeur={champs.niveau_ia} surChangement={choisir('niveau_ia')} options={NIVEAUX_IA} />
        </div>
        <div className="champ-choix">
          <span>Ordinateur portable ? <Obligatoire /></span>
          <ChoixBoutons etiquette="Ordinateur portable" options={ORDINATEUR} valeur={champs.ordinateur} surChangement={choisir('ordinateur')} />
        </div>
      </fieldset>

      <fieldset className="bloc-candidature">
        <legend>Votre motivation</legend>
        <label>
          <span>Pourquoi voulez-vous suivre cette formation ? <Obligatoire /></span>
          <textarea name="motivation" value={champs.motivation} onChange={modifier} required minLength={30} maxLength={2000} rows={5} />
          <span className="detail">{champs.motivation.trim().length} / 2000 caractères (30 minimum)</span>
        </label>
        <div className="champ-choix">
          <span>Comment avez-vous connu la formation ?</span>
          <MenuDeroulant etiquette="Comment avez-vous connu la formation ?" valeur={champs.source} surChangement={choisir('source')}
            options={SOURCES} texteVide="Choisir (facultatif)" />
        </div>
      </fieldset>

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
          candidature et me contacter. <Obligatoire />
        </span>
      </label>

      <button type="submit" disabled={envoi}>
        {envoi ? 'Envoi…' : 'Envoyer ma candidature'}
      </button>
      <p className="detail"><Obligatoire /> champ obligatoire</p>
      </>
      )}
    </form>
  )
}

// Page publique d'une formation : /formations/:slug (ex. /formations/creation-de-skills-ia)
function FormationPublique() {
  const { slug } = useParams()
  const [formation, setFormation] = useState(undefined) // undefined = chargement, null = introuvable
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
      {/* Sur ordinateur : le bouton retour et l'en-tête (affiche + infos) sur la même ligne. */}
      <div className="haut-fiche-publique">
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
                  ? formaterPeriode(formation.date_debut, formation.date_fin)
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
                {/* Sur téléphone, le formulaire est loin en bas : ce bouton y descend.
                    Sur ordinateur, il est caché (CSS) : le formulaire est déjà visible à droite. */}
                <button type="button" className="aller-formulaire"
                  onClick={() => document.getElementById('candidater')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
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

      </div>

      {/* Sous l'en-tête : deux colonnes sur ordinateur (programme à gauche, candidature à droite),
          empilées sur téléphone. */}
      <div className="colonnes-fiche-publique">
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
        {!libre && (
          <section>
            <h2>Comment se passe la sélection</h2>
            <ol className="etapes-selection">
              <li>Vous envoyez votre candidature avec ce formulaire.</li>
              <li>L'équipe de la Station IA étudie les candidatures.</li>
              <li>Vous recevez la réponse par email.</li>
              <li>Si vous êtes retenu, vous créez votre compte et vous êtes inscrit à la formation.</li>
            </ol>
            <p className="note-selection">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M12 11v5M12 8h.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Envoyer une candidature ne garantit pas une place.
            </p>
          </section>
        )}
      </div>

      {/* id="candidater" : la cible du bouton « Candidater » de l'en-tête. */}
      <aside className="colonne-candidature" id="candidater">
        {etatCandidatures === 'ouvertes' ? (
          <FormulaireCandidature formation={formation} />
        ) : (
          <div className="carte candidature-indisponible">
            <h2>Candidater</h2>
            <p>
              {etatCandidatures === 'bientot'
                ? `Les candidatures ouvriront le ${formaterDate(formation.date_ouverture_candidature)}. Revenez à cette date pour remplir le formulaire.`
                : 'Les candidatures sont fermées pour cette formation.'}
            </p>
          </div>
        )}
      </aside>
      </div>
    </div>
  )
}

export default FormationPublique
