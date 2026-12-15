// Traitement des candidatures par les admins, et inscription du candidat retenu.
import { Hono } from 'hono'
import { exigerRole, ouvrirSession, LONGUEUR_MIN_MOT_DE_PASSE } from './auth.js'
import { genererJeton, hacherJeton, hacherMotDePasse, verifierMotDePasse } from './securite.js'
import { envoyerEmail, echapper, modeleEmail, urlSite } from './email.js'

const DUREE_LIEN_JOURS = 7
const P = 'style="margin:0 0 14px;font-size:15px;line-height:1.6"' // style d'un paragraphe d'email

// "2027-01-12" -> "12 janvier 2027"
function dateLisible(iso) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

// ---------------------------------------------------------------------------
// Routes ADMIN : /api/admin/candidatures/...
// ---------------------------------------------------------------------------
export const candidaturesAdmin = new Hono()
candidaturesAdmin.use('*', exigerRole('admin'))

// GET /api/admin/candidatures?formation=3 : les candidatures d'une formation (ou toutes, sans le filtre),
// les plus récentes d'abord, avec les dates de la formation et le nombre de places déjà prises (candidats retenus).
candidaturesAdmin.get('/', async (c) => {
  // Sans ?formation=..., formationId vaut null et la condition SQL « ? IS NULL » laisse tout passer.
  const formationId = Number(c.req.query('formation')) || null
  const { results } = await c.env.DB.prepare(
    `SELECT ca.id, ca.nom, ca.prenom, ca.email, ca.telephone, ca.profession, ca.motivation,
       ca.statut, ca.cree_le, ca.jeton_expire_le,
       ca.genre, ca.tranche_age, ca.structure, ca.niveau_ia, ca.ordinateur, ca.source,
       f.id AS formation_id, f.date_debut, f.places_max, f.titre AS formation,
       (SELECT COUNT(*) FROM candidatures r WHERE r.formation_id = f.id AND r.statut = 'retenue') AS retenues,
       EXISTS (SELECT 1 FROM inscriptions i WHERE i.candidature_id = ca.id) AS inscrit
     FROM candidatures ca
     JOIN formations f ON f.id = ca.formation_id
     WHERE ? IS NULL OR f.id = ?
     ORDER BY ca.cree_le DESC
     LIMIT 500`
  )
    .bind(formationId, formationId)
    .all()
  return c.json(results)
})

// Prépare (ou renouvelle) le lien d'inscription d'une candidature retenue, et l'envoie par email.
// On ne stocke que l'EMPREINTE du jeton : même quelqu'un qui lirait la base ne pourrait pas s'en servir.
async function envoyerLienInscription(c, candidature) {
  const jeton = genererJeton()
  await c.env.DB.prepare(
    `UPDATE candidatures SET jeton_invitation = ?, jeton_expire_le = datetime('now', ?) WHERE id = ?`
  )
    .bind(await hacherJeton(jeton), `+${DUREE_LIEN_JOURS} days`, candidature.id)
    .run()

  const lien = `${urlSite(c.env)}/inscription/${jeton}`
  const emailEnvoye = await envoyerEmail(c.env, {
    a: candidature.email,
    sujet: `Votre candidature est retenue : ${candidature.formation}`,
    texte: `Bonjour ${candidature.prenom}, bonne nouvelle : votre candidature à la formation « ${candidature.formation} » (début le ${dateLisible(candidature.date_debut)}) est retenue. Créez votre compte pour confirmer votre place : ${lien} (lien valable ${DUREE_LIEN_JOURS} jours).`,
    html: modeleEmail(c.env, {
      titre: 'Votre candidature est retenue',
      contenu: `<p ${P}>Bonjour ${echapper(candidature.prenom)},</p>
<p ${P}>Bonne nouvelle : votre candidature à la formation <strong>${echapper(candidature.formation)}</strong> (début le ${dateLisible(candidature.date_debut)}) est retenue.</p>
<p ${P}>Pour confirmer votre place, créez votre compte apprenant :</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px"><tr><td style="background:#3359a2;border-radius:8px">
  <a href="${lien}" style="display:inline-block;padding:12px 24px;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none">Créer mon compte</a>
</td></tr></table>
<p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280">Ce lien est personnel et valable ${DUREE_LIEN_JOURS} jours.</p>`,
    }),
  })
  return { lien, emailEnvoye }
}

// Lit une candidature avec sa formation.
async function lireCandidature(c, id) {
  return c.env.DB.prepare(
    `SELECT ca.id, ca.prenom, ca.email, ca.statut, f.date_debut, f.places_max, f.id AS formation_id, f.titre AS formation
     FROM candidatures ca
     JOIN formations f ON f.id = ca.formation_id
     WHERE ca.id = ?`
  )
    .bind(id)
    .first()
}

