// Page « Membres » : toutes les personnes qui ont un compte sur l'app.
// Réservée aux admins : elle affiche des emails, qu'un apprenant ne doit pas voir.
import { Hono } from 'hono'
import { exigerRole } from './auth.js'

export const membres = new Hono()
membres.use('*', exigerRole('admin'))

// GET /api/admin/membres : chaque compte, avec le nombre de sessions où la personne est inscrite.
// On ne renvoie JAMAIS le mot_de_passe_hash : on choisit les colonnes une par une.
membres.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT u.id, u.nom, u.prenom, u.email, u.role, u.super_admin, u.cree_le, u.photo_version,
       (SELECT COUNT(*) FROM inscriptions i WHERE i.apprenant_id = u.id) AS nb_inscriptions,
       (SELECT COUNT(*) FROM sessions s WHERE s.formateur_id = u.id) AS nb_sessions_animees
     FROM utilisateurs u
     WHERE u.email_verifie = 1
     ORDER BY u.super_admin DESC, CASE u.role WHEN 'admin' THEN 1 WHEN 'formateur' THEN 2 ELSE 3 END, u.nom, u.prenom`
  ).all()
  return c.json(results)
})
