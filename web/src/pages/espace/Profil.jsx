import { useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router'
import Avatar from '../../composants/Avatar.jsx'
import { prenomAffiche } from '../../nom.js'
import ChangerMotDePasse from './ChangerMotDePasse.jsx'

const LIBELLES_ROLES = { admin: 'Admin', formateur: 'Formateur', apprenant: 'Apprenant' }
const COTE_PHOTO = 256 // la photo est enregistrée en carré de 256 x 256 pixels

// Recadre l'image choisie en carré (au centre) et la réduit à 256 px, dans le navigateur.
// Avantage : une photo de téléphone de 5 Mo devient un fichier d'environ 20 Ko avant l'envoi.
async function preparerPhoto(fichier) {
  const image = await createImageBitmap(fichier)
  const cote = Math.min(image.width, image.height)
  const canvas = document.createElement('canvas')
  canvas.width = COTE_PHOTO
  canvas.height = COTE_PHOTO
  canvas.getContext('2d').drawImage(
    image,
    (image.width - cote) / 2, (image.height - cote) / 2, cote, cote, // partie gardée (le carré central)
    0, 0, COTE_PHOTO, COTE_PHOTO, // où la dessiner dans le canvas
  )
  // WebP si le navigateur sait le produire, sinon JPEG (toBlob renvoie alors du PNG : on le vérifie).
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/webp', 0.85))
  if (blob && blob.type === 'image/webp') return blob
  return new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85))
}

// Petite icône d'appareil photo (posée sur l'avatar).
function IconeAppareil() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  )
}

// « 2026-12-11 13:35:00 » (UTC, format SQLite) → « décembre 2026 »
function moisAnnee(dateSql) {
  return new Date(dateSql.replace(' ', 'T') + 'Z').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
}