// PUT /api/admin/candidatures/:id  { statut: 'retenue' | 'refusee' | 'en_attente' }
candidaturesAdmin.put('/:id', async (c) => {
  const id = Number(c.req.param('id'))
  const { statut } = await c.req.json().catch(() => ({}))
  if (!['retenue', 'refusee', 'en_attente'].includes(statut)) return c.json({ erreur: 'Statut invalide' }, 400)

  const candidature = await lireCandidature(c, id)
  if (!candidature) return c.json({ erreur: 'Candidature introuvable' }, 404)

  // Une personne déjà inscrite (compte créé) ne peut plus changer de statut ici.
  const inscrit = await c.env.DB.prepare('SELECT 1 FROM inscriptions WHERE candidature_id = ?').bind(id).first()
  if (inscrit) return c.json({ erreur: 'Cette personne est déjà inscrite' }, 409)

  // On efface le jeton quand on n'est plus « retenue » : un ancien lien ne marche plus.
  await c.env.DB.prepare(
    `UPDATE candidatures SET statut = ?,
       jeton_invitation = CASE WHEN ? = 'retenue' THEN jeton_invitation ELSE NULL END,
       jeton_expire_le = CASE WHEN ? = 'retenue' THEN jeton_expire_le ELSE NULL END
     WHERE id = ?`
  )
    .bind(statut, statut, statut, id)
    .run()

  if (statut === 'retenue' && candidature.statut !== 'retenue') {
    const { lien, emailEnvoye } = await envoyerLienInscription(c, candidature)
    return c.json({ ok: true, lien, emailEnvoye })
  }
  if (statut === 'refusee' && candidature.statut !== 'refusee') {
    const emailEnvoye = await envoyerEmail(c.env, {
      a: candidature.email,
      sujet: `Votre candidature : ${candidature.formation}`,
      texte: `Bonjour ${candidature.prenom}, merci pour votre candidature à la formation « ${candidature.formation} ». Nous ne pouvons malheureusement pas la retenir cette fois-ci. N'hésitez pas à candidater à une prochaine formation.`,
      html: modeleEmail(c.env, {
        titre: 'Votre candidature',
        contenu: `<p ${P}>Bonjour ${echapper(candidature.prenom)},</p>
<p ${P}>Merci pour votre candidature à la formation <strong>${echapper(candidature.formation)}</strong>. Nous ne pouvons malheureusement pas la retenir cette fois-ci.</p>
<p style="margin:0;font-size:15px;line-height:1.6">N'hésitez pas à candidater à une prochaine formation.</p>`,
      }),
    })
    return c.json({ ok: true, emailEnvoye })
  }
  return c.json({ ok: true })
})

// POST /api/admin/candidatures/:id/lien : nouveau lien (l'ancien ne marche plus).
// Sert au bouton « Copier le lien » si l'email n'est pas arrivé, ou si le lien a expiré.
candidaturesAdmin.post('/:id/lien', async (c) => {
  const candidature = await lireCandidature(c, Number(c.req.param('id')))
  if (!candidature) return c.json({ erreur: 'Candidature introuvable' }, 404)
  if (candidature.statut !== 'retenue') return c.json({ erreur: "La candidature n'est pas retenue" }, 400)
  const inscrit = await c.env.DB.prepare('SELECT 1 FROM inscriptions WHERE candidature_id = ?').bind(candidature.id).first()
  if (inscrit) return c.json({ erreur: 'Cette personne est déjà inscrite' }, 409)
  return c.json(await envoyerLienInscription(c, candidature))
})

// ---------------------------------------------------------------------------
// Routes PUBLIQUES : le candidat retenu ouvre son lien.  /api/inscription/:jeton
// ---------------------------------------------------------------------------
export const inscriptionPublique = new Hono()

async function trouverParJeton(c) {
  return c.env.DB.prepare(
    `SELECT ca.id, ca.nom, ca.prenom, ca.email, ca.formation_id, f.date_debut, f.titre AS formation
     FROM candidatures ca
     JOIN formations f ON f.id = ca.formation_id
     WHERE ca.jeton_invitation = ? AND ca.statut = 'retenue' AND ca.jeton_expire_le > datetime('now')
       AND NOT EXISTS (SELECT 1 FROM inscriptions i WHERE i.candidature_id = ca.id)`
  )
    .bind(await hacherJeton(c.req.param('jeton')))
    .first()
}

