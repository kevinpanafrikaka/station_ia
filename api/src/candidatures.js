// Candidatures PUBLIQUES : une personne sans compte candidate à une session de formation.
// L'admin traitera ensuite la candidature (retenue ou refusée) dans une prochaine étape.
import { Hono } from 'hono'
import { normaliserEmail, emailValide } from './auth.js'
import { envoyerEmail, echapper, modeleEmail } from './email.js'

export const candidaturesPubliques = new Hono()

// Longueurs maximales : elles évitent qu'on remplisse la base avec des textes énormes.
const MAX = { nom: 100, prenom: 100, telephone: 30, profession: 150, motivation: 2000 }
const MOTIVATION_MIN = 30

// Nettoie un texte : enlève les espaces autour. Renvoie '' si ce n'est pas du texte.
function texte(valeur) {
  return typeof valeur === 'string' ? valeur.trim() : ''
}

// Vérifie tout le formulaire. Renvoie { erreur } ou { valeurs }.
function verifierCandidature(corps) {
  const valeurs = {
    sessionId: Number(corps.session_id),
    nom: texte(corps.nom),
    prenom: texte(corps.prenom),
    email: normaliserEmail(corps.email),
    telephone: texte(corps.telephone),
    profession: texte(corps.profession),
    motivation: texte(corps.motivation),
  }

  if (!Number.isInteger(valeurs.sessionId) || valeurs.sessionId <= 0) return { erreur: 'Session invalide' }
  if (!valeurs.nom || !valeurs.prenom) return { erreur: 'Nom et prénom obligatoires' }
  if (!emailValide(valeurs.email)) return { erreur: 'Email invalide' }
  // Un numéro : chiffres, espaces, tirets, points, et un « + » au début. Au moins 8 chiffres.
  if (!/^\+?[\d\s.-]+$/.test(valeurs.telephone) || valeurs.telephone.replace(/\D/g, '').length < 8) {
    return { erreur: 'Numéro de téléphone invalide' }
  }
  if (valeurs.motivation.length < MOTIVATION_MIN) {
    return { erreur: `Votre motivation doit faire au moins ${MOTIVATION_MIN} caractères` }
  }
  for (const [champ, max] of Object.entries(MAX)) {
    if (valeurs[champ].length > max) return { erreur: `Le champ « ${champ} » est trop long (${max} caractères maximum)` }
  }
  // Le consentement doit être EXACTEMENT true : une case cochée, pas juste « quelque chose ».
  if (corps.consentement !== true) return { erreur: 'Vous devez accepter le traitement de vos données' }

  return { valeurs }
}

// POST /api/candidatures : envoyer une candidature.
candidaturesPubliques.post('/', async (c) => {
  const corps = await c.req.json().catch(() => ({}))

  // Piège à robots (« pot de miel ») : un champ caché que les humains ne voient pas.
  // Un robot qui remplit tous les champs le remplit aussi : on fait semblant d'accepter,
  // sans rien enregistrer, pour qu'il ne comprenne pas qu'il a été repéré.
  if (texte(corps.site_web) !== '') return c.json({ ok: true }, 201)

  const { erreur, valeurs } = verifierCandidature(corps)
  if (erreur) return c.json({ erreur }, 400)

  // La session doit exister, appartenir à une formation publiée, avoir atteint sa date d'ouverture
  // des candidatures, ne pas avoir commencé, et sa date limite (s'il y en a une) ne doit pas être passée.
  const session = await c.env.DB.prepare(
    `SELECT s.id, s.date_debut, f.titre
     FROM sessions s
     JOIN formations f ON f.id = s.formation_id
     WHERE s.id = ?
       AND f.publiee = 1
       AND s.date_ouverture_candidature <= date('now')
       AND s.date_debut > date('now')
       AND (s.date_limite_candidature IS NULL OR s.date_limite_candidature >= date('now'))`
  )
    .bind(valeurs.sessionId)
    .first()
  if (!session) return c.json({ erreur: 'Les candidatures ne sont pas ouvertes pour cette session' }, 400)

  try {
    await c.env.DB.prepare(
      `INSERT INTO candidatures (session_id, nom, prenom, email, telephone, profession, motivation, consentement)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
    )
      .bind(
        valeurs.sessionId,
        valeurs.nom,
        valeurs.prenom,
        valeurs.email,
        valeurs.telephone,
        valeurs.profession || null, // texte vide -> NULL en base
        valeurs.motivation
      )
      .run()
  } catch (e) {
    // La table a la contrainte UNIQUE (session_id, email) : une seule candidature par personne et par session.
    if (String(e.message).includes('UNIQUE')) {
      return c.json({ erreur: 'Vous avez déjà envoyé une candidature pour cette session' }, 409)
    }
    throw e
  }

  // Email de confirmation. S'il ne part pas, la candidature est quand même enregistrée.
  const dateDebut = new Date(session.date_debut + 'T00:00:00').toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const emailEnvoye = await envoyerEmail(c.env, {
    a: valeurs.email,
    sujet: `Candidature reçue : ${session.titre}`,
    texte: `Bonjour ${valeurs.prenom}, nous avons bien reçu votre candidature à la formation « ${session.titre} » (session du ${dateDebut}). L'équipe de la Station IA l'étudie et vous répondra par email.`,
    html: modeleEmail(c.env, {
      titre: 'Candidature reçue',
      contenu: `<p style="margin:0 0 14px;font-size:15px;line-height:1.6">Bonjour ${echapper(valeurs.prenom)},</p>
<p style="margin:0 0 14px;font-size:15px;line-height:1.6">Nous avons bien reçu votre candidature à la formation <strong>${echapper(session.titre)}</strong> (session du ${dateDebut}).</p>
<p style="margin:0;font-size:15px;line-height:1.6">L'équipe de la Station IA l'étudie et vous répondra par email.</p>`,
    }),
  })

  return c.json({ ok: true, emailEnvoye }, 201)
})