// Page « Profil » : bannière, avatar avec bouton photo, chiffres clés et deux cartes.
// L'utilisateur vient d'EspaceLayout grâce à useOutletContext() ; seuls les chiffres clés
// sont demandés à l'API (/api/moi/resume).
function Profil() {
  const { utilisateur, recharger } = useOutletContext()
  const champFichier = useRef(null)
  const zonePhoto = useRef(null)
  const [menuPhoto, setMenuPhoto] = useState(false)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState(null)
  const [resume, setResume] = useState(null)
  // Carte « Identité » : null = lecture, sinon les valeurs en cours de saisie.
  const [edition, setEdition] = useState(null)
  const [erreurEdition, setErreurEdition] = useState(null)
  // Carte « Compte et sécurité » : formulaire du mot de passe ouvert ou non, et message de réussite.
  const [motDePasseOuvert, setMotDePasseOuvert] = useState(false)
  const [messageSecurite, setMessageSecurite] = useState(null)

  useEffect(() => {
    fetch('/api/moi/resume')
      .then((r) => (r.ok ? r.json() : null))
      .then(setResume)
  }, [])

  // Le petit menu de la photo se ferme quand on clique ailleurs.
  useEffect(() => {
    if (!menuPhoto) return
    const fermer = (e) => { if (!zonePhoto.current.contains(e.target)) setMenuPhoto(false) }
    document.addEventListener('mousedown', fermer)
    return () => document.removeEventListener('mousedown', fermer)
  }, [menuPhoto])

  function ouvrirEdition() {
    setErreurEdition(null)
    setEdition({ prenom: utilisateur.prenom, nom: utilisateur.nom, prenom_usage: utilisateur.prenom_usage ?? '' })
  }

  function modifierChamp(evenement) {
    setEdition({ ...edition, [evenement.target.name]: evenement.target.value })
  }

  async function enregistrer(evenement) {
    evenement.preventDefault()
    setErreurEdition(null)
    const reponse = await fetch('/api/moi', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(edition),
    })
    if (reponse.ok) {
      setEdition(null)
      recharger() // le nouveau prénom s'affiche aussitôt partout
    } else {
      const donnees = await reponse.json().catch(() => ({}))
      setErreurEdition(donnees.erreur ?? "Le profil n'a pas pu être enregistré.")
    }
  }

  function choisirPhoto() {
    setMenuPhoto(false)
    champFichier.current.click()
  }

  async function envoyer(evenement) {
    const fichier = evenement.target.files[0]
    evenement.target.value = '' // pour pouvoir rechoisir le même fichier ensuite
    if (!fichier) return
    setErreur(null)
    setEnCours(true)
    let photo
    try {
      photo = await preparerPhoto(fichier)
    } catch {
      // createImageBitmap échoue si le fichier n'est pas une image lisible
      setErreur("Ce fichier n'est pas une image lisible. Choisissez une photo JPEG, PNG ou WebP.")
      setEnCours(false)
      return
    }
    const reponse = await fetch('/api/moi/photo', { method: 'PUT', body: photo })
    setEnCours(false)
    if (reponse.ok) {
      recharger() // EspaceLayout relit l'utilisateur : la nouvelle photo s'affiche partout
    } else {
      const donnees = await reponse.json().catch(() => ({}))
      setErreur(donnees.erreur ?? "La photo n'a pas pu être enregistrée.")
    }
  }

  async function retirer() {
    setMenuPhoto(false)
    setErreur(null)
    setEnCours(true)
    const reponse = await fetch('/api/moi/photo', { method: 'DELETE' })
    setEnCours(false)
    if (reponse.ok) recharger()
    else setErreur("La photo n'a pas pu être retirée.")
  }

  return (
    <div className="profil">
      {/* Bannière bleue, avec le fin trait cyan de la Station IA en bas (voir index.css) */}
      <div className="banniere-profil" aria-hidden="true" />

      <div className="tete-profil">
        <div className="zone-photo" ref={zonePhoto}>
          <Avatar personne={utilisateur} className="avatar avatar-profil" />
          <button type="button" className="bouton-appareil" onClick={() => setMenuPhoto(!menuPhoto)}
            disabled={enCours} aria-label="Changer la photo de profil" aria-expanded={menuPhoto}>
            <IconeAppareil />
          </button>
          {menuPhoto && (
            <div className="menu-profil menu-photo" role="menu">
              <button type="button" role="menuitem" onClick={choisirPhoto}>
                {utilisateur.photo_version ? 'Changer la photo' : 'Ajouter une photo'}
              </button>
              {utilisateur.photo_version && (
                <button type="button" role="menuitem" className="deconnexion" onClick={retirer}>Retirer la photo</button>
              )}
            </div>
          )}
          {/* Le vrai champ fichier est caché : on le déclenche depuis le menu */}
          <input ref={champFichier} type="file" accept="image/jpeg,image/png,image/webp" onChange={envoyer} hidden />
        </div>
        <div className="identite-profil">
          <h1>{utilisateur.prenom} {utilisateur.nom}</h1>
        </div>
      </div>
      {enCours && <p className="detail centre-mobile">Envoi de la photo…</p>}
      {erreur && <p className="erreur centre-mobile">{erreur}</p>}

      {/* Chiffres clés : rien tant que l'API n'a pas répondu */}
      {resume && (
        <div className="chiffres-profil">
          {resume.chiffres.map((ch) => (
            <div className="chiffre-profil" key={ch.libelle}><strong>{ch.valeur}</strong><span>{ch.libelle}</span></div>
          ))}
          <div className="chiffre-profil"><strong>{moisAnnee(resume.membre_depuis)}</strong><span>membre depuis</span></div>
        </div>
      )}

      <div className="cartes-profil">
        <section className="carte carte-profil">
          <h2>
            Identité
            {!edition && <button type="button" className="lien-action" onClick={ouvrirEdition}>Modifier</button>}
          </h2>
          {edition ? (
            <form className="formulaire" onSubmit={enregistrer}>
              <label>Comment souhaitez-vous qu'on vous appelle ?
                <input name="prenom_usage" value={edition.prenom_usage} onChange={modifierChamp} maxLength={40}
                  placeholder={edition.prenom} autoFocus />
                <span className="detail">Facultatif. Affiché dans le menu et sur le tableau de bord.</span>
              </label>
              <label>Prénom
                <input name="prenom" value={edition.prenom} onChange={modifierChamp} required maxLength={100}
                  autoComplete="given-name" />
              </label>
              <label>Nom
                <input name="nom" value={edition.nom} onChange={modifierChamp} required maxLength={100}
                  autoComplete="family-name" />
              </label>
              {erreurEdition && <p className="erreur">{erreurEdition}</p>}
              <div className="actions-photo">
                <button type="submit">Enregistrer</button>
                <button type="button" className="bouton-secondaire" onClick={() => setEdition(null)}>Annuler</button>
              </div>
            </form>
          ) : (
            <dl className="lignes-profil">
              <dt>Appelé(e)</dt><dd>{prenomAffiche(utilisateur)}</dd>
              <dt>Prénom</dt><dd>{utilisateur.prenom}</dd>
              <dt>Nom</dt><dd>{utilisateur.nom}</dd>
            </dl>
          )}
        </section>

        <section className="carte carte-profil">
          <h2>
            Compte et sécurité
            {!motDePasseOuvert && (
              <button type="button" className="lien-action"
                onClick={() => { setMessageSecurite(null); setMotDePasseOuvert(true) }}>
                Changer le mot de passe
              </button>
            )}
          </h2>
          {messageSecurite && <p className="info">{messageSecurite}</p>}
          {motDePasseOuvert ? (
            <ChangerMotDePasse
              fermer={() => setMotDePasseOuvert(false)}
              surSucces={() => setMessageSecurite('Mot de passe changé. Vos autres appareils ont été déconnectés.')}
            />
          ) : (
          <dl className="lignes-profil">
            <dt>Email</dt>
            <dd>
              {utilisateur.email}{' '}
              {utilisateur.email_verifie === 1
                ? <span className="badge ouvert">vérifié</span>
                : <span className="badge">non vérifié</span>}
            </dd>
            <dt>Rôle</dt><dd>{LIBELLES_ROLES[utilisateur.role]}</dd>
            <dt>Mot de passe</dt><dd>••••••••</dd>
          </dl>
          )}
        </section>
      </div>
    </div>
  )
}

export default Profil
