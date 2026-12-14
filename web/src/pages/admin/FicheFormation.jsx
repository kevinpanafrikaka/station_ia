import { Fragment, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import Candidatures from './Candidatures.jsx'
import SeancesFormation from './SeancesFormation.jsx'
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
// Les dates de la formation (rangées dans la table formations depuis la suppression des sessions).
const DATES_VIDES = {
  date_debut: '', date_fin: '', places_max: '', formateur_id: '',
}

// Date du jour au format AAAA-MM-JJ ('sv-SE' donne justement ce format).
function aujourdhuiIso() {
  return new Date().toLocaleDateString('sv-SE')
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

// Plus d'onglet « Sessions » (choix de Kevin, 13/12) : une formation = une seule période,
// dont les dates se remplissent directement dans l'onglet Informations.
const ONGLETS = [
  { valeur: 'informations', libelle: 'Informations' },
  { valeur: 'seances', libelle: 'Séances' },
  { valeur: 'candidatures', libelle: 'Candidatures' },
]

// Page admin d'une formation : /espace/formations/:id
// Avec id = "nouvelle", la page sert à CRÉER une formation (formulaire seul, sans onglets).
// En modification, deux onglets. L'onglet affiché est lu dans l'adresse (#candidatures) :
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
  const [formateurs, setFormateurs] = useState([])
  const [erreurChargement, setErreurChargement] = useState(null)
  const notifier = useNotifier()

  // Les dates de la formation. La période de candidature se règle à part, dans la carte sous ce formulaire.
  const [dates, setDates] = useState(DATES_VIDES)

  // Passe à version + 1 pour recharger la formation.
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
        // Les champs vides arrivent à null ; un <input> attend du texte, d'où le "?? ''".
        setFormation({ ...json, public_vise: json.public_vise ?? '', prerequis: json.prerequis ?? '', publiee: json.publiee === 1, certifiante: json.certifiante === 1 })
        if (json.date_debut) {
          setDates({
            date_debut: json.date_debut,
            date_fin: json.date_fin,
            places_max: String(json.places_max),
            formateur_id: json.formateur_id ? String(json.formateur_id) : '',
          })
        } else {
          setDates(DATES_VIDES)
        }
      })
  }, [id, creation, version])

  // La liste des formateurs, pour le menu « Formateur ».
  useEffect(() => {
    fetch('/api/admin/formateurs')
      .then((reponse) => (reponse.ok ? reponse.json() : []))
      .then(setFormateurs)
  }, [])

  // Un seul gestionnaire pour tous les champs : il lit le "name" du champ modifié.
  function changerFormation(e) {
    const { name, value, type, checked } = e.target
    setFormation({ ...formation, [name]: type === 'checkbox' ? checked : value })
  }

  async function enregistrerFormation(e) {
    e.preventDefault()
    // Nos champs de date ne sont pas des <input required> : on vérifie nous-mêmes avant d'envoyer.
    if (!dates.date_debut || !dates.date_fin) {
      notifier.erreur('Choisissez la date de début et la date de fin.')
      return
    }
    if (!(Number(dates.places_max) >= 1)) {
      notifier.erreur('Indiquez le nombre de places (au moins 1).')
      return
    }
    // Formation et dates partent ensemble, dans un seul objet.
    const donnees = { ...formation, ...dates }
    const { ok, json } = creation
      ? await envoyer('/api/admin/formations', 'POST', donnees)
      : await envoyer(`/api/admin/formations/${id}`, 'PUT', donnees)
    if (!ok) {
      notifier.erreur(json.erreur ?? 'Enregistrement impossible')
      return
    }
    if (creation) {
      // La formation existe maintenant : on peut envoyer l'image choisie (elle a besoin de l'id).
      if (imageEnAttente) {
        await fetch(`/api/admin/formations/${json.id}/couverture`, { method: 'PUT', body: imageEnAttente.fichier })
      }
      // Puis on ouvre la fiche de la formation. Le toast survit au changement de page.
      // replace: true : le bouton « Précédent » du navigateur ne ramène pas au formulaire vide.
      notifier.succes('Formation créée. Planifiez maintenant ses séances dans l\'onglet Séances.')
      naviguer(`/espace/formations/${json.id}`, { replace: true })
    } else {
      notifier.succes('Formation enregistrée.')
      setVersion(version + 1) // recharge les dates (et fait apparaître le planning d'une copie)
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
        {/* En création : deux étapes reliées par un trait, la seconde (Séances) vient après « Créer ». */}
        {creation && (
          <ol className="etapes-creation" aria-label="Étapes de la création">
            <li className="active" aria-current="step"><span>1</span> Informations</li>
            <li className="trait" aria-hidden="true" />
            <li><span>2</span> Séances</li>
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
                  // On change seulement la fin de l'adresse (#candidatures), sans recharger la page.
                  onClick={() => { naviguer({ hash: o.valeur === 'informations' ? '' : o.valeur }, { replace: true }) }}
                >
                  <span className="numero">{i + 1}</span>
                  <span className="libelle">{o.libelle}</span>
                  {o.valeur === 'seances' && <span className="compte">{formation.nb_seances ?? 0}</span>}
                  {o.valeur === 'candidatures' && <span className="compte">{formation.nb_candidatures ?? 0}</span>}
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

          {/* Les dates de la formation, sur toute la largeur. */}
          <fieldset className="panneau dates-fiche">
            <legend><span className="numero">3</span> Dates</legend>
            <div className="grille-session">
              <div className="champ">
                <span className="libelle">Début</span>
                <ChampDate etiquette="Début" valeur={dates.date_debut}
                  surChangement={(v) => setDates({ ...dates, date_debut: v })} />
              </div>
              <div className="champ">
                <span className="libelle">Fin</span>
                {/* La fin ne peut pas être avant le début. */}
                <ChampDate etiquette="Fin" valeur={dates.date_fin} min={dates.date_debut || undefined}
                  surChangement={(v) => setDates({ ...dates, date_fin: v })} />
              </div>
              <label className="champ">
                <span className="libelle">Places</span>
                <input name="places_max" type="number" min="1" inputMode="numeric" placeholder="Ex. : 25"
                  value={dates.places_max} onChange={(e) => setDates({ ...dates, places_max: e.target.value })} />
              </label>
              <div className="champ">
                <span className="libelle">Formateur <span className="facultatif">(facultatif)</span></span>
                <MenuDeroulant
                  etiquette="Formateur"
                  valeur={dates.formateur_id}
                  surChangement={(v) => setDates({ ...dates, formateur_id: v })}
                  options={[
                    { valeur: '', libelle: 'Pas encore choisi' },
                    ...formateurs.map((f) => ({ valeur: String(f.id), libelle: f.nom })),
                  ]}
                />
              </div>
            </div>
          </fieldset>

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

      {/* Sous le formulaire de l'onglet Informations (choix de Kevin, 14/12) : la période de candidature,
          avec son propre bouton « Enregistrer ». Absente à la création : la formation n'existe pas encore. */}
      {onglet === 'informations' && !creation && (
        <div className="suite-fiche">
          <PeriodeCandidatures
            // La clé change quand les dates enregistrées changent : le petit formulaire repart des bonnes valeurs.
            key={`${formation.date_debut}-${formation.date_ouverture_candidature}-${formation.date_limite_candidature}`}
            formation={formation}
            surEnregistrement={() => setVersion((v) => v + 1)}
          />
        </div>
      )}

      {/* Onglet Séances : les jours et horaires de cours de la formation. */}
      {onglet === 'seances' && (
        <div className="suite-fiche">
          {formation.date_debut ? (
            <SeancesFormation
              key={`${formation.date_debut}-${formation.date_fin}`}
              formation={formation}
              // Met à jour le nombre de séances (et le compteur de l'onglet), sans tout recharger.
              surChangement={(n) => setFormation({ ...formation, nb_seances: n })}
            />
          ) : (
            <section className="panneau panneau-seances">
              <h3>Séances</h3>
              <p className="detail">Choisissez d'abord les dates de la formation dans l'onglet Informations, puis enregistrez.</p>
            </section>
          )}
        </div>
      )}

      {/* Onglet Candidatures : le lien à partager, puis les candidatures reçues. */}
      {onglet === 'candidatures' && (
        <>
          <div className="suite-fiche">
            <LienPublic formation={formation} />
            {/* Les filtres et la liste des candidatures, dans leur propre carte. */}
            <section className="carte lien-public candidatures-recues">
              <h2>Candidatures reçues</h2>
              <Candidatures formationId={id} placesMax={formation.places_max} />
            </section>
          </div>
        </>
      )}
    </>
  )
}

// La période pendant laquelle le formulaire public accepte des candidatures.
// Elle a son propre bouton « Enregistrer » : elle est sous le formulaire de l'onglet Informations, pas dedans.
function PeriodeCandidatures({ formation, surEnregistrement }) {
  const notifier = useNotifier()
  // Valeurs de départ : celles de la base. Si rien n'est encore réglé, on propose d'ouvrir aujourd'hui.
  const [ouverture, setOuverture] = useState(formation.date_ouverture_candidature ?? aujourdhuiIso())
  const [limite, setLimite] = useState(formation.date_limite_candidature ?? '')
  const [envoi, setEnvoi] = useState(false)

  // Sans date de début, impossible de savoir jusqu'à quand on peut candidater.
  if (!formation.date_debut) {
    return (
      <section className="carte lien-public">
        <h2>Période de candidature</h2>
        <p className="detail">Choisissez d'abord les dates de la formation dans l'onglet Informations, puis enregistrez.</p>
      </section>
    )
  }

  async function enregistrer(e) {
    e.preventDefault()
    if (!ouverture) {
      notifier.erreur("Choisissez la date d'ouverture des candidatures.")
      return
    }
    setEnvoi(true)
    const { ok, json } = await envoyer(`/api/admin/formations/${formation.id}/periode-candidatures`, 'PUT', {
      date_ouverture_candidature: ouverture,
      date_limite_candidature: limite,
    })
    setEnvoi(false)
    if (!ok) {
      notifier.erreur(json.erreur ?? 'Enregistrement impossible')
      return
    }
    notifier.succes('Période de candidature enregistrée')
    surEnregistrement()
  }

  return (
    <form className="carte lien-public periode-candidatures" onSubmit={enregistrer}>
      <h2>Période de candidature</h2>
      {/* Les candidatures s'ouvrent et se ferment toutes seules selon ces deux dates. */}
      <div className="bloc-candidatures-session">
        <div className="champ">
          <span className="libelle">Ouverture des candidatures</span>
          <ChampDate etiquette="Ouverture des candidatures" valeur={ouverture}
            max={formation.date_debut} surChangement={setOuverture} />
        </div>
        <div className="champ">
          <span className="libelle">Date limite de candidature <span className="facultatif">(facultatif)</span></span>
          <ChampDate etiquette="Date limite de candidature" facultatif texteVide="Jusqu'à la veille du début"
            valeur={limite} min={ouverture || undefined} max={formation.date_debut}
            surChangement={setLimite} />
        </div>
      </div>
      <div className="actions-periode">
        <button type="submit" disabled={envoi}>{envoi ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>
    </form>
  )
}

// La carte du lien de candidature, à envoyer aux futurs participants (WhatsApp, email, réseaux sociaux).
// Au lieu d'un texte d'explication fixe, elle dit EN DIRECT si le formulaire est visible ou pourquoi il ne l'est pas.
function LienPublic({ formation }) {
  const { slug, titre } = formation
  const notifier = useNotifier()
  // window.location.origin = l'adresse du site (ex. https://station-ia.stationia.workers.dev).
  // Le lien utilise le slug (tiré du titre), pas le numéro de la formation.
  const lien = `${window.location.origin}/formations/${slug}`

  // « candidatures_ouvertes » est calculé par le serveur à partir des dates (ouverture, début, limite).
  // useState(() => ...) : la date du jour est lue une seule fois, à l'affichage de la carte.
  const [aujourdhui] = useState(aujourdhuiIso)
  const ouverture = formation.date_ouverture_candidature

  // Avertissement en texte simple, seulement quand le lien ne mène pas encore à un formulaire ouvert.
  // On lit la version ENREGISTRÉE (formation), pas le formulaire en cours de saisie.
  let avertissement = null
  if (!formation.publiee) avertissement = 'Pas encore visible : la formation est masquée.'
  else if (!formation.date_debut) avertissement = "Pas encore visible : choisissez d'abord les dates de la formation."
  else if (formation.candidatures_ouvertes !== 1 && ouverture && ouverture > aujourdhui) avertissement = `Pas encore visible : les candidatures ouvrent le ${formaterDate(ouverture)}.`
  else if (formation.candidatures_ouvertes !== 1) avertissement = 'Pas encore visible : les candidatures sont fermées.'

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
