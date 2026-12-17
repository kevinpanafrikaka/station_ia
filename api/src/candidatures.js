// Candidatures PUBLIQUES : une personne sans compte candidate à une formation.
// L'admin traitera ensuite la candidature (retenue ou refusée) dans une prochaine étape.
import { Hono } from 'hono'
import { normaliserEmail, emailValide } from './auth.js'
import { envoyerEmail, echapper, modeleEmail } from './email.js'
import { genererCode } from './verification.js'
import { hacherJeton, comparerSansFuite } from './securite.js'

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

// ---------------------------------------------------------------------------
// Vérification de l'email AVANT la candidature : un code à 6 chiffres envoyé par email.
// ---------------------------------------------------------------------------
const DUREE_CODE_MINUTES = 15
const ESSAIS_MAX = 5
const DELAI_RENVOI_SECONDES = 60
const ENVOIS_MAX_PAR_JOUR = 5

// Empreinte du code, mêlée à l'email : le même code n'a pas la même empreinte pour deux personnes.
async function empreinteCode(email, code) {
  return hacherJeton(`candidature:${email}:${code}`)
}

// La formation accepte-t-elle des candidatures aujourd'hui ? (mêmes règles partout)
async function formationOuverte(c, slug) {
  return c.env.DB.prepare(
    `SELECT id, date_debut, titre, date_limite_candidature
     FROM formations
     WHERE slug = ?
       AND publiee = 1
       AND date_ouverture_candidature <= date('now')
       AND date_debut > date('now')
       AND (date_limite_candidature IS NULL OR date_limite_candidature >= date('now'))`
  )
    .bind(slug)
    .first()
}

// Le code est-il correct ? Renvoie { erreur, statut } ou {} si tout va bien.
// Une erreur consomme un essai : sans cette limite, un robot pourrait tester le million de codes.
async function verifierCode(c, email, code) {
  const ligne = await c.env.DB.prepare(
    `SELECT code_hash, essais_restants, expire_le > datetime('now') AS valide FROM codes_candidature WHERE email = ?`
  )
    .bind(email)
    .first()
  if (!ligne) return { erreur: 'Validez d\'abord votre email avec le code reçu', statut: 400 }
  if (ligne.valide !== 1) return { erreur: 'Code expiré : demandez-en un nouveau', statut: 410 }
  if (ligne.essais_restants <= 0) return { erreur: 'Trop d\'essais : demandez un nouveau code', statut: 429 }
  const correct = /^\d{6}$/.test(code) && comparerSansFuite(await empreinteCode(email, code), ligne.code_hash)
  if (!correct) {
    await c.env.DB.prepare('UPDATE codes_candidature SET essais_restants = essais_restants - 1 WHERE email = ?').bind(email).run()
    return { erreur: `Code incorrect. Essais restants : ${ligne.essais_restants - 1}`, statut: 400 }
  }
  return {}
}

// POST /api/candidatures/code  { email, slug } : envoie un code à cet email.
candidaturesPubliques.post('/code', async (c) => {
  const corps = await c.req.json().catch(() => ({}))
  const email = normaliserEmail(corps.email)
  if (!emailValide(email)) return c.json({ erreur: 'Email invalide' }, 400)

  const formation = await formationOuverte(c, texte(corps.slug))
  if (!formation) return c.json({ erreur: 'Les candidatures ne sont pas ouvertes pour cette formation' }, 400)

  // Inutile d'envoyer un code à quelqu'un qui a déjà candidaté : on le lui dit tout de suite.
  const deja = await c.env.DB.prepare('SELECT 1 FROM candidatures WHERE formation_id = ? AND email = ?')
    .bind(formation.id, email)
    .first()
  if (deja) return c.json({ erreur: 'Vous avez déjà envoyé une candidature pour cette formation' }, 409)

  // Limites : 1 minute entre deux envois, 5 envois par jour et par email (le quota Brevo est limité).
  const ligne = await c.env.DB.prepare(
    `SELECT envoye_le > datetime('now', ?) AS trop_tot, CASE WHEN jour = date('now') THEN envois_du_jour ELSE 0 END AS envois
     FROM codes_candidature WHERE email = ?`
  )
    .bind(`-${DELAI_RENVOI_SECONDES} seconds`, email)
    .first()
  if (ligne?.trop_tot === 1) return c.json({ erreur: 'Attendez une minute avant de demander un nouveau code' }, 429)
  if (ligne && ligne.envois >= ENVOIS_MAX_PAR_JOUR) {
    return c.json({ erreur: 'Trop de codes demandés aujourd\'hui pour cet email. Réessayez demain.' }, 429)
  }

  const code = genererCode()
  await c.env.DB.prepare(
    `INSERT OR REPLACE INTO codes_candidature (email, code_hash, expire_le, essais_restants, envoye_le, envois_du_jour, jour)
     VALUES (?, ?, datetime('now', ?), ?, datetime('now'), ?, date('now'))`
  )
    .bind(email, await empreinteCode(email, code), `+${DUREE_CODE_MINUTES} minutes`, ESSAIS_MAX, (ligne?.envois ?? 0) + 1)
    .run()

  const envoye = await envoyerEmail(c.env, {
    a: email,
    // Le code est dans le sujet : les téléphones le repèrent et proposent souvent « Copier le code ».
    sujet: `${code} est votre code Station IA`,
    texte: `Bonjour,\n\nVotre code pour candidater à « ${formation.titre} » : ${code}\nIl est valable ${DUREE_CODE_MINUTES} minutes.\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet email.`,
    html: modeleEmail(c.env, {
      titre: 'Vérifiez votre email',
      contenu: `<p style="margin:0 0 14px;font-size:15px;line-height:1.6">Bonjour,</p>
<p style="margin:0 0 14px;font-size:15px;line-height:1.6">Voici votre code pour candidater à la formation <strong>${echapper(formation.titre)}</strong> :</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr><td align="center"
  style="background:#eef2fb;border:2px dashed #3359a2;border-radius:10px;padding:18px">
  <span style="font-family:'Courier New',Courier,monospace;font-size:34px;font-weight:bold;letter-spacing:6px;color:#0f1e3d;user-select:all;-webkit-user-select:all">${code}</span>
</td></tr></table>
<p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280">Ce code est valable ${DUREE_CODE_MINUTES} minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.</p>`,
    }),
  })
  if (!envoye) return c.json({ erreur: "L'email n'a pas pu être envoyé. Vérifiez l'adresse ou réessayez plus tard." }, 502)
  return c.json({ ok: true })
})

