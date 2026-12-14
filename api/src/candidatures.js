// Candidatures PUBLIQUES : une personne sans compte candidate à une formation.
// L'admin traitera ensuite la candidature (retenue ou refusée) dans une prochaine étape.
import { Hono } from 'hono'
import { normaliserEmail, emailValide } from './auth.js'
import { envoyerEmail, echapper, modeleEmail } from './email.js'

export const candidaturesPubliques = new Hono()

// Longueurs maximales : elles évitent qu'on remplisse la base avec des textes énormes.
const MAX = { nom: 100, prenom: 100, telephone: 30, profession: 150, structure: 150, motivation: 2000 }

// Les choix autorisés (mêmes valeurs que les CHECK de la migration 0013 et que web/src/choixCandidature.js).
const CHOIX = {
  genre: ['femme', 'homme'],
  tranche_age: ['moins_18', '18_25', '26_35', '36_50', 'plus_50'],
  niveau_ia: ['jamais', 'deja_utilise', 'regulier', 'avance'],
  source: ['whatsapp', 'facebook', 'site_ifg', 'bouche_a_oreille', 'autre'],
}
const MOTIVATION_MIN = 30

// Nettoie un texte : enlève les espaces autour. Renvoie '' si ce n'est pas du texte.
function texte(valeur) {
  return typeof valeur === 'string' ? valeur.trim() : ''
}

// Vérifie tout le formulaire. Renvoie { erreur } ou { valeurs }.
function verifierCandidature(corps) {
  const valeurs = {
    // La page publique ne connaît que le slug (lien lisible), jamais le numéro de la formation.
    slug: typeof corps.slug === 'string' ? corps.slug.trim() : '',
    nom: texte(corps.nom),
    prenom: texte(corps.prenom),
    email: normaliserEmail(corps.email),
    telephone: texte(corps.telephone),
    profession: texte(corps.profession),
    structure: texte(corps.structure),
    motivation: texte(corps.motivation),
    genre: texte(corps.genre),
    tranche_age: texte(corps.tranche_age),
    niveau_ia: texte(corps.niveau_ia),
    // « 1 » = oui, « 0 » = non ; toute autre valeur = pas répondu.
    ordinateur: corps.ordinateur === '1' || corps.ordinateur === 1 ? 1 : corps.ordinateur === '0' || corps.ordinateur === 0 ? 0 : null,
    source: texte(corps.source),
  }

  if (!valeurs.slug) return { erreur: 'Formation invalide' }
  if (!valeurs.nom || !valeurs.prenom) return { erreur: 'Nom et prénom obligatoires' }
  if (!emailValide(valeurs.email)) return { erreur: 'Email invalide' }
  // Un numéro : chiffres, espaces, tirets, points, et un « + » au début. Au moins 8 chiffres.
  if (!/^\+?[\d\s.-]+$/.test(valeurs.telephone) || valeurs.telephone.replace(/\D/g, '').length < 8) {
    return { erreur: 'Numéro de téléphone invalide' }
  }
  // Genre, tranche d'âge et niveau IA : obligatoires, et seulement parmi les choix proposés.
  if (!CHOIX.genre.includes(valeurs.genre)) return { erreur: 'Choisissez votre genre' }
  if (!CHOIX.tranche_age.includes(valeurs.tranche_age)) return { erreur: "Choisissez votre tranche d'âge" }
  if (!CHOIX.niveau_ia.includes(valeurs.niveau_ia)) return { erreur: "Choisissez votre niveau avec l'IA" }
  if (valeurs.ordinateur === null) return { erreur: 'Indiquez si vous avez un ordinateur portable' }
  // La source est facultative : vide, ou un des choix proposés.
  if (valeurs.source && !CHOIX.source.includes(valeurs.source)) return { erreur: 'Choix invalide pour « Comment avez-vous connu la formation ? »' }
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

  // La formation doit être publiée, avoir atteint sa date d'ouverture des candidatures,
  // ne pas avoir commencé, et sa date limite (s'il y en a une) ne doit pas être passée.
  const formation = await c.env.DB.prepare(
    `SELECT id, date_debut, titre
     FROM formations
     WHERE slug = ?
       AND publiee = 1
       AND date_ouverture_candidature <= date('now')
       AND date_debut > date('now')
       AND (date_limite_candidature IS NULL OR date_limite_candidature >= date('now'))`
  )
    .bind(valeurs.slug)
    .first()
  if (!formation) return c.json({ erreur: 'Les candidatures ne sont pas ouvertes pour cette formation' }, 400)

  try {
    await c.env.DB.prepare(
      `INSERT INTO candidatures (formation_id, nom, prenom, email, telephone, profession, motivation, consentement,
         genre, tranche_age, structure, niveau_ia, ordinateur, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        formation.id,
        valeurs.nom,
        valeurs.prenom,
        valeurs.email,
        valeurs.telephone,
        valeurs.profession || null, // texte vide -> NULL en base
        valeurs.motivation,
        valeurs.genre,
        valeurs.tranche_age,
        valeurs.structure || null,
        valeurs.niveau_ia,
        valeurs.ordinateur,
        valeurs.source || null
      )
      .run()
  } catch (e) {
    // La table a la contrainte UNIQUE (formation_id, email) : une seule candidature par personne et par formation.
    if (String(e.message).includes('UNIQUE')) {
      return c.json({ erreur: 'Vous avez déjà envoyé une candidature pour cette formation' }, 409)
    }
    throw e
  }

  // Email de confirmation. S'il ne part pas, la candidature est quand même enregistrée.
  const dateDebut = new Date(formation.date_debut + 'T00:00:00').toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const emailEnvoye = await envoyerEmail(c.env, {
    a: valeurs.email,
    sujet: `Candidature reçue : ${formation.titre}`,
    texte: `Bonjour ${valeurs.prenom}, nous avons bien reçu votre candidature à la formation « ${formation.titre} » (début le ${dateDebut}). L'équipe de la Station IA l'étudie et vous répondra par email.`,
    html: modeleEmail(c.env, {
      titre: 'Candidature reçue',
      contenu: `<p style="margin:0 0 14px;font-size:15px;line-height:1.6">Bonjour ${echapper(valeurs.prenom)},</p>
<p style="margin:0 0 14px;font-size:15px;line-height:1.6">Nous avons bien reçu votre candidature à la formation <strong>${echapper(formation.titre)}</strong> (début le ${dateDebut}).</p>
<p style="margin:0;font-size:15px;line-height:1.6">L'équipe de la Station IA l'étudie et vous répondra par email.</p>`,
    }),
  })

  return c.json({ ok: true, emailEnvoye }, 201)
})