// GET /api/inscription/:jeton : le lien est-il valable ? Pour qui et quelle formation ?
inscriptionPublique.get('/:jeton', async (c) => {
  const ca = await trouverParJeton(c)
  if (!ca) return c.json({ erreur: 'Lien invalide, expiré ou déjà utilisé' }, 404)
  // compte_existant : la personne a déjà un compte (retenue à une autre formation avant).
  // La page lui demande alors de se connecter au lieu de créer un compte.
  const existant = await c.env.DB.prepare('SELECT 1 FROM utilisateurs WHERE email = ?').bind(ca.email).first()
  return c.json({
    prenom: ca.prenom, nom: ca.nom, email: ca.email, formation: ca.formation, date_debut: ca.date_debut,
    compte_existant: Boolean(existant),
  })
})

// POST /api/inscription/:jeton  { motDePasse } : crée le compte apprenant et l'inscription.
inscriptionPublique.post('/:jeton', async (c) => {
  const ca = await trouverParJeton(c)
  if (!ca) return c.json({ erreur: 'Lien invalide, expiré ou déjà utilisé' }, 404)

  const { motDePasse } = await c.req.json().catch(() => ({}))
  if (typeof motDePasse !== 'string' || motDePasse.length < LONGUEUR_MIN_MOT_DE_PASSE) {
    return c.json({ erreur: `Mot de passe : ${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum` }, 400)
  }

  // Le compte existe peut-être déjà (la même personne a été retenue à une autre formation).
  const existant = await c.env.DB.prepare('SELECT id, role FROM utilisateurs WHERE email = ?').bind(ca.email).first()
  if (existant) {
    return c.json({ erreur: 'Un compte existe déjà avec cet email : saisissez votre mot de passe habituel pour confirmer votre inscription.' }, 409)
  }

  // email_verifie = 1 : la personne a ouvert un lien reçu sur CETTE adresse, l'email est donc prouvé.
  // Le batch D1 = une transaction : le compte et l'inscription sont créés ensemble, ou pas du tout.
  let resultats
  try {
    resultats = await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO utilisateurs (nom, prenom, email, mot_de_passe_hash, role, email_verifie) VALUES (?, ?, ?, ?, 'apprenant', 1)`
      ).bind(ca.nom, ca.prenom, ca.email, await hacherMotDePasse(motDePasse)),
      c.env.DB.prepare(
        `INSERT INTO inscriptions (formation_id, apprenant_id, candidature_id) VALUES (?, last_insert_rowid(), ?)`
      ).bind(ca.formation_id, ca.id),
      c.env.DB.prepare(`UPDATE candidatures SET jeton_invitation = NULL, jeton_expire_le = NULL WHERE id = ?`).bind(ca.id),
    ])
  } catch {
    return c.json({ erreur: 'Inscription impossible (lien déjà utilisé ?)' }, 409)
  }

  await ouvrirSession(c, resultats[0].meta.last_row_id)
  return c.json({ ok: true }, 201)
})

// POST /api/inscription/:jeton/confirmer  { motDePasse }
// Pour un candidat retenu qui a DÉJÀ un compte. Il prouve que c'est bien lui avec son mot de passe
// habituel : un lien transféré par erreur à quelqu'un d'autre ne suffit donc pas pour s'inscrire.
inscriptionPublique.post('/:jeton/confirmer', async (c) => {
  const ca = await trouverParJeton(c)
  if (!ca) return c.json({ erreur: 'Lien invalide, expiré ou déjà utilisé' }, 404)

  const { motDePasse } = await c.req.json().catch(() => ({}))
  const compte = await c.env.DB.prepare('SELECT id, mot_de_passe_hash FROM utilisateurs WHERE email = ?')
    .bind(ca.email)
    .first()
  const valide = compte && typeof motDePasse === 'string' && (await verifierMotDePasse(motDePasse, compte.mot_de_passe_hash))
  if (!valide) return c.json({ erreur: 'Mot de passe incorrect' }, 401)

  // Même transaction qu'à la création : l'inscription est ajoutée et le lien est effacé ensemble.
  try {
    await c.env.DB.batch([
      c.env.DB.prepare(`INSERT INTO inscriptions (formation_id, apprenant_id, candidature_id) VALUES (?, ?, ?)`)
        .bind(ca.formation_id, compte.id, ca.id),
      c.env.DB.prepare(`UPDATE candidatures SET jeton_invitation = NULL, jeton_expire_le = NULL WHERE id = ?`).bind(ca.id),
    ])
  } catch {
    return c.json({ erreur: 'Inscription impossible (déjà inscrit à cette formation ?)' }, 409)
  }

  await ouvrirSession(c, compte.id)
  return c.json({ ok: true }, 201)
})
