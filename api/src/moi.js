// Routes de l'utilisateur connecté, quel que soit son rôle : /api/moi/...
import { Hono } from 'hono'
import { exigerRole } from './auth.js'

export const moi = new Hono()
moi.use('*', exigerRole('admin', 'formateur', 'apprenant'))

// GET /api/moi/formations : les sessions qui concernent la personne connectée.
// - apprenant : les sessions où il est inscrit ;
// - formateur : les sessions qu'il anime.
// (Les admins voient toutes les formations sur une autre page.)
moi.get('/formations', async (c) => {
  const utilisateur = c.get('utilisateur')
  const { results } = await c.env.DB.prepare(
    `SELECT s.id AS session_id, s.date_debut, s.date_fin, f.id AS formation_id, f.titre, f.duree_heures,
       fo.prenom AS formateur_prenom, fo.nom AS formateur_nom,
       CASE WHEN s.formateur_id = ? THEN 'formateur' ELSE 'apprenant' END AS mon_role
     FROM sessions s
     JOIN formations f ON f.id = s.formation_id
     LEFT JOIN utilisateurs fo ON fo.id = s.formateur_id
     WHERE s.formateur_id = ?
        OR EXISTS (SELECT 1 FROM inscriptions i WHERE i.session_id = s.id AND i.apprenant_id = ?)
     ORDER BY s.date_debut`
  )
    .bind(utilisateur.id, utilisateur.id, utilisateur.id)
    .all()
  return c.json(results)
})
