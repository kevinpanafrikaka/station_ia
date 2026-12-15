// Le suivi d'une formation pendant son déroulement (réservé aux admins, donc aux formateurs) :
// les apprenants inscrits, et l'appel (présent / absent) de chaque séance.
// Monté sous /api/admin (voir index.js).
import { Hono } from 'hono'
import { exigerRole } from './auth.js'

export const suiviAdmin = new Hono()
suiviAdmin.use('*', exigerRole('admin'))

const DATE = /^\d{4}-\d{2}-\d{2}$/

function lireId(c) {
  const id = Number(c.req.param('id'))
  return Number.isInteger(id) && id > 0 ? id : null
}

// GET /api/admin/formations/:id/suivi
// Renvoie en une fois tout ce que l'onglet Suivi affiche : inscrits, séances et appels déjà faits.
suiviAdmin.get('/formations/:id/suivi', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Formation introuvable' }, 404)

  const [inscrits, seances, presences] = await c.env.DB.batch([
    c.env.DB.prepare(
      `SELECT u.id, u.prenom, u.nom, u.photo_version
       FROM inscriptions i JOIN utilisateurs u ON u.id = i.apprenant_id
       WHERE i.formation_id = ?
       ORDER BY u.prenom, u.nom`
    ).bind(id),
    c.env.DB.prepare(
      'SELECT id, date, heure_debut, heure_fin FROM seances WHERE formation_id = ? ORDER BY date, heure_debut'
    ).bind(id),
    c.env.DB.prepare('SELECT apprenant_id, date_seance, present FROM presences WHERE formation_id = ?').bind(id),
  ])
  return c.json({ inscrits: inscrits.results, seances: seances.results, presences: presences.results })
})

// PUT /api/admin/formations/:id/presences
// { date_seance: '2027-01-12', presences: [{ apprenant_id: 4, present: true }, ...] }
// Enregistre (ou corrige) l'appel d'une séance. On n'accepte que les apprenants inscrits à CETTE formation,
// et une date qui correspond bien à une de ses séances.
suiviAdmin.put('/formations/:id/presences', async (c) => {
  const id = lireId(c)
  if (!id) return c.json({ erreur: 'Formation introuvable' }, 404)
  const corps = await c.req.json().catch(() => null)
  const date = corps?.date_seance
  const liste = Array.isArray(corps?.presences) ? corps.presences : null
  if (!DATE.test(date ?? '') || !liste) return c.json({ erreur: 'Données invalides' }, 400)

  const seance = await c.env.DB.prepare('SELECT 1 FROM seances WHERE formation_id = ? AND date = ?').bind(id, date).first()
  if (!seance) return c.json({ erreur: "Aucune séance ce jour-là" }, 400)
  // On ne fait pas l'appel d'une séance à venir : ce serait forcément faux.
  if (date > new Date().toISOString().slice(0, 10)) {
    return c.json({ erreur: "On ne peut pas faire l'appel d'une séance à venir" }, 400)
  }

  const { results } = await c.env.DB.prepare('SELECT apprenant_id FROM inscriptions WHERE formation_id = ?').bind(id).all()
  const inscrits = new Set(results.map((r) => r.apprenant_id))
  const lignes = liste.filter((p) => inscrits.has(Number(p.apprenant_id)))
  if (lignes.length === 0) return c.json({ erreur: 'Aucun apprenant inscrit dans cet appel' }, 400)

  // « ON CONFLICT … DO UPDATE » : si l'appel de cette séance existe déjà pour cet apprenant, on le corrige
  // au lieu de créer un doublon (la table interdit deux lignes pour la même formation, personne et date).
  await c.env.DB.batch(
    lignes.map((p) =>
      c.env.DB.prepare(
        `INSERT INTO presences (formation_id, apprenant_id, date_seance, present) VALUES (?, ?, ?, ?)
         ON CONFLICT (formation_id, apprenant_id, date_seance) DO UPDATE SET present = excluded.present`
      ).bind(id, Number(p.apprenant_id), date, p.present ? 1 : 0)
    )
  )
  return c.json({ ok: true })
})
