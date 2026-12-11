// Invitations : le super admin crée un lien unique pour qu'un admin ou un formateur crée son compte.
import { Hono } from 'hono'
import { exigerSuperAdmin, normaliserEmail, emailValide, ouvrirSession, LONGUEUR_MIN_MOT_DE_PASSE } from './auth.js'
import { genererJeton, hacherJeton, hacherMotDePasse } from './securite.js'
import { envoyerCodeVerification } from './verification.js'

const DUREE_INVITATION_JOURS = 7
const ROLES_INVITABLES = ['admin', 'formateur']

// ---------------------------------------------------------------------------
// Routes réservées au super admin : /api/admin/equipe/...
// ---------------------------------------------------------------------------
export const equipe = new Hono()

// Toutes les routes de ce fichier passent d'abord par le garde « super admin ».
equipe.use('*', exigerSuperAdmin)

// GET /api/admin/equipe : les membres de l'équipe et les invitations.
equipe.get('/', async (c) => {
  const { results: membres } = await c.env.DB.prepare(
    `SELECT id, nom, prenom, email, role, super_admin, cree_le
     FROM utilisateurs
     WHERE role IN ('admin', 'formateur')
     ORDER BY super_admin DESC, role, nom`
  ).all()

  // Le statut est calculé par SQL : utilisée, expirée ou en attente.
  const { results: invitations } = await c.env.DB.prepare(
    `SELECT id, email, role, expire_le, utilisee_le, cree_le,
       CASE
         WHEN utilisee_le IS NOT NULL THEN 'utilisee'
         WHEN expire_le <= datetime('now') THEN 'expiree'
         ELSE 'en_attente'
       END AS statut
     FROM invitations
     ORDER BY cree_le DESC
     LIMIT 50`
  ).all()

  return c.json({ membres, invitations })
})

// POST /api/admin/equipe/invitations  { email, role }
// Renvoie le lien d'invitation. C'est la SEULE fois où il est visible.
equipe.post('/invitations', async (c) => {
  const corps = await c.req.json().catch(() => ({}))
  const email = normaliserEmail(corps.email)
  const role = String(corps.role ?? '')

  if (!emailValide(email)) return c.json({ erreur: 'Email invalide' }, 400)
  if (!ROLES_INVITABLES.includes(role)) return c.json({ erreur: 'Rôle invalide' }, 400)

  const dejaInscrit = await c.env.DB.prepare('SELECT id FROM utilisateurs WHERE email = ?').bind(email).first()
  if (dejaInscrit) return c.json({ erreur: 'Un compte existe déjà avec cet email' }, 409)

  // Une seule invitation valable par email : on supprime les anciennes non utilisées.
  await c.env.DB.prepare('DELETE FROM invitations WHERE email = ? AND utilisee_le IS NULL').bind(email).run()

  const jeton = genererJeton()
  await c.env.DB.prepare(
    `INSERT INTO invitations (jeton_hash, email, role, cree_par, expire_le)
     VALUES (?, ?, ?, ?, datetime('now', ?))`
  )
    .bind(await hacherJeton(jeton), email, role, c.get('utilisateur').id, `+${DUREE_INVITATION_JOURS} days`)
    .run()

  // L'adresse du site (ex. https://station-ia.stationia.workers.dev), lue sur la requête reçue.
  const origine = new URL(c.req.url).origin
  return c.json({ lien: `${origine}/invitation/${jeton}`, expireDansJours: DUREE_INVITATION_JOURS }, 201)
})

// DELETE /api/admin/equipe/invitations/:id : annule une invitation pas encore utilisée.
equipe.delete('/invitations/:id', async (c) => {
  const resultat = await c.env.DB.prepare('DELETE FROM invitations WHERE id = ? AND utilisee_le IS NULL')
    .bind(Number(c.req.param('id')))
    .run()
  if (resultat.meta.changes === 0) return c.json({ erreur: 'Invitation introuvable ou déjà utilisée' }, 404)
  return c.json({ ok: true })
})

// ---------------------------------------------------------------------------
// Routes PUBLIQUES : la personne invitée ouvre son lien.  /api/invitations/:jeton
// ---------------------------------------------------------------------------
export const invitationsPubliques = new Hono()

// Retrouve une invitation valable (ni utilisée, ni expirée) à partir du jeton du lien.
async function trouverInvitation(c) {
  return c.env.DB.prepare(
    `SELECT id, email, role FROM invitations
     WHERE jeton_hash = ? AND utilisee_le IS NULL AND expire_le > datetime('now')`
  )
    .bind(await hacherJeton(c.req.param('jeton')))
    .first()
}

// GET /api/invitations/:jeton : le lien est-il valable ? Pour quel email et quel rôle ?
invitationsPubliques.get('/:jeton', async (c) => {
  const invitation = await trouverInvitation(c)
  if (!invitation) return c.json({ erreur: 'Lien invalide, expiré ou déjà utilisé' }, 404)
  return c.json({ email: invitation.email, role: invitation.role })
})

// POST /api/invitations/:jeton  { nom, prenom, motDePasse } : crée le compte.
invitationsPubliques.post('/:jeton', async (c) => {
  const invitation = await trouverInvitation(c)
  if (!invitation) return c.json({ erreur: 'Lien invalide, expiré ou déjà utilisé' }, 404)

  const corps = await c.req.json().catch(() => ({}))
  const nom = String(corps.nom ?? '').trim()
  const prenom = String(corps.prenom ?? '').trim()
  const motDePasse = String(corps.motDePasse ?? '')

  if (!nom || !prenom) return c.json({ erreur: 'Nom et prénom obligatoires' }, 400)
  if (motDePasse.length < LONGUEUR_MIN_MOT_DE_PASSE) {
    return c.json({ erreur: `Mot de passe : ${LONGUEUR_MIN_MOT_DE_PASSE} caractères minimum` }, 400)
  }

  // Deux écritures dans un « batch » D1 : elles réussissent ensemble ou échouent ensemble (transaction).
  // 1. Marquer l'invitation comme utilisée, seulement si elle ne l'est pas encore.
  // 2. Créer le compte. L'email vient de l'invitation, pas du formulaire :
  //    on ne peut pas s'inscrire avec un autre email que celui invité.
  // Si deux personnes envoient le formulaire en même temps, la colonne email UNIQUE fait échouer
  // la seconde création, et tout son batch est annulé.
  let resultats
  try {
    resultats = await c.env.DB.batch([
      c.env.DB.prepare(`UPDATE invitations SET utilisee_le = datetime('now') WHERE id = ? AND utilisee_le IS NULL`)
        .bind(invitation.id),
      c.env.DB.prepare(`INSERT INTO utilisateurs (nom, prenom, email, mot_de_passe_hash, role) VALUES (?, ?, ?, ?, ?)`)
        .bind(nom, prenom, invitation.email, await hacherMotDePasse(motDePasse), invitation.role),
    ])
  } catch {
    return c.json({ erreur: 'Lien déjà utilisé ou compte déjà existant' }, 409)
  }
  const id = resultats[1].meta.last_row_id

  await ouvrirSession(c, id)
  const emailEnvoye = await envoyerCodeVerification(c.env, { id, email: invitation.email, prenom })
  return c.json({ ok: true, emailEnvoye }, 201)
})
