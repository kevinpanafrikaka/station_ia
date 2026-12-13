import { Fragment, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import Candidatures from './Candidatures.jsx'
import SeancesSession from './SeancesSession.jsx'
import CarteFormation from '../../composants/CarteFormation.jsx'
import ChampDate from '../../composants/ChampDate.jsx'
import MenuDeroulant from '../../composants/MenuDeroulant.jsx'
import ConseilImage from '../../composants/ConseilImage.jsx'
import { conseilImageMasque } from '../../composants/preferenceConseilImage.js'
import { useCouverture } from '../../composants/useCouverture.jsx'
import { useNotifier } from '../../composants/notifier.js'

// Nouvelle formation : « certifiante » cochée d'office (dès janvier 2027, toutes les formations le sont).
const FORMATION_VIDE = { type: 'formation', titre: '', description: '', public_vise: '', prerequis: '', duree_heures: '', publiee: false, certifiante: true }

// Les deux types d'activité : un accès libre fonctionne comme une formation, mais n'est jamais certifiant.
const TYPES = [
  { valeur: 'formation', libelle: 'Formation' },
  { valeur: 'acces_libre', libelle: 'Accès libre' },
]
const SESSION_VIDE = {
  date_debut: '', date_fin: '', places_max: '', formateur_id: '',
  date_ouverture_candidature: '', date_limite_candidature: '',
}

// Date du jour au format AAAA-MM-JJ ('sv-SE' donne justement ce format).
function aujourdhuiIso() {
  return new Date().toLocaleDateString('sv-SE')
}

// Texte de la période de candidature d'une session, ex. « 16/12/2026 au 08/01/2027 ».
function periodeCandidature(s) {
  if (!s.date_ouverture_candidature) return 'Pas de date d\'ouverture'
  const debut = formaterDate(s.date_ouverture_candidature)
  return s.date_limite_candidature ? `${debut} au ${formaterDate(s.date_limite_candidature)}` : `Dès le ${debut}`
}

// "2027-01-12" → "12/01/2027"
function formaterDate(dateIso) {
  return dateIso ? new Date(dateIso + 'T00:00:00').toLocaleDateString('fr-FR') : '—'
}

// "2027-01-12" → "mar. 12 janv. 2027"
function dateLongue(dateIso) {
  return new Date(dateIso + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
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
  const [erreurChargement, setErreurChargement] = useState(null)
  const notifier = useNotifier()

  // Formulaire de session : sessionEditee = null (ajout) ou l'id de la session modifiée.
  const [session, setSession] = useState(SESSION_VIDE)
  const [sessionEditee, setSessionEditee] = useState(null)
  // Le formulaire de session n'est affiché qu'après « + Ajouter une session » ou « Modifier ».
  const [formulaireOuvert, setFormulaireOuvert] = useState(false)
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
          setErreurChargement(json.erreur ?? 'Chargement impossible')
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
    const { ok, json } = creation
      ? await envoyer('/api/admin/formations', 'POST', formation)
      : await envoyer(`/api/admin/formations/${id}`, 'PUT', formation)
    if (!ok) {
      notifier.erreur(json.erreur ?? 'Enregistrement impossible')
      return
    }
    if (creation) {
      // La formation existe maintenant : on peut envoyer l'image choisie (elle a besoin de l'id).
      if (imageEnAttente) {
        await fetch(`/api/admin/formations/${json.id}/couverture`, { method: 'PUT', body: imageEnAttente.fichier })
      }
      // Puis on ouvre la fiche de la formation (onglet Informations). Le toast survit au changement de page.
      // replace: true : le bouton « Précédent » du navigateur ne ramène pas au formulaire vide.
      notifier.succes("Formation créée. Ajoutez maintenant une session dans l'onglet Sessions.")
      naviguer(`/espace/formations/${json.id}`, { replace: true })
    } else {
      notifier.succes('Formation enregistrée.')
    }
  }

  function nouvelleSession() {
    setSessionEditee(null)
    // Par défaut, les candidatures ouvrent aujourd'hui : l'admin change la date s'il veut ouvrir plus tard.
    setSession({ ...SESSION_VIDE, date_ouverture_candidature: aujourdhuiIso() })
    setFormulaireOuvert(true)
  }

  function modifierSession(s) {
    setFormulaireOuvert(true)
    setSessionEditee(s.id)
    setSession({
      date_debut: s.date_debut,
      date_fin: s.date_fin,
      places_max: String(s.places_max),
      formateur_id: s.formateur_id ? String(s.formateur_id) : '',
      date_ouverture_candidature: s.date_ouverture_candidature ?? '',
      date_limite_candidature: s.date_limite_candidature ?? '',
    })
  }

  function annulerSession() {
    setSessionEditee(null)
    setSession(SESSION_VIDE)
    setFormulaireOuvert(false)
  }

  async function enregistrerSession(e) {
    e.preventDefault()
    // Nos champs de date ne sont pas des <input required> : on vérifie nous-mêmes avant d'envoyer.
    if (!session.date_debut || !session.date_fin) {
      notifier.erreur('Choisissez la date de début et la date de fin.')
      return
    }
    if (!(Number(session.places_max) >= 1)) {
      notifier.erreur('Indiquez le nombre de places (au moins 1).')
      return
    }
    if (!session.date_ouverture_candidature) {
      notifier.erreur("Choisissez la date d'ouverture des candidatures.")
      return
    }
    const { ok, json } = sessionEditee
      ? await envoyer(`/api/admin/sessions/${sessionEditee}`, 'PUT', session)
      : await envoyer(`/api/admin/formations/${id}/sessions`, 'POST', session)
    if (!ok) {
      notifier.erreur(json.erreur ?? 'Enregistrement impossible')
      return
    }
    notifier.succes(sessionEditee ? 'Session modifiée.' : 'Session ajoutée. Planifiez maintenant ses séances.')
    // Une nouvelle session : on ouvre directement ses séances, c'est l'étape suivante.
    if (!sessionEditee) setSessionOuverte(json.id)
    annulerSession()
    setVersion(version + 1)
  }

  async function supprimerSession(idSession) {
    const { ok, json } = await envoyer(`/api/admin/sessions/${idSession}`, 'DELETE')
    if (!ok) notifier.erreur(json.erreur ?? 'Suppression impossible')
    else {
      notifier.succes('Session supprimée.')
      setVersion(version + 1)
    }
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

  if (!formation) return erreurChargement ? <p className="erreur">{erreurChargement}</p> : <p>Chargement…</p>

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
            <h1>{creation ? 'Nouvelle formation' : formation.titre}</h1>
            {!creation && (formation.publiee
              ? <span className="badge ouvert">Publiée</span>
              : <span className="badge">Masquée</span>)}
          </div>
        </div>

        {/* En création : deux étapes reliées par un trait, la seconde (Sessions) vient après « Créer ». */}
        {creation && (
          <ol className="etapes-creation" aria-label="Étapes de la création">
            <li className="active" aria-current="step"><span>1</span> Informations</li>
            <li className="trait" aria-hidden="true" />
            <li><span>2</span> Sessions</li>
          </ol>
        )}
        {/* En modification : les trois onglets, avec le même style que les étapes de création. */}
        {!creation && (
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
                  onClick={() => { naviguer({ hash: o.valeur === 'informations' ? '' : o.valeur }, { replace: true }) }}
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


      {onglet === 'informations' && (
        <form className="grille-fiche" onSubmit={enregistrerFormation}>
          <div className="colonne-champs">
            <fieldset className="panneau">
              <legend><span className="numero">1</span> Présentation</legend>
              {/* Deux boutons côte à côte : un seul est choisi (aria-pressed le dit aux lecteurs d'écran). */}
              <div className="champ">
                <span className="libelle">Type</span>
                <div className="choix-type" role="group" aria-label="Type">
                  {TYPES.map((t) => (
                    <button key={t.valeur} type="button" aria-pressed={formation.type === t.valeur}
                      className={formation.type === t.valeur ? 'choisi' : ''}
                      onClick={() => setFormation({ ...formation, type: t.valeur })}>
                      {t.libelle}
                    </button>
                  ))}
                </div>
              </div>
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
              {/* Un accès libre n'est jamais certifiant : la case n'apparaît que pour une formation. */}
              {formation.type === 'formation' && (
                <label className="case">
                  <input name="certifiante" type="checkbox" checked={formation.certifiante} onChange={changerFormation} />
                  <span>Formation certifiante <span className="facultatif">(un certificat sera délivré aux participants)</span></span>
                </label>
              )}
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
            <button type="submit">{creation ? 'Créer la formation' : 'Enregistrer'}</button>
          </div>
        </form>
      )}

      {onglet === 'sessions' && (
        <div className="onglet-sessions">
          <LienPublic slug={formation.slug} titre={formation.titre} publiee={Boolean(formation.publiee)} sessions={sessions} />

          <div className="entete-sessions">
            <h2>Sessions <span className="compte">{sessions.length}</span></h2>
            {!formulaireOuvert && (
              <button type="button" onClick={nouvelleSession}>+ Ajouter une session</button>
            )}
          </div>

          {/* Le formulaire d'ajout ou de modification, en haut de la liste quand il est ouvert. */}
          {formulaireOuvert && (
            <form className="panneau formulaire-session" onSubmit={enregistrerSession} noValidate>
              <h3>{sessionEditee ? 'Modifier la session' : 'Nouvelle session'}</h3>
              <div className="grille-session">
                <div className="champ">
                  <span className="libelle">Début</span>
                  <ChampDate etiquette="Début" valeur={session.date_debut}
                    surChangement={(v) => setSession({ ...session, date_debut: v })} />
                </div>
                <div className="champ">
                  <span className="libelle">Fin</span>
                  {/* La fin ne peut pas être avant le début. */}
                  <ChampDate etiquette="Fin" valeur={session.date_fin} min={session.date_debut || undefined}
                    surChangement={(v) => setSession({ ...session, date_fin: v })} />
                </div>
                <label className="champ">
                  <span className="libelle">Places</span>
                  <input name="places_max" type="number" min="1" inputMode="numeric" placeholder="Ex. : 25"
                    value={session.places_max} onChange={changerSession} />
                </label>
                <div className="champ">
                  <span className="libelle">Formateur <span className="facultatif">(facultatif)</span></span>
                  <MenuDeroulant
                    etiquette="Formateur"
                    valeur={session.formateur_id}
                    surChangement={(v) => setSession({ ...session, formateur_id: v })}
                    options={[
                      { valeur: '', libelle: 'Pas encore choisi' },
                      ...formateurs.map((f) => ({ valeur: String(f.id), libelle: f.nom })),
                    ]}
                  />
                </div>
              </div>

              <div className="bloc-candidatures-session">
                {/* Plus d'interrupteur : les candidatures s'ouvrent et se ferment toutes seules selon ces dates. */}
                <div className="champ">
                  <span className="libelle">Ouverture des candidatures</span>
                  {/* Elle doit être avant le début de la session. */}
                  <ChampDate etiquette="Ouverture des candidatures"
                    valeur={session.date_ouverture_candidature} max={session.date_debut || undefined}
                    surChangement={(v) => setSession({ ...session, date_ouverture_candidature: v })} />
                </div>
                <div className="champ">
                  <span className="libelle">Date limite de candidature <span className="facultatif">(facultatif)</span></span>
                  {/* Entre l'ouverture et le début de la session. Sans date limite : jusqu'à la veille du début. */}
                  <ChampDate etiquette="Date limite de candidature" facultatif texteVide="Jusqu'à la veille du début"
                    valeur={session.date_limite_candidature}
                    min={session.date_ouverture_candidature || undefined} max={session.date_debut || undefined}
                    surChangement={(v) => setSession({ ...session, date_limite_candidature: v })} />
                </div>
              </div>

              <div className="actions-session">
                <button type="button" className="bouton-secondaire" onClick={annulerSession}>Annuler</button>
                <button type="submit">{sessionEditee ? 'Enregistrer' : 'Ajouter la session'}</button>
              </div>
            </form>
          )}

          {sessions.length === 0 && !formulaireOuvert && (
            <p className="detail">Aucune session pour cette formation.</p>
          )}

          {/* Une carte par session, au lieu d'un tableau : plus lisible, et ça marche aussi sur téléphone. */}
          <ul className="cartes-sessions">
            {sessions.map((s) => (
              <li key={s.id} className={`carte-session${s.id === sessionEditee ? ' en-edition' : ''}`}>
                <div className="haut-carte-session">
                  <p className="dates-session">{dateLongue(s.date_debut)} <span>au</span> {dateLongue(s.date_fin)}</p>
                </div>
                <dl className="infos-session">
                  <div><dt>Places</dt><dd>{s.places_max}</dd></div>
                  <div><dt>Formateur</dt><dd>{s.formateur ?? 'Pas encore choisi'}</dd></div>
                  <div><dt>Candidatures</dt><dd>{s.nb_candidatures} · {s.candidatures_ouvertes === 1 ? 'ouvertes' : 'fermées'}</dd></div>
                  <div><dt>Période de candidature</dt><dd>{periodeCandidature(s)}</dd></div>
                </dl>
                <div className="actions-carte-session">
                  <button type="button" onClick={() => setSessionOuverte(s.id === sessionOuverte ? null : s.id)}>
                    {s.nb_seances > 0 ? `Séances (${s.nb_seances})` : 'Planifier les séances'}
                  </button>
                  <button type="button" className="bouton-secondaire" onClick={() => modifierSession(s)}>Modifier</button>
                  {s.nb_candidatures === 0 && (
                    <button type="button" className="bouton-secondaire bouton-supprimer" onClick={() => supprimerSession(s.id)}>Supprimer</button>
                  )}
                </div>

                {/* Les séances s'ouvrent dans la carte de leur session. */}
                {s.id === sessionOuverte && (
                  <SeancesSession
                    session={s}
                    dureeFormation={formation.duree_heures}
                    // Met à jour le nombre affiché sur la carte, sans tout recharger.
                    surChangement={(n) => setSessions(sessions.map((x) => (x.id === s.id ? { ...x, nb_seances: n } : x)))}
                    surFermer={() => setSessionOuverte(null)}
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Les candidatures de cette formation, toutes sessions confondues. */}
      {onglet === 'candidatures' && <Candidatures formationId={id} />}
    </>
  )
}

// La carte du lien de candidature, à envoyer aux futurs participants (WhatsApp, email, réseaux sociaux).
// Au lieu d'un texte d'explication fixe, elle dit EN DIRECT si le formulaire est visible ou pourquoi il ne l'est pas.
function LienPublic({ slug, titre, publiee, sessions }) {
  const notifier = useNotifier()
  // window.location.origin = l'adresse du site (ex. https://station-ia.stationia.workers.dev).
  // Le lien utilise le slug (tiré du titre), pas le numéro de la formation.
  const lien = `${window.location.origin}/formations/${slug}`

  // « candidatures_ouvertes » est calculé par le serveur à partir des dates (ouverture, début, limite).
  const ouvertes = sessions.filter((s) => s.candidatures_ouvertes === 1)
  // Prochaine ouverture programmée (date à venir), pour l'annoncer dans l'avertissement.
  // useState(() => ...) : la date du jour est lue une seule fois, à l'affichage de la carte.
  const [aujourdhui] = useState(aujourdhuiIso)
  const prochaine = sessions
    .map((s) => s.date_ouverture_candidature)
    .filter((d) => d && d > aujourdhui)
    .sort()[0]

  // Avertissement en texte simple, seulement quand le lien ne mène pas encore à un formulaire ouvert.
  let avertissement = null
  if (!publiee) avertissement = 'Pas encore visible : la formation est masquée.'
  else if (sessions.length === 0) avertissement = "Pas encore visible : ajoutez d'abord une session."
  else if (ouvertes.length === 0 && prochaine) avertissement = `Pas encore visible : les candidatures ouvrent le ${formaterDate(prochaine)}.`
  else if (ouvertes.length === 0) avertissement = "Pas encore visible : aucune session n'a ses candidatures ouvertes."

  async function copier() {
    await navigator.clipboard.writeText(lien)
    notifier.succes('Lien copié.')
  }

  // wa.me ouvre WhatsApp (application ou site) avec un message déjà écrit ; on choisit ensuite le contact.
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`Candidatez à la formation « ${titre} » de la Station IA : ${lien}`)}`

  return (
    <section className="carte lien-public">
      <h2>Lien de candidature</h2>
      {avertissement && <p className="avertissement-lien">{avertissement}</p>}
      <div className="ligne-lien">
        <code className="adresse-lien">{lien}</code>
        <button type="button" onClick={copier}>Copier</button>
        <a className="bouton-secondaire" href={lien} target="_blank" rel="noreferrer">Ouvrir la page</a>
        <a className="bouton-secondaire" href={whatsapp} target="_blank" rel="noreferrer">Partager sur WhatsApp</a>
      </div>
    </section>
  )
}

export default FicheFormation