// POST /api/candidatures/code/verifier  { email, code } : le code est-il bon ? (sans le consommer)
candidaturesPubliques.post('/code/verifier', async (c) => {
  const corps = await c.req.json().catch(() => ({}))
  const { erreur, statut } = await verifierCode(c, normaliserEmail(corps.email), String(corps.code ?? '').trim())
  if (erreur) return c.json({ erreur }, statut)
  return c.json({ ok: true })
})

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
  const formation = await formationOuverte(c, valeurs.slug)
  if (!formation) return c.json({ erreur: 'Les candidatures ne sont pas ouvertes pour cette formation' }, 400)

  // L'email doit avoir été validé par le code reçu. On revérifie ici : le serveur ne fait pas confiance
  // à l'écran (quelqu'un pourrait appeler l'API directement, sans passer par le formulaire).
  const code = await verifierCode(c, valeurs.email, String(corps.code ?? '').trim())
  if (code.erreur) return c.json({ erreur: code.erreur }, code.statut)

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
  // Le code a servi : on le supprime pour qu'il ne puisse pas resservir.
  await c.env.DB.prepare('DELETE FROM codes_candidature WHERE email = ?').bind(valeurs.email).run()

  // Email de confirmation. S'il ne part pas, la candidature est quand même enregistrée.
  // Il reprend les étapes de la carte affichée sur le site, pour que le candidat sache ce qui l'attend.
  const enFrancais = (iso) =>
    new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
  const dateDebut = enFrancais(formation.date_debut)
  const etape1 = formation.date_limite_candidature
    ? `L'équipe de la Station IA étudie les candidatures après la date limite du ${enFrancais(formation.date_limite_candidature)}.`
    : "L'équipe de la Station IA étudie les candidatures."
  const etapes = [
    etape1,
    'Vous recevez un email, que vous soyez retenu ou non.',
    'Si vous êtes retenu, cet email contient un lien pour créer votre compte et confirmer votre place.',
  ]
  // L'adresse expéditrice, pour le conseil anti-spam (elle n'est pas secrète : elle apparaît dans chaque email).
  const expediteur = c.env.EMAIL_EXPEDITEUR || 'notre adresse'
  const conseilSpam = `Ajoutez ${expediteur} à vos contacts pour que notre réponse n'arrive pas dans vos spams.`
  const p = 'margin:0 0 14px;font-size:15px;line-height:1.6'
  const emailEnvoye = await envoyerEmail(c.env, {
    a: valeurs.email,
    sujet: `Candidature reçue : ${formation.titre}`,
    texte: `Bonjour ${valeurs.prenom}, nous avons bien reçu votre candidature à la formation « ${formation.titre} » (début le ${dateDebut}).

Et maintenant ?
${etapes.map((e, i) => `${i + 1}. ${e}`).join('\n')}

${conseilSpam}`,
    html: modeleEmail(c.env, {
      titre: 'Candidature reçue',
      contenu: `<p style="${p}">Bonjour ${echapper(valeurs.prenom)},</p>
<p style="${p}">Nous avons bien reçu votre candidature à la formation <strong>${echapper(formation.titre)}</strong> (début le ${dateDebut}).</p>
<p style="margin:0 0 8px;font-size:15px;line-height:1.6;font-weight:bold">Et maintenant ?</p>
<ol style="margin:0 0 14px;padding-left:22px;font-size:15px;line-height:1.6">
${etapes.map((e) => `<li style="margin:0 0 6px">${echapper(e)}</li>`).join('\n')}
</ol>
<p style="margin:0;font-size:14px;line-height:1.6;color:#4b5563">Ajoutez <strong>${echapper(expediteur)}</strong> à vos contacts pour que notre réponse n'arrive pas dans vos spams.</p>`,
    }),
  })

  return c.json({ ok: true, emailEnvoye }, 201)
})
